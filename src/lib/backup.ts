/**
 * Backup file layout: magic text, 10-digit manifest length, UTF-8 JSON manifest, then the raw bytes
 * of every photo in manifest order. Photos are streamed one at a time, so size is not a memory limit.
 */
const MAGIC = 'TRAVELOG1\n';
const LENGTH_DIGITS = 10;
export const PREFIX_BYTES = MAGIC.length + LENGTH_DIGITS;
export const BACKUP_VERSION = 1;

export type BackupMemory = {
  title: string;
  description: string;
  city: string;
  country: string;
  countryCode: string;
  latitude: number | null;
  longitude: number | null;
  weather: string | null;
  day: string;
  isFavorite: boolean;
  isPlan: boolean;
  createdAt: number;
  /** Indexes into `photoSizes`. */
  photos: number[];
  places: { name: string; isVisited: boolean }[];
  checklist: { name: string; isDone: boolean }[];
  expenses: { amount: number; currency: string; category: string; note: string }[];
};

export type Manifest = {
  version: number;
  profile: { name: string; homeCity: string; avatar: number | null };
  memories: BackupMemory[];
  photoSizes: number[];
};

/** A problem with the chosen file, with a message that can be shown to the user. */
export class BackupError extends Error {}

const invalid = () => new BackupError('Bu dosya geçerli bir TraveLog yedeği değil.');

export function encodeHeader(manifest: Manifest): Uint8Array {
  const json = new TextEncoder().encode(JSON.stringify(manifest));
  const prefix = new TextEncoder().encode(MAGIC + String(json.length).padStart(LENGTH_DIGITS, '0'));
  const out = new Uint8Array(prefix.length + json.length);
  out.set(prefix);
  out.set(json, prefix.length);
  return out;
}

/** Returns the manifest length in bytes. */
export function parsePrefix(bytes: Uint8Array): number {
  const text = new TextDecoder().decode(bytes);
  const digits = text.slice(MAGIC.length);
  if (bytes.length !== PREFIX_BYTES || !text.startsWith(MAGIC) || !/^\d{10}$/.test(digits)) throw invalid();
  return Number(digits);
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => {
  if (typeof v !== 'string') throw invalid();
  return v;
};
const list = (v: unknown): unknown[] => {
  if (!Array.isArray(v)) throw invalid();
  return v;
};
const obj = (v: unknown): Json => {
  if (!isObject(v)) throw invalid();
  return v;
};
const amount = (v: unknown): number => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) throw invalid();
  return v;
};
/** An out-of-range coordinate would crash the native map, so it is rejected rather than stored. */
const coordinate = (v: unknown, limit: number): number | null => {
  if (v === null) return null;
  if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > limit) throw invalid();
  return v;
};

/** Parses and validates the JSON manifest; the file is untrusted input. */
export function parseManifest(bytes: Uint8Array): Manifest {
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw invalid();
  }
  const root = obj(raw);
  if (typeof root.version !== 'number') throw invalid();
  if (root.version > BACKUP_VERSION) {
    throw new BackupError('Bu yedek uygulamanın daha yeni bir sürümüyle alınmış. Önce TraveLog’u güncelle.');
  }
  const photoSizes = list(root.photoSizes).map((n) => {
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) throw invalid();
    return n;
  });
  const photoIndex = (v: unknown): number => {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= photoSizes.length) throw invalid();
    return v;
  };
  const profile = obj(root.profile);
  return {
    version: root.version,
    photoSizes,
    profile: {
      name: str(profile.name),
      homeCity: str(profile.homeCity),
      avatar: profile.avatar === null ? null : photoIndex(profile.avatar),
    },
    memories: list(root.memories).map((entry) => {
      const m = obj(entry);
      const day = str(m.day);
      if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day) || typeof m.createdAt !== 'number') throw invalid();
      return {
        title: str(m.title),
        description: str(m.description),
        city: str(m.city),
        country: str(m.country),
        countryCode: str(m.countryCode),
        latitude: coordinate(m.latitude, 90),
        longitude: coordinate(m.longitude, 180),
        weather: m.weather === null ? null : str(m.weather),
        day,
        isFavorite: m.isFavorite === true,
        isPlan: m.isPlan === true,
        createdAt: m.createdAt,
        photos: list(m.photos).map(photoIndex),
        places: list(m.places).map((p) => ({ name: str(obj(p).name), isVisited: obj(p).isVisited === true })),
        checklist: list(m.checklist).map((c) => ({ name: str(obj(c).name), isDone: obj(c).isDone === true })),
        // Backups taken before expenses existed have no such field.
        expenses: list(m.expenses ?? []).map((entry) => {
          const e = obj(entry);
          return { amount: amount(e.amount), currency: str(e.currency), category: str(e.category), note: str(e.note) };
        }),
      };
    }),
  };
}
