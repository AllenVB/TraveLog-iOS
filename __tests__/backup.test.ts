import { BackupError, encodeHeader, parseManifest, parsePrefix, PREFIX_BYTES, type Manifest } from '@/lib/backup';
import { exportBackup, importBackup } from '@/services/backup';

/** In-memory stand-in for the device: files by URI, plus the database rows. */
const mockFiles = new Map<string, Uint8Array>();
const mockDb: { rows: Record<string, unknown>[] } = { rows: [] };
let mockPicked = '';

jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    get size() {
      return mockFiles.get(this.uri)?.length ?? 0;
    }
    create() {
      mockFiles.set(this.uri, new Uint8Array());
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    async bytes() {
      return mockFiles.get(this.uri)!;
    }
    async write(data: Uint8Array) {
      mockFiles.set(this.uri, Uint8Array.from(data));
    }
    open() {
      const uri = this.uri;
      const handle = {
        offset: 0,
        get size() {
          return mockFiles.get(uri)!.length;
        },
        readBytesSync(length: number) {
          const chunk = mockFiles.get(uri)!.slice(handle.offset, handle.offset + length);
          handle.offset += chunk.length;
          return chunk;
        },
        writeBytesSync(data: Uint8Array) {
          const next = new Uint8Array(handle.offset + data.length);
          next.set(mockFiles.get(uri)!);
          next.set(data, handle.offset);
          mockFiles.set(uri, next);
          handle.offset += data.length;
        },
        close() {},
      };
      return handle;
    }
    static async pickFileAsync() {
      return { canceled: false, result: new File(mockPicked) };
    }
  }
  class Directory extends File {
    list() {
      return [...mockFiles.keys()].filter((k) => k.startsWith(this.uri + '/')).map((k) => new File(k));
    }
    create() {}
    get exists() {
      return true;
    }
  }
  return { File, Directory, Paths: { document: { uri: 'doc' }, cache: { uri: 'cache' } }, FileMode: {} };
});
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: jest.fn() }));
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('expo-image-picker', () => ({}));
jest.mock('@/db/backup', () => ({
  readAllMemories: async () => mockDb.rows,
  existingCreationTimes: async () => new Set(mockDb.rows.map((r) => r.createdAt)),
  insertMemories: async (rows: Record<string, unknown>[]) => {
    mockDb.rows.push(...rows);
  },
}));

const stored = (createdAt: number, photos: string[]) => ({
  title: `Anı ${createdAt}`,
  description: 'çğıöşü 🇹🇷',
  city: 'İzmir',
  country: 'Türkiye',
  countryCode: 'TR',
  latitude: 38.4,
  longitude: 27.1,
  weather: null,
  day: '2025-06-01',
  isFavorite: true,
  isPlan: false,
  createdAt,
  photos,
  places: [{ name: 'Saat Kulesi', isVisited: true }],
  checklist: [{ name: 'Kimlik', isDone: false }],
  expenses: [{ amount: 12550, currency: 'EUR', category: 'Yemek', note: 'akşam' }],
});

const emptyProfile = { name: '', homeCity: '', avatar: null };
const photoPath = (name: string) => `doc/photos/${name}`;
const backupUri = () => [...mockFiles.keys()].find((k) => k.endsWith('.travelog'))!;

beforeEach(() => {
  mockFiles.clear();
  mockDb.rows = [];
});

async function makeBackup() {
  mockFiles.set(photoPath('a.jpg'), Uint8Array.from([1, 2, 3]));
  mockFiles.set(photoPath('me.jpg'), Uint8Array.from([9]));
  mockDb.rows = [stored(100, ['a.jpg', 'missing.jpg']), stored(200, [])];
  await exportBackup({ name: 'Gezgin', homeCity: 'Ankara', avatar: 'me.jpg' });
  mockPicked = backupUri();
}

