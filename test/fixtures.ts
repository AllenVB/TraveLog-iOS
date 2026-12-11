import type { Memory } from '@/db/memories';

let nextId = 1;

/** Builds a memory with sensible defaults; override only what a test cares about. */
export function memory(overrides: Partial<Memory> = {}): Memory {
  const id = overrides.id ?? nextId++;
  return {
    id,
    title: `Anı ${id}`,
    description: '',
    city: 'İstanbul',
    country: 'Türkiye',
    countryCode: '',
    latitude: null,
    longitude: null,
    weather: null,
    day: '2025-06-01',
    isFavorite: false,
    isPlan: false,
    createdAt: 0,
    photos: [],
    ...overrides,
  };
}
