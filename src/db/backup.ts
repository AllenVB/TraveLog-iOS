import type { BackupMemory } from '@/lib/backup';
import { getDb } from './database';
import { listExpenses } from './expenses';
import { getMemory, listMemories } from './memories';
import { listChecklist } from './checklist';

/** A memory with everything that belongs to it; photos are still file names. */
export type StoredMemory = Omit<BackupMemory, 'photos'> & { photos: string[] };

export async function readAllMemories(): Promise<StoredMemory[]> {
  const result: StoredMemory[] = [];
  for (const { id } of await listMemories()) {
    const m = await getMemory(id);
    if (!m) continue;
    const checklist = await listChecklist(id);
    result.push({
      title: m.title,
      description: m.description,
      city: m.city,
      country: m.country,
      countryCode: m.countryCode,
      latitude: m.latitude,
      longitude: m.longitude,
      weather: m.weather,
      day: m.day,
      isFavorite: m.isFavorite,
      isPlan: m.isPlan,
      createdAt: m.createdAt,
      photos: m.photos,
      places: m.places.map((p) => ({ name: p.name, isVisited: p.isVisited })),
      checklist: checklist.map((c) => ({ name: c.name, isDone: c.isDone })),
      expenses: (await listExpenses(id)).map((e) => ({ amount: e.amount, currency: e.currency, category: e.category, note: e.note })),
    });
  }
  return result;
}

/** Creation timestamps identify memories: they stay the same when a memory is edited. */
export async function existingCreationTimes(): Promise<Set<number>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ created_at: number }>('SELECT created_at FROM memories');
  return new Set(rows.map((r) => r.created_at));
}

/** Adds the given memories in one transaction. Nothing existing is changed. */
export async function insertMemories(memories: StoredMemory[]): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const m of memories) {
      const res = await db.runAsync(
        `INSERT INTO memories (title, description, city, country, country_code, latitude, longitude, weather,
           day, is_favorite, is_plan, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        m.title,
        m.description,
        m.city,
        m.country,
        m.countryCode,
        m.latitude,
        m.longitude,
        m.weather,
        m.day,
        m.isFavorite ? 1 : 0,
        m.isPlan ? 1 : 0,
        m.createdAt,
      );
      const id = res.lastInsertRowId;
      for (const [position, fileName] of m.photos.entries()) {
        await db.runAsync('INSERT INTO memory_photos (memory_id, file_name, position) VALUES (?, ?, ?)', id, fileName, position);
      }
      for (const p of m.places) {
        await db.runAsync('INSERT INTO places (memory_id, name, is_visited) VALUES (?, ?, ?)', id, p.name, p.isVisited ? 1 : 0);
      }
      for (const c of m.checklist) {
        await db.runAsync('INSERT INTO checklist_items (memory_id, name, is_done) VALUES (?, ?, ?)', id, c.name, c.isDone ? 1 : 0);
      }
      for (const e of m.expenses) {
        await db.runAsync(
          'INSERT INTO expenses (memory_id, amount, currency, category, note) VALUES (?, ?, ?, ?, ?)',
          id,
          e.amount,
          e.currency,
          e.category,
          e.note,
        );
      }
    }
  });
}
