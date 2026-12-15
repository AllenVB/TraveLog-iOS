import { computeStats, filterAndSort, nextTrip, onThisDay, tagsOf, topTags } from '@/lib/stats';
import { memory } from '../test/fixtures';

describe('computeStats', () => {
  it('shouldCountDistinctCitiesAndCountriesIgnoringCaseAndPlans', () => {
    const stats = computeStats([
      memory({ city: 'İzmir', country: 'Türkiye' }),
      memory({ city: 'izmir ', country: 'türkiye' }),
      memory({ city: 'Paris', country: 'Fransa', isFavorite: true }),
      memory({ city: 'Tokyo', country: 'Japonya', isPlan: true }),
    ]);
    expect(stats.memoryCount).toBe(3);
    expect(stats.planCount).toBe(1);
    expect(stats.favoriteCount).toBe(1);
    expect(stats.cityCount).toBe(2);
    expect(stats.countryCount).toBe(2);
    expect(stats.topCity).toBe('İzmir');
    expect(stats.cityRanking[0]).toEqual({ city: 'İzmir', count: 2 });
  });

  it('shouldCountOneCountryWhenSameCountryIsNamedDifferently', () => {
    const stats = computeStats([
      memory({ city: 'Ankara', country: 'Türkiye', countryCode: 'TR' }),
      memory({ city: 'Bandırma', country: 'Turkey', countryCode: '' }),
      memory({ city: 'Bursa', country: 'TURKIYE ', countryCode: '' }),
      memory({ city: 'İzmir', country: 'Türkiye', countryCode: 'tr' }),
    ]);
    expect(stats.countryCount).toBe(1);
  });

  it('shouldRecoverCodeFromAnotherMemoryWhenNameIsNotAnAlias', () => {
    const stats = computeStats([
      memory({ city: 'Lizbon', country: 'Portekiz', countryCode: 'PT' }),
      memory({ city: 'Porto', country: 'portekiz', countryCode: '' }),
      memory({ city: 'Viyana', country: 'Avusturya', countryCode: 'AT' }),
    ]);
    expect(stats.countryCount).toBe(2);
  });

  it('shouldHandleNoMemories', () => {
    const stats = computeStats([]);
    expect(stats.cityCount).toBe(0);
    expect(stats.topCity).toBeNull();
  });
});

describe('onThisDay', () => {
  it('shouldReturnOnlyPastYearsOnSameMonthDayExcludingPlans', () => {
    const hit = memory({ day: '2022-03-15' });
    const result = onThisDay(
      [hit, memory({ day: '2025-03-15' }), memory({ day: '2022-03-16' }), memory({ day: '2021-03-15', isPlan: true })],
      '2025-03-15',
    );
    expect(result).toEqual([hit]);
  });
});

describe('filterAndSort', () => {
  const a = memory({ title: 'Galata', city: 'İstanbul', day: '2024-01-01' });
  const b = memory({ title: 'Louvre', city: 'Paris', day: '2024-05-01', isFavorite: true });
  const c = memory({ title: 'Shibuya', city: 'Tokyo', day: '2026-09-01', isPlan: true });
  const d = memory({ title: 'Fuji', city: 'Tokyo', day: '2026-07-01', isPlan: true });

  it('shouldHidePlansFromAllAndShowThemSoonestFirstInPlans', () => {
    expect(filterAndSort([a, b, c, d], '', 'all', 'newest')).toEqual([b, a]);
    expect(filterAndSort([a, b, c, d], '', 'plans', 'newest')).toEqual([d, c]);
  });

  it('shouldSearchCaseInsensitivelyWithTurkishCharacters', () => {
    expect(filterAndSort([a, b], 'istanbul', 'all', 'newest')).toEqual([a]);
    expect(filterAndSort([a, b], 'LOUV', 'all', 'newest')).toEqual([b]);
  });

  it('shouldSortByCityAndFavorites', () => {
    expect(filterAndSort([b, a], '', 'all', 'city').map((m) => m.city)).toEqual(['İstanbul', 'Paris']);
    expect(filterAndSort([a, b], '', 'all', 'favorites')[0]).toBe(b);
    expect(filterAndSort([a, b], '', 'favorites', 'newest')).toEqual([b]);
  });
});

describe('hashtags', () => {
  const list = [
    memory({ id: 901, description: 'Harika #Yemek ve #deniz.' }),
    memory({ id: 902, title: '#yemek turu', description: '#yemekler #yemek' }),
    memory({ id: 903, description: 'etiketsiz' }),
  ];

  it('shouldCollectTagsOnceAndRankByUse', () => {
    expect(tagsOf(list[0])).toEqual(['#yemek', '#deniz']);
    expect(topTags(list)).toEqual(['#yemek', '#deniz', '#yemekler']);
  });

  it('shouldMatchWholeTagsOnly', () => {
    expect(filterAndSort(list, '#deniz', 'all', 'newest').map((m) => m.id)).toEqual([901]);
    expect(filterAndSort(list, '#yeme', 'all', 'newest')).toEqual([]);
  });
});

describe('nextTrip', () => {
  it('shouldPickTheClosestPlanFromTodayOn', () => {
    const list = [
      memory({ id: 911, isPlan: true, day: '2026-03-01' }),
      memory({ id: 912, isPlan: true, day: '2026-02-01' }),
      memory({ id: 913, isPlan: true, day: '2026-01-01' }),
      memory({ id: 914, day: '2026-01-20' }),
    ];
    expect(nextTrip(list, '2026-01-15')?.id).toBe(912);
    expect(nextTrip(list, '2026-03-01')?.id).toBe(911);
    expect(nextTrip(list, '2026-04-01')).toBeNull();
  });
});
