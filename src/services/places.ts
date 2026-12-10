import { fetchJson } from './http';

const MAX_PLACES = 10;
const BLOCKED_WORDS = [
  'earthquake', 'deprem', 'list of', 'liste', '(disambiguation)', 'census', 'election',
  'massacre', 'battle of', 'siege of', 'treaty of', 'uprising', 'revolt', 'war ', 'timeline',
];

/** Filters out Wikipedia/OSM names that are not visitable places (events, lists, years). */
export function isGoodPlaceTitle(title: string | undefined | null): title is string {
  if (!title) return false;
  const t = title.toLowerCase().trim();
  if (t.length === 0) return false;
  if (/^\d{3,4}\b/.test(t)) return false;
  return !BLOCKED_WORDS.some((w) => t.includes(w));
}

type OverpassElement = {
  tags?: {
    name?: string;
    'name:tr'?: string;
    'name:en'?: string;
    tourism?: string;
    historic?: string;
    wikidata?: string;
    wikipedia?: string;
  };
};

function rank(e: OverpassElement): number {
  const t = e.tags;
  if (!t) return 0;
  let score = 0;
  if (t.wikidata || t.wikipedia) score += 100; // well-known places first
  if (t.tourism === 'attraction') score += 30;
  if (t.historic) score += 20;
  if (t.tourism === 'museum') score += 10;
  return score;
}

/** Deduplicates, filters and ranks raw OSM elements into at most MAX_PLACES names. */
export function pickOverpassNames(elements: OverpassElement[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of [...elements].sort((a, b) => rank(b) - rank(a))) {
    const name = e.tags?.['name:tr'] ?? e.tags?.name ?? e.tags?.['name:en'];
    if (!isGoodPlaceTitle(name)) continue;
    const key = name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name.trim());
    if (out.length >= MAX_PLACES) break;
  }
  return out;
}

async function fromOverpass(lat: number, lon: number): Promise<string[]> {
  const around = `(around:25000,${lat},${lon})`;
  const historic = '["historic"~"monument|memorial|castle|archaeological_site|ruins|fort|palace|tomb"]';
  const query =
    `[out:json][timeout:25];(` +
    `nwr["tourism"="attraction"]${around};` +
    `nwr${historic}${around};` +
    `nwr["tourism"="museum"]${around};` +
    `);out tags center 120;`;
  const data = await fetchJson<{ elements?: OverpassElement[] }>('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(query),
  });
  return pickOverpassNames(data.elements ?? []);
}

async function fromWikipedia(lat: number, lon: number): Promise<string[]> {
  const url =
    'https://tr.wikipedia.org/w/api.php?action=query&list=geosearch&gsradius=10000&gslimit=20' +
    `&gsnamespace=0&format=json&origin=*&gscoord=${lat}|${lon}`;
  const data = await fetchJson<{ query?: { geosearch?: { title: string }[] } }>(url);
  return (data.query?.geosearch ?? [])
    .map((g) => g.title)
    .filter(isGoodPlaceTitle)
    .slice(0, MAX_PLACES);
}

/** Famous sights near a coordinate: OpenStreetMap first, Wikipedia as a fallback. */
export async function famousPlaces(lat: number, lon: number): Promise<string[]> {
  try {
    const names = await fromOverpass(lat, lon);
    if (names.length > 0) return names;
  } catch {
    // Overpass is often rate limited; the Wikipedia fallback below covers it.
  }
  return fromWikipedia(lat, lon);
}
