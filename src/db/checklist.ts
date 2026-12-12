import { norm } from '@/lib/stats';
import { getDb } from './database';

export type ChecklistItem = { id: number; name: string; isDone: boolean };

export async function listChecklist(memoryId: number): Promise<ChecklistItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: number; name: string; is_done: number }>(
    'SELECT id, name, is_done FROM checklist_items WHERE memory_id = ? ORDER BY id',
    memoryId,
  );
  return rows.map((r) => ({ id: r.id, name: r.name, isDone: r.is_done === 1 }));
}

/** Adds the names that are not on the list yet (case-insensitive); blanks are ignored. */
export async function addChecklistItems(memoryId: number, names: string[]): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const seen = new Set((await listChecklist(memoryId)).map((i) => norm(i.name)));
    for (const raw of names) {
      const name = raw.trim();
      if (!name || seen.has(norm(name))) continue;
      seen.add(norm(name));
      await db.runAsync('INSERT INTO checklist_items (memory_id, name) VALUES (?, ?)', memoryId, name);
    }
  });
}

export async function setChecklistItemDone(id: number, isDone: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE checklist_items SET is_done = ? WHERE id = ?', isDone ? 1 : 0, id);
}

export async function deleteChecklistItem(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM checklist_items WHERE id = ?', id);
}
