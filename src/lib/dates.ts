/** Dates are stored as local calendar days in `YYYY-MM-DD` form. */
export type DayString = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toDayString(d: Date): DayString {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(day: DayString): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function today(): DayString {
  return toDayString(new Date());
}

const MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];
export const WEEKDAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function monthName(monthIndex: number): string {
  return MONTHS[monthIndex] ?? '';
}

export function formatDay(day: DayString): string {
  const d = parseDay(day);
  return `${d.getDate()} ${monthName(d.getMonth())} ${d.getFullYear()}`;
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: DayString, to: DayString): number {
  const ms = parseDay(to).getTime() - parseDay(from).getTime();
  return Math.round(ms / 86_400_000);
}

export function addDays(day: DayString, n: number): DayString {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return toDayString(d);
}

/** Month-and-day key (`MM-DD`), used for "on this day" matching. */
export function monthDay(day: DayString): string {
  return day.slice(5, 10);
}

export function yearOf(day: DayString): number {
  return Number(day.slice(0, 4));
}

/**
 * Cells for a Monday-first month grid. Leading/trailing cells are `null`.
 * Always returns a multiple of 7.
 */
export function monthGrid(year: number, month: number): (DayString | null)[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // Monday = 0
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (DayString | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= count; d++) cells.push(toDayString(new Date(year, month, d)));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function relativeLabel(day: DayString, reference: DayString = today()): string {
  const diff = daysBetween(reference, day);
  if (diff === 0) return 'Bugün';
  if (diff === 1) return 'Yarın';
  if (diff === -1) return 'Dün';
  if (diff > 1) return `${diff} gün sonra`;
  return formatDay(day);
}
