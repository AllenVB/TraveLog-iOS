import { flagOf, travelDays, travelDistanceKm, trips, visitedCountries, yearlyRecap } from '@/lib/travel';
import { memory } from '../test/fixtures';

describe('visitedCountries', () => {
  it('shouldListEachCountryOnceWithItsFlagInVisitOrder', () => {
    const list = visitedCountries([
      memory({ country: 'Fransa', countryCode: 'FR', day: '2025-05-01' }),
      memory({ country: 'Türkiye', countryCode: 'TR', day: '2024-01-01' }),
      memory({ country: 'Turkey', day: '2025-06-01' }),
      memory({ country: 'Japonya', countryCode: 'JP', isPlan: true }),
      memory({ country: '' }),
    ]);
    expect(list.map((c) => [c.name, c.flag, c.count])).toEqual([
      ['Türkiye', '🇹🇷', 2],
      ['Fransa', '🇫🇷', 1],
    ]);
  });

  it('shouldUseWhiteFlagWhenKeyIsNotAnIsoCode', () => {
    expect(flagOf('CY-N')).toBe('🏳️');
    expect(flagOf('narnia')).toBe('🏳️');
  });
});

describe('travelDistanceKm', () => {
  it('shouldSumLegsInDateOrderIgnoringPlansAndUnlocatedMemories', () => {
    const km = travelDistanceKm([
      memory({ day: '2025-02-01', latitude: 39.93, longitude: 32.86 }), // Ankara
      memory({ day: '2025-01-01', latitude: 41.01, longitude: 28.98 }), // İstanbul
      memory({ day: '2025-01-15' }),
      memory({ day: '2025-03-01', latitude: 35.68, longitude: 139.69, isPlan: true }),
    ]);
    expect(km).toBeGreaterThan(340);
    expect(km).toBeLessThan(360);
  });

  it('shouldBeZeroWhenFewerThanTwoLocations', () => {
    expect(travelDistanceKm([memory({ latitude: 41, longitude: 29 })])).toBe(0);
  });
});

describe('trips', () => {
  it('shouldGroupNeighbouringDaysAndDropSingleMemories', () => {
    const list = trips([
      memory({ id: 1, day: '2025-06-01', city: 'İzmir' }),
      memory({ id: 2, day: '2025-06-03', city: 'Bodrum', photos: ['b.jpg'] }),
      memory({ id: 3, day: '2025-06-06', city: 'Ankara' }),
      memory({ id: 4, day: '2025-07-01', city: 'Paris' }),
      memory({ id: 5, day: '2025-07-01', city: 'paris' }),
    ]);
    expect(list).toEqual([
      { id: 4, title: 'Paris', start: '2025-07-01', end: '2025-07-01', memoryCount: 2, cover: null },
      { id: 1, title: 'İzmir · Bodrum', start: '2025-06-01', end: '2025-06-03', memoryCount: 2, cover: 'b.jpg' },
    ]);
  });
});

describe('yearlyRecap', () => {
  it('shouldTotalPerYearNewestFirst', () => {
    const data = [
      memory({ day: '2024-05-01', city: 'İzmir' }),
      memory({ day: '2025-05-01', city: 'İzmir' }),
      memory({ day: '2025-05-01', city: 'Paris', country: 'Fransa' }),
    ];
    expect(yearlyRecap(data)).toEqual([
      { year: 2025, memories: 2, cities: 2, countries: 2 },
      { year: 2024, memories: 1, cities: 1, countries: 1 },
    ]);
    expect(travelDays(data)).toBe(2);
  });
});
