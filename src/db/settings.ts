import { getDb } from './database';

export type Profile = {
  name: string;
  homeCity: string;
  avatar: string | null; // photo file name
};

export type Preferences = {
  onboarded: boolean;
  lockEnabled: boolean;
  remindersEnabled: boolean;
  hapticsEnabled: boolean;
};

const DEFAULT_PROFILE: Profile = { name: '', homeCity: '', avatar: null };
const DEFAULT_PREFERENCES: Preferences = {
  onboarded: false,
  lockEnabled: false,
  remindersEnabled: true,
  hapticsEnabled: true,
};

async function read<T>(key: string, fallback: T): Promise<T> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  if (!row) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(row.value) as Partial<T>) };
  } catch {
    return fallback; // a corrupt value falls back to defaults instead of crashing startup
  }
}

async function write<T>(key: string, value: T): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}

export const loadProfile = () => read('profile', DEFAULT_PROFILE);
export const saveProfile = (p: Profile) => write('profile', p);
export const loadPreferences = () => read('preferences', DEFAULT_PREFERENCES);
export const savePreferences = (p: Preferences) => write('preferences', p);
