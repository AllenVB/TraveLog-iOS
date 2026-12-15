import { Directory, File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { existingCreationTimes, insertMemories, readAllMemories } from '@/db/backup';
import type { Profile } from '@/db/settings';
import {
  BACKUP_VERSION,
  BackupError,
  encodeHeader,
  parseManifest,
  parsePrefix,
  PREFIX_BYTES,
  type Manifest,
} from '@/lib/backup';
import { today } from '@/lib/dates';
import { deletePhotoFile, photoSize, readPhoto, writePhoto } from './photos';

/** Writes every memory and photo into one file and opens the share sheet. */
export async function exportBackup(profile: Profile): Promise<void> {
  const memories = await readAllMemories();
  const fileNames: string[] = [];
  const photoSizes: number[] = [];
  /** Registers a photo for the file and returns its index; missing files are left out. */
  const add = (fileName: string): number | null => {
    const size = photoSize(fileName);
    if (size === null) return null;
    fileNames.push(fileName);
    photoSizes.push(size);
    return fileNames.length - 1;
  };

  const manifest: Manifest = {
    version: BACKUP_VERSION,
    profile: { name: profile.name, homeCity: profile.homeCity, avatar: profile.avatar ? add(profile.avatar) : null },
    memories: memories.map((m) => ({ ...m, photos: m.photos.map(add).filter((i) => i !== null) })),
    photoSizes,
  };

  // Earlier exports hold every photo unencrypted, so don't leave them lying around.
  for (const entry of new Directory(Paths.cache).list()) {
    if (entry instanceof File && entry.uri.endsWith('.travelog')) entry.delete();
  }
  const file = new File(Paths.cache, `TraveLog-yedek-${today()}.travelog`);
  file.create();
  const handle = file.open(FileMode.ReadWrite);
  try {
    handle.writeBytesSync(encodeHeader(manifest));
    for (const name of fileNames) handle.writeBytesSync(await readPhoto(name));
  } finally {
    handle.close();
  }

  if (!(await Sharing.isAvailableAsync())) throw new BackupError('Bu cihazda dosya paylaşımı kullanılamıyor.');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/octet-stream', UTI: 'public.data', dialogTitle: 'Yedeği kaydet' });
}

export type ImportResult = {
  added: number;
  skipped: number;
  /** Profile from the backup, only when the current one is empty. */
  profile: Profile | null;
};

/**
 * Lets the user pick a backup and adds the memories that are not already there. Nothing is
 * overwritten or deleted. Returns null when the picker is cancelled.
 */
export async function importBackup(current: Profile): Promise<ImportResult | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['*/*'] });
  if (picked.canceled) return null;

  const handle = picked.result.open(FileMode.ReadOnly);
  const written: string[] = [];
  try {
    const fileSize = handle.size ?? 0;
    const manifestLength = parsePrefix(handle.readBytesSync(PREFIX_BYTES));
    if (manifestLength > fileSize - PREFIX_BYTES) throw new BackupError('Yedek dosyası eksik ya da bozuk.');
    const manifest = parseManifest(handle.readBytesSync(manifestLength));

    // Where each photo starts; checked up front so a truncated file changes nothing.
    const offsets: number[] = [];
    let end = PREFIX_BYTES + manifestLength;
    for (const size of manifest.photoSizes) {
      offsets.push(end);
      end += size;
    }
    if (end !== fileSize) throw new BackupError('Yedek dosyası eksik ya da bozuk.');

    const restore = async (index: number): Promise<string> => {
      handle.offset = offsets[index];
      const name = await writePhoto(handle.readBytesSync(manifest.photoSizes[index]));
      written.push(name);
      return name;
    };

    const known = await existingCreationTimes();
    const fresh = manifest.memories.filter((m) => !known.has(m.createdAt));
    const rows = [];
    for (const m of fresh) {
      const photos: string[] = [];
      for (const index of m.photos) photos.push(await restore(index));
      rows.push({ ...m, photos });
    }

    let profile: Profile | null = null;
    if (!current.name && !current.homeCity && !current.avatar) {
      const { name, homeCity, avatar } = manifest.profile;
      if (name || homeCity || avatar !== null) {
        profile = { name, homeCity, avatar: avatar === null ? null : await restore(avatar) };
      }
    }

    await insertMemories(rows);
    return { added: rows.length, skipped: manifest.memories.length - rows.length, profile };
  } catch (e) {
    written.forEach(deletePhotoFile); // nothing was saved, so drop the copied photos
    throw e;
  } finally {
    handle.close();
  }
}
