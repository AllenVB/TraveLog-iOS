import { planReminders } from '@/lib/reminders';
import { memory } from '../test/fixtures';

const NOW = new Date(2025, 5, 10, 12, 0); // 10 June 2025, noon

describe('planReminders', () => {
  it('shouldRemindDayBeforeAndDayOfAFuturePlanAt9', () => {
    const plan = memory({ id: 7, isPlan: true, city: 'Roma', day: '2025-06-20' });
    const reminders = planReminders([plan], NOW);
    expect(reminders.map((r) => r.id)).toEqual(['plan-eve-7', 'plan-day-7']);
    expect(reminders[0].at).toEqual(new Date(2025, 5, 19, 9, 0));
    expect(reminders[1].body).toContain('Roma');
  });

  it('shouldSkipRemindersThatAreAlreadyPast', () => {
    // Plan is tomorrow: the "day before" reminder (today 09:00) has passed at noon.
    const plan = memory({ id: 8, isPlan: true, day: '2025-06-11' });
    expect(planReminders([plan], NOW).map((r) => r.id)).toEqual(['plan-day-8']);
  });

  it('shouldCreateOnThisDayReminderForPastYearMemoriesInsideTheWindow', () => {
    const old = memory({ id: 3, day: '2021-06-15', city: 'Kapadokya' });
    const tooFar = memory({ id: 4, day: '2021-12-25' });
    const reminders = planReminders([old, tooFar], NOW);
    expect(reminders).toHaveLength(1);
    expect(reminders[0].id).toBe('onthisday-2025-06-15');
    expect(reminders[0].body).toBe('4 yıl önce bugün Kapadokya yerindeydin.');
    expect(reminders[0].memoryId).toBe(3);
  });

  it('shouldStayUnderTheIosPendingLimit', () => {
    const plans = Array.from({ length: 50 }, (_, i) =>
      memory({ id: 100 + i, isPlan: true, day: `2025-07-${String((i % 28) + 1).padStart(2, '0')}` }),
    );
    const reminders = planReminders(plans, NOW);
    expect(reminders.length).toBeLessThanOrEqual(60);
    const times = reminders.map((r) => r.at.getTime());
    expect([...times].sort((x, y) => x - y)).toEqual(times);
  });
});
