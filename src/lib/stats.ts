import type { Memory } from '@/db/memories';
import { monthDay, today, yearOf, type DayString } from './dates';

export type Stats = {
  memoryCount: number;
  favoriteCount: number;
  planCount: number;
  cityCount: number;
  countryCount: number;
  topCity: string | null;
  cityRanking: { city: string; count: number }[];
};

export const norm = (s: string) => s.trim().toLocaleLowerCase('tr');

/** Lower-case, accent-free form: "Türkiye", "TURKIYE" and "türkiye " all become "turkiye". */
const fold = (s: string) =>
  norm(s)
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ');

/** Turkish and English names of common destinations, for memories saved without a country code. */
const COUNTRY_ALIASES: Record<string, string> = {
  turkiye: 'TR', turkey: 'TR', 'republic of turkiye': 'TR',
  almanya: 'DE', germany: 'DE', deutschland: 'DE',
  fransa: 'FR', france: 'FR',
  italya: 'IT', italy: 'IT', italia: 'IT',
  ispanya: 'ES', spain: 'ES', espana: 'ES',
  yunanistan: 'GR', greece: 'GR',
  ingiltere: 'GB', 'birlesik krallik': 'GB', 'united kingdom': 'GB', england: 'GB',
  hollanda: 'NL', netherlands: 'NL',
  'amerika birlesik devletleri': 'US', abd: 'US', 'united states': 'US', usa: 'US',
  gurcistan: 'GE', georgia: 'GE',
  azerbaycan: 'AZ', azerbaijan: 'AZ',
  'kuzey kibris turk cumhuriyeti': 'CY-N', kktc: 'CY-N',
  'kibris cumhuriyeti': 'CY', kibris: 'CY', cyprus: 'CY',
  bulgaristan: 'BG', bulgaria: 'BG',
  macaristan: 'HU', hungary: 'HU',
  avusturya: 'AT', austria: 'AT',
  isvicre: 'CH', switzerland: 'CH',
  'birlesik arap emirlikleri': 'AE', bae: 'AE', 'united arab emirates': 'AE',
  japonya: 'JP', japan: 'JP',
};

/**
 * Builds a function giving each memory a stable country key: the ISO code when known, else a code
 * recovered from the name (aliases, or a name another memory saved together with its code), else the
 * folded name. Returns null for memories without a country.
 */
export function countryKeyResolver(memories: Memory[]): (m: Memory) => string | null {
  const codeByName = new Map<string, string>();
  for (const m of memories) {
    if (m.countryCode && m.country.trim()) codeByName.set(fold(m.country), m.countryCode.toUpperCase());
  }
  return (m) => {
    if (m.countryCode) return m.countryCode.toUpperCase();
    if (!m.country.trim()) return null;
    const name = fold(m.country);
    return COUNTRY_ALIASES[name] ?? codeByName.get(name) ?? name;
  };
}

/** Counts distinct cities and countries independently, ignoring plans and case. */
export function computeStats(memories: Memory[]): Stats {
  const visited = memories.filter((m) => !m.isPlan);
  const cities = new Map<string, { city: string; count: number }>();
  const countryKey = countryKeyResolver(visited);
  const countries = new Set(visited.map(countryKey).filter((k) => k !== null));
  for (const m of visited) {
    if (m.city.trim()) {
      const key = norm(m.city);
      const entry = cities.get(key);
      if (entry) entry.count++;
      else cities.set(key, { city: m.city.trim(), count: 1 });
    }
  }
  const cityRanking = [...cities.values()].sort((a, b) => b.count - a.count || a.city.localeCompare(b.city, 'tr'));
  return {
    memoryCount: visited.length,
    favoriteCount: memories.filter((m) => m.isFavorite).length,
    planCount: memories.filter((m) => m.isPlan).length,
    cityCount: cities.size,
    countryCount: countries.size,
    topCity: cityRanking[0]?.city ?? null,
    cityRanking,
  };
}

/** Past (non-plan) memories from earlier years on the same month and day. */
export function onThisDay(memories: Memory[], day: DayString = today()): Memory[] {
  return memories.filter((m) => !m.isPlan && monthDay(m.day) === monthDay(day) && yearOf(m.day) < yearOf(day));
}

/** The closest trip plan that is today or later. */
export function nextTrip(memories: Memory[], day: DayString = today()): Memory | null {
  return memories.filter((m) => m.isPlan && m.day >= day).sort((a, b) => a.day.localeCompare(b.day))[0] ?? null;
}

const HASHTAG = /#[^\s#.,;:!?()"']+/g;

/** Hashtags written in a memory's title or story, lower-cased and without repeats. */
export function tagsOf(m: Memory): string[] {
  return [...new Set((`${m.title} ${m.description}`.match(HASHTAG) ?? []).map(norm))];
}

/** Most used hashtags first. */
export function topTags(memories: Memory[], limit = 12): string[] {
  const counts = new Map<string, number>();
  for (const m of memories) for (const tag of tagsOf(m)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'))
    .slice(0, limit)
    .map(([tag]) => tag);
}

export type SortMode = 'newest' | 'oldest' | 'city' | 'favorites';
export type Filter = 'all' | 'favorites' | 'plans';

export function filterAndSort(memories: Memory[], query: string, filter: Filter, sort: SortMode): Memory[] {
  const q = norm(query);
  const filtered = memories.filter((m) => {
    if (filter === 'favorites' && !m.isFavorite) return false;
    if (filter === 'plans' && !m.isPlan) return false;
    if (filter === 'all' && m.isPlan) return false;
    if (!q) return true;
    if (q.startsWith('#') && q.length > 1) return tagsOf(m).includes(q); // a tag matches as a whole word
    return [m.title, m.city, m.country, m.description].some((f) => norm(f).includes(q));
  });
  const byDay = (a: Memory, b: Memory) => b.day.localeCompare(a.day) || b.id - a.id;
  // Plans read best as an agenda: the next trip first.
  if (filter === 'plans' && sort === 'newest') return filtered.sort((a, b) => -byDay(a, b));
  switch (sort) {
    case 'oldest':
      return filtered.sort((a, b) => -byDay(a, b));
    case 'city':
      return filtered.sort((a, b) => a.city.localeCompare(b.city, 'tr') || byDay(a, b));
    case 'favorites':
      return filtered.sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || byDay(a, b));
    default:
      return filtered.sort(byDay);
  }
}
