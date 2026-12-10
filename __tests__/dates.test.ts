import { addDays, daysBetween, formatDay, monthDay, monthGrid, relativeLabel, toDayString } from '@/lib/dates';

describe('dates', () => {
  it('shouldFormatLocalDayWithoutTimezoneShift', () => {
    expect(toDayString(new Date(2025, 0, 5, 23, 59))).toBe('2025-01-05');
  });

  it('shouldFormatDayInTurkish', () => {
    expect(formatDay('2024-08-30')).toBe('30 Ağustos 2024');
  });

  it('shouldCountDaysAcrossMonthAndYearBoundaries', () => {
    expect(daysBetween('2024-12-31', '2025-01-01')).toBe(1);
    expect(daysBetween('2025-03-10', '2025-03-01')).toBe(-9);
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29'); // leap year
    expect(addDays('2025-03-01', -1)).toBe('2025-02-28');
  });

  it('shouldExtractMonthDay', () => {
    expect(monthDay('2019-07-04')).toBe('07-04');
  });

  describe('monthGrid', () => {
    it('shouldStartOnMondayAndPadToFullWeeks', () => {
      // 1 September 2025 is a Monday: no leading blanks.
      const sept = monthGrid(2025, 8);
      expect(sept[0]).toBe('2025-09-01');
      expect(sept.length % 7).toBe(0);
      // 1 June 2025 is a Sunday: six leading blanks.
      const june = monthGrid(2025, 5);
      expect(june.slice(0, 6).every((c) => c === null)).toBe(true);
      expect(june[6]).toBe('2025-06-01');
      expect(june.filter(Boolean)).toHaveLength(30);
    });
  });

  it('shouldDescribeRelativeDays', () => {
    expect(relativeLabel('2025-05-10', '2025-05-10')).toBe('Bugün');
    expect(relativeLabel('2025-05-11', '2025-05-10')).toBe('Yarın');
    expect(relativeLabel('2025-05-15', '2025-05-10')).toBe('5 gün sonra');
  });
});
