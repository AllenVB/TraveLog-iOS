import { isCurrency, type Currency } from '@/lib/money';
import { getDb } from './database';

export type Expense = { id: number; amount: number; currency: Currency; category: string; note: string };
export type ExpenseInput = Omit<Expense, 'id'>;

type Row = { id: number; amount: number; currency: string; category: string; note: string };
const fromRow = (r: Row): Expense => ({ ...r, currency: isCurrency(r.currency) ? r.currency : 'TRY' });

export async function listExpenses(memoryId: number): Promise<Expense[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT id, amount, currency, category, note FROM expenses WHERE memory_id = ? ORDER BY id',
    memoryId,
  );
  return rows.map(fromRow);
}

/** Expenses of every memory, for the overall totals. */
export async function listAllExpenses(): Promise<Expense[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>('SELECT id, amount, currency, category, note FROM expenses');
  return rows.map(fromRow);
}

export async function addExpense(memoryId: number, e: ExpenseInput): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO expenses (memory_id, amount, currency, category, note) VALUES (?, ?, ?, ?, ?)',
    memoryId,
    e.amount,
    e.currency,
    e.category,
    e.note.trim(),
  );
}

export async function deleteExpense(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM expenses WHERE id = ?', id);
}