describe('backup round trip', () => {
  it('shouldRestoreMemoriesPhotosAndProfileOntoAnEmptyDevice', async () => {
    await makeBackup();
    mockDb.rows = [];
    mockFiles.delete(photoPath('a.jpg'));
    mockFiles.delete(photoPath('me.jpg'));

    const result = await importBackup(emptyProfile);

    expect(result).toMatchObject({ added: 2, skipped: 0, profile: { name: 'Gezgin', homeCity: 'Ankara' } });
    const restored = mockDb.rows[0] as ReturnType<typeof stored>;
    expect(restored).toMatchObject({ ...stored(100, []), photos: [expect.any(String)] });
    expect([...mockFiles.get(photoPath(restored.photos[0]))!]).toEqual([1, 2, 3]);
    expect([...mockFiles.get(photoPath(result!.profile!.avatar!))!]).toEqual([9]);
  });

  it('shouldRemoveEarlierBackupFilesWhenExportingAgain', async () => {
    mockFiles.set('cache/TraveLog-yedek-2020-01-01.travelog', Uint8Array.from([1]));
    mockFiles.set('cache/keep.txt', Uint8Array.from([1]));
    await makeBackup();
    expect(mockFiles.has('cache/TraveLog-yedek-2020-01-01.travelog')).toBe(false);
    expect(mockFiles.has('cache/keep.txt')).toBe(true);
  });

  it('shouldSkipExistingMemoriesAndKeepTheCurrentProfile', async () => {
    await makeBackup();
    mockDb.rows = [mockDb.rows[0]];
    const before = mockFiles.size;

    const result = await importBackup({ name: 'Ben', homeCity: '', avatar: null });

    expect(result).toEqual({ added: 1, skipped: 1, profile: null });
    expect(mockDb.rows).toHaveLength(2);
    expect(mockFiles.size).toBe(before); // the added memory has no photos
  });

  it('shouldChangeNothingWhenTheFileIsTruncated', async () => {
    await makeBackup();
    mockDb.rows = [];
    mockFiles.set(mockPicked, mockFiles.get(mockPicked)!.slice(0, -1));
    const before = mockFiles.size;

    await expect(importBackup(emptyProfile)).rejects.toThrow(BackupError);
    expect(mockDb.rows).toHaveLength(0);
    expect(mockFiles.size).toBe(before);
  });
});

describe('backup format', () => {
  const manifest: Manifest = { version: 1, profile: { name: '', homeCity: '', avatar: null }, memories: [], photoSizes: [] };
  const body = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

  it('shouldRoundTripTheHeader', () => {
    const header = encodeHeader(manifest);
    const length = parsePrefix(header.slice(0, PREFIX_BYTES));
    expect(parseManifest(header.slice(PREFIX_BYTES, PREFIX_BYTES + length))).toEqual(manifest);
  });

  it('shouldAcceptOlderBackupsWithoutExpensesAndRejectBadAmounts', () => {
    const older: Record<string, unknown> = { ...stored(1, []), photos: [] };
    delete older.expenses;
    expect(parseManifest(body({ ...manifest, memories: [older] })).memories[0].expenses).toEqual([]);
    const bad = { ...older, expenses: [{ amount: -5, currency: 'TRY', category: 'Yemek', note: '' }] };
    expect(() => parseManifest(body({ ...manifest, memories: [bad] }))).toThrow(BackupError);
  });

  it.each([
    { latitude: 999 },
    { longitude: -181 },
    { latitude: '41' },
    { day: '2025-13-40' },
  ])('shouldRejectUnsafeValues %j', (patch) => {
    const entry = { ...stored(1, []), ...patch };
    expect(() => parseManifest(body({ ...manifest, memories: [entry] }))).toThrow(BackupError);
  });

  it('shouldRejectForeignNewerOrMalformedFiles', () => {
    expect(() => parsePrefix(new TextEncoder().encode('%PDF-1.7 not a backup'.slice(0, PREFIX_BYTES)))).toThrow(BackupError);
    expect(() => parseManifest(body({ ...manifest, version: 2 }))).toThrow('daha yeni');
    expect(() => parseManifest(body({ ...manifest, profile: { name: '', homeCity: '', avatar: 3 } }))).toThrow(BackupError);
    expect(() => parseManifest(body({ ...manifest, memories: [{ title: 1 }] }))).toThrow(BackupError);
  });
});
