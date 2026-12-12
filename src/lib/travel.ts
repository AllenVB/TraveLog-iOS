import type { Memory } from '@/db/memories';
import { CONTINENTS } from './continents';
import { daysBetween, yearOf, type DayString } from './dates';
import { computeStats, countryKeyResolver, norm } from './stats';

/** UN members plus the two observer states. */
export const WORLD_COUNTRIES = 195;
/** Memories at most this many days apart belong to the same trip. */
const TRIP_GAP_DAYS = 2;

export type VisitedCountry = { key: string; name: string; flag: string; count: number };
export type Trip = { id: number; title: string; start: DayString; end: DayString; memoryCount: number; cover: string | null };
export type YearRecap = { year: number; memories: number; cities: number; countries: number };

/** Visited memories (plans excluded), oldest first. */
function timeline(memories: Memory[]): Memory[] {
  return memories.filter((m) => !m.isPlan).sort((a, b) => a.day.localeCompare(b.day) || a.createdAt - b.createdAt);
}

/** Emoji flag for a two-letter ISO code; a plain white flag for anything else. */
export function flagOf(key: string): string {
  if (!/^[A-Z]{2}$/.test(key)) return '🏳️';
  return String.fromCodePoint(...[...key].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Countries in the order they were first visited. */
export function visitedCountries(memories: Memory[]): VisitedCountry[] {
  const list = timeline(memories);
  const keyOf = countryKeyResolver(list);
  const found = new Map<string, VisitedCountry>();
  for (const m of list) {
    const key = keyOf(m);
    if (key === null) continue;
    const entry = found.get(key);
    if (entry) entry.count++;
    else found.set(key, { key, name: m.country.trim() || key, flag: flagOf(key), count: 1 });
  }
  return [...found.values()];
}

/** Great-circle distance in kilometres. */
function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Straight-line distance through the located memories in date order. An estimate, not a route. */
export function travelDistanceKm(memories: Memory[]): number {
  let total = 0;
  let last: { latitude: number; longitude: number } | null = null;
  for (const { latitude, longitude } of timeline(memories)) {
    if (latitude == null || longitude == null) continue;
    if (last) total += haversine(last.latitude, last.longitude, latitude, longitude);
    last = { latitude, longitude };
  }
  return Math.round(total);
}

/** Number of distinct days that have at least one memory. */
export function travelDays(memories: Memory[]): number {
  return new Set(timeline(memories).map((m) => m.day)).size;
}

/** Groups memories on neighbouring days into trips (two or more memories), newest first. */
export function trips(memories: Memory[]): Trip[] {
  const groups: Memory[][] = [];
  for (const m of timeline(memories)) {
    const group = groups[groups.length - 1];
    if (group && daysBetween(group[group.length - 1].day, m.day) <= TRIP_GAP_DAYS) group.push(m);
    else groups.push([m]);
  }
  return groups
    .filter((g) => g.length > 1)
    .map((g) => {
      const cities = new Map<string, string>();
      for (const m of g) {
        const key = norm(m.city);
        if (key && !cities.has(key)) cities.set(key, m.city.trim()); // keep the first spelling
      }
      const names = [...cities.values()];
      const title = names.slice(0, 3).join(' · ') + (names.length > 3 ? ` +${names.length - 3}` : '');
      return {
        id: g[0].id,
        title: title || g[0].title,
        start: g[0].day,
        end: g[g.length - 1].day,
        memoryCount: g.length,
        cover: g.find((m) => m.photos.length > 0)?.photos[0] ?? null,
      };
    })
    .reverse();
}

/** Per-year totals, newest year first. */
export function yearlyRecap(memories: Memory[]): YearRecap[] {
  const list = timeline(memories);
  const keyOf = countryKeyResolver(list);
  const years = new Map<number, { memories: number; cities: Set<string>; countries: Set<string> }>();
  for (const m of list) {
    const year = yearOf(m.day);
    let entry = years.get(year);
    if (!entry) {
      entry = { memories: 0, cities: new Set(), countries: new Set() };
      years.set(year, entry);
    }
    entry.memories++;
    if (m.city.trim()) entry.cities.add(norm(m.city));
    const key = keyOf(m);
    if (key !== null) entry.countries.add(key);
  }
  return [...years]
    .map(([year, e]) => ({ year, memories: e.memories, cities: e.cities.size, countries: e.countries.size }))
    .sort((a, b) => b.year - a.year);
}

export type ContinentProgress = { name: string; visited: number; total: number };
export type Badge = { id: string; title: string; hint: string; value: number; target: number };

export function continentProgress(countries: VisitedCountry[]): ContinentProgress[] {
  const keys = new Set(countries.map((c) => c.key));
  return CONTINENTS.map((c) => ({ name: c.name, visited: c.codes.filter((code) => keys.has(code)).length, total: c.codes.length }));
}

/** Achievements with their current progress; `value` is capped at `target`. Earned ones come first. */
export function badges(memories: Memory[]): Badge[] {
  const stats = computeStats(memories);
  const continents = continentProgress(visitedCountries(memories)).filter((c) => c.visited > 0).length;
  const distance = travelDistanceKm(memories);
  const photos = timeline(memories).reduce((sum, m) => sum + m.photos.length, 0);
  const list: Badge[] = [
    { id: 'first', title: 'İlk adım', hint: 'İlk anını ekle', value: stats.memoryCount, target: 1 },
    { id: 'city5', title: 'Şehir avcısı', hint: '5 şehir gez', value: stats.cityCount, target: 5 },
    { id: 'city20', title: 'Şehir ustası', hint: '20 şehir gez', value: stats.cityCount, target: 20 },
    { id: 'abroad', title: 'Sınır ötesi', hint: '2 ülke gör', value: stats.countryCount, target: 2 },
    { id: 'country10', title: 'Dünya gezgini', hint: '10 ülke gör', value: stats.countryCount, target: 10 },
    { id: 'continent2', title: 'Kıta atlayan', hint: '2 kıtaya ayak bas', value: continents, target: 2 },
    { id: 'km1000', title: 'Uzun yol', hint: 'Anıların arası 1.000 km', value: distance, target: 1000 },
    { id: 'km40000', title: 'Devriâlem', hint: 'Dünyanın çevresi: 40.000 km', value: distance, target: 40000 },
    { id: 'photo50', title: 'Fotoğrafçı', hint: '50 fotoğraf biriktir', value: photos, target: 50 },
  ];
  return list
    .map((b) => ({ ...b, value: Math.min(b.value, b.target) }))
    .sort((a, b) => Number(b.value >= b.target) - Number(a.value >= a.target));
}
