import type { Memory } from '@/db/memories';
import { addDays, monthDay, parseDay, toDayString, yearOf, type DayString } from './dates';

/** iOS keeps at most 64 pending local notifications per app; stay under it. */
const HORIZON_DAYS = 60;
const MAX_PENDING = 60;
const REMINDER_HOUR = 9;

export type Reminder = { id: string; title: string; body: string; at: Date; memoryId: number };

function at9(day: DayString): Date {
  const d = parseDay(day);
  d.setHours(REMINDER_HOUR, 0, 0, 0);
  return d;
}

/** Pure planning step: which reminders to schedule for the next HORIZON_DAYS. */
export function planReminders(memories: Memory[], now: Date = new Date()): Reminder[] {
  const start = toDayString(now);
  const out: Reminder[] = [];

  // Plans: the day before and the day of the trip.
  for (const m of memories) {
    if (!m.isPlan) continue;
    const where = m.city || m.title;
    out.push({
      id: `plan-eve-${m.id}`,
      title: 'Yarın yola çıkıyorsun ✈️',
      body: `${where} planın yarın. Valizi hazırladın mı?`,
      at: at9(addDays(m.day, -1)),
      memoryId: m.id,
    });
    out.push({
      id: `plan-day-${m.id}`,
      title: 'Bugün gezi günü! 🧳',
      body: `${where} seni bekliyor. İyi yolculuklar!`,
      at: at9(m.day),
      memoryId: m.id,
    });
  }

  // "On this day": past memories sharing a month-day with an upcoming day.
  const byMonthDay = new Map<string, Memory[]>();
  for (const m of memories) {
    if (m.isPlan) continue;
    const key = monthDay(m.day);
    byMonthDay.set(key, [...(byMonthDay.get(key) ?? []), m]);
  }
  for (let i = 0; i < HORIZON_DAYS; i++) {
    const day = addDays(start, i);
    const matches = (byMonthDay.get(monthDay(day)) ?? []).filter((m) => yearOf(m.day) < yearOf(day));
    if (matches.length === 0) continue;
    const oldest = matches.reduce((a, b) => (a.day < b.day ? a : b));
    const years = yearOf(day) - yearOf(oldest.day);
    out.push({
      id: `onthisday-${day}`,
      title: 'Bu gün geçmişte 📸',
      body:
        matches.length === 1
          ? `${years} yıl önce bugün ${oldest.city || oldest.title} yerindeydin.`
          : `${years} yıl önce bugün ${oldest.city || oldest.title} ve ${matches.length - 1} anı daha.`,
      at: at9(day),
      memoryId: oldest.id,
    });
  }

  return out
    .filter((r) => r.at.getTime() > now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_PENDING);
}

