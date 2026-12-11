import type { DayString } from '@/lib/dates';
import { deletePhotoFile } from '@/services/photos';
import { getDb } from './database';

export type Place = { id: number; name: string; isVisited: boolean };

export type Memory = {
  id: number;
  title: string;
  description: string;
  city: string;
  country: string;
  /** ISO 3166-1 alpha-2 code ('TR'), or '' when the country was typed by hand. */
  countryCode: string;
  latitude: number | null;
  longitude: number | null;
  weather: string | null;
  day: DayString;
  isFavorite: boolean;
  isPlan: boolean;
  createdAt: number;
  /** Photo file names in display order; the first one is the cover. */
  photos: string[];
};

export type MemoryDetail = Memory & { places: Place[] };

export type MemoryInput = {
  title: string;
  description: string;
  city: string;
  country: string;
  countryCode: string;
  latitude: number | null;
  longitude: number | null;
  weather: string | null;
  day: DayString;
  isPlan: boolean;
  photos: string[];
  places: { name: string; isVisited: boolean }[];
};

type MemoryRow = {
  id: number;
  title: string;
  description: string;
  city: string;
  country: string;
  country_code: string;
  latitude: number | null;
  longitude: number | null;
  weather: string | null;
  day: string;
  is_favorite: number;
  is_plan: number;
  created_at: number;
};

function fromRow(row: MemoryRow, photos: string[]): Memory {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    city: row.city,
    country: row.country,
    countryCode: row.country_code,
    latitude: row.latitude,
    longitude: row.longitude,
    weather: row.weather,
    day: row.day,
    isFavorite: row.is_favorite === 1,
    isPlan: row.is_plan === 1,
    createdAt: row.created_at,
    photos,
  };
}

export async function listMemories(): Promise<Memory[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<MemoryRow>('SELECT * FROM memories ORDER BY day DESC, id DESC');
  const photoRows = await db.getAllAsync<{ memory_id: number; file_name: string }>(
    'SELECT memory_id, file_name FROM memory_photos ORDER BY memory_id, position',
  );
  const byMemory = new Map<number, string[]>();
  for (const p of photoRows) {
    const list = byMemory.get(p.memory_id);
    if (list) list.push(p.file_name);
    else byMemory.set(p.memory_id, [p.file_name]);
  }
  return rows.map((r) => fromRow(r, byMemory.get(r.id) ?? []));
}

export async function getMemory(id: number): Promise<MemoryDetail | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<MemoryRow>('SELECT * FROM memories WHERE id = ?', id);
  if (!row) return null;
  const photos = await db.getAllAsync<{ file_name: string }>(
    'SELECT file_name FROM memory_photos WHERE memory_id = ? ORDER BY position',
    id,
  );
  const places = await db.getAllAsync<{ id: number; name: string; is_visited: number }>(
    'SELECT id, name, is_visited FROM places WHERE memory_id = ? ORDER BY id',
    id,
  );
  return {
    ...fromRow(row, photos.map((p) => p.file_name)),
    places: places.map((p) => ({ id: p.id, name: p.name, isVisited: p.is_visited === 1 })),
  };
}

/** Inserts or updates a memory with its photos and places in one transaction. Returns the id. */
export async function saveMemory(input: MemoryInput, id?: number): Promise<number> {
  const db = await getDb();
  let memoryId = id ?? 0;
  let removedPhotos: string[] = [];

  await db.withTransactionAsync(async () => {
    const values = [
      input.title,
      input.description,
      input.city,
      input.country,
      input.countryCode.toUpperCase(),
      input.latitude,
      input.longitude,
      input.weather,
      input.day,
      input.isPlan ? 1 : 0,
    ];
    if (id) {
      await db.runAsync(
        `UPDATE memories SET title = ?, description = ?, city = ?, country = ?, country_code = ?, latitude = ?,
           longitude = ?, weather = ?, day = ?, is_plan = ? WHERE id = ?`,
        ...values,
        id,
      );
      const old = await db.getAllAsync<{ file_name: string }>(
        'SELECT file_name FROM memory_photos WHERE memory_id = ?',
        id,
      );
      removedPhotos = old.map((p) => p.file_name).filter((f) => !input.photos.includes(f));
      await db.runAsync('DELETE FROM memory_photos WHERE memory_id = ?', id);
      await db.runAsync('DELETE FROM places WHERE memory_id = ?', id);
    } else {
      const res = await db.runAsync(
        `INSERT INTO memories (title, description, city, country, country_code, latitude, longitude, weather,
           day, is_plan, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ...values,
        Date.now(),
      );
      memoryId = res.lastInsertRowId;
    }

    for (const [position, fileName] of input.photos.entries()) {
      await db.runAsync(
        'INSERT INTO memory_photos (memory_id, file_name, position) VALUES (?, ?, ?)',
        memoryId,
        fileName,
        position,
      );
    }
    for (const place of input.places) {
      await db.runAsync(
        'INSERT INTO places (memory_id, name, is_visited) VALUES (?, ?, ?)',
        memoryId,
        place.name,
        place.isVisited ? 1 : 0,
      );
    }
  });

  // Files are removed only after the transaction committed, so a failed save loses nothing.
  removedPhotos.forEach(deletePhotoFile);
  return memoryId;
}

export async function setFavorite(id: number, isFavorite: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE memories SET is_favorite = ? WHERE id = ?', isFavorite ? 1 : 0, id);
}

export async function setPlaceVisited(placeId: number, isVisited: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE places SET is_visited = ? WHERE id = ?', isVisited ? 1 : 0, placeId);
}

/** Converts a past plan into a regular memory ("we went!"). */
export async function markPlanDone(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE memories SET is_plan = 0 WHERE id = ?', id);
}

export async function deleteMemory(id: number): Promise<void> {
  const db = await getDb();
  const photos = await db.getAllAsync<{ file_name: string }>(
    'SELECT file_name FROM memory_photos WHERE memory_id = ?',
    id,
  );
  await db.runAsync('DELETE FROM memories WHERE id = ?', id);
  photos.forEach((p) => deletePhotoFile(p.file_name));
}

/** Removes every memory, photo row and place. Settings are kept. */
export async function deleteAllMemories(): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM places; DELETE FROM memory_photos; DELETE FROM memories;');
  });
}
