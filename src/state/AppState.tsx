import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  deleteAllMemories,
  deleteMemory,
  listMemories,
  saveMemory,
  setFavorite,
  type Memory,
  type MemoryInput,
} from '@/db/memories';
import { loadPreferences, loadProfile, savePreferences, saveProfile, type Preferences, type Profile } from '@/db/settings';
import { rescheduleReminders } from '@/services/notifications';
import { deleteAllPhotoFiles } from '@/services/photos';

type HapticKind = 'tap' | 'select' | 'success' | 'warning' | 'heavy';

type AppState = {
  ready: boolean;
  memories: Memory[];
  profile: Profile;
  preferences: Preferences;
  refresh: () => Promise<void>;
  save: (input: MemoryInput, id?: number) => Promise<number>;
  toggleFavorite: (id: number) => Promise<void>;
  remove: (id: number) => Promise<void>;
  wipeAll: () => Promise<void>;
  updateProfile: (p: Profile) => Promise<void>;
  updatePreferences: (patch: Partial<Preferences>) => Promise<void>;
  haptic: (kind?: HapticKind) => void;
};

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [profile, setProfile] = useState<Profile>({ name: '', homeCity: '', avatar: null });
  const [preferences, setPreferences] = useState<Preferences>({
    onboarded: false,
    lockEnabled: false,
    remindersEnabled: true,
    hapticsEnabled: true,
  });
  // Latest values for stable callbacks, synced after each commit.
  const prefsRef = useRef(preferences);
  const memoriesRef = useRef(memories);
  useEffect(() => {
    prefsRef.current = preferences;
    memoriesRef.current = memories;
  }, [preferences, memories]);

  const refresh = useCallback(async () => {
    setMemories(await listMemories());
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [m, p, pr] = await Promise.all([listMemories(), loadProfile(), loadPreferences()]);
      if (!alive) return;
      setMemories(m);
      setProfile(p);
      setPreferences(pr);
      setReady(true);
    })().catch((e: unknown) => {
      console.error('Failed to load local data', e);
      if (alive) setReady(true); // show the (empty) app rather than an endless splash
    });
    return () => {
      alive = false;
    };
  }, []);

  // Keep the local reminder schedule in sync with the data.
  useEffect(() => {
    if (!ready) return;
    rescheduleReminders(memories, preferences.remindersEnabled).catch((e: unknown) =>
      console.warn('Reminder scheduling failed', e),
    );
  }, [ready, memories, preferences.remindersEnabled]);

  const haptic = useCallback((kind: HapticKind = 'tap') => {
    if (!prefsRef.current.hapticsEnabled) return;
    const run = {
      tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
      heavy: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
      select: () => Haptics.selectionAsync(),
      success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
      warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
    }[kind];
    run().catch(() => undefined); // haptics are best-effort (simulator, low power mode)
  }, []);

  const save = useCallback(
    async (input: MemoryInput, id?: number) => {
      const newId = await saveMemory(input, id);
      await refresh();
      return newId;
    },
    [refresh],
  );

  const toggleFavorite = useCallback(async (id: number) => {
    const current = memoriesRef.current.find((m) => m.id === id);
    if (!current) return;
    const next = !current.isFavorite;
    setMemories((list) => list.map((m) => (m.id === id ? { ...m, isFavorite: next } : m)));
    try {
      await setFavorite(id, next);
    } catch (e) {
      setMemories((list) => list.map((m) => (m.id === id ? { ...m, isFavorite: !next } : m)));
      throw e;
    }
  }, []);

  const remove = useCallback(
    async (id: number) => {
      await deleteMemory(id);
      await refresh();
    },
    [refresh],
  );

  const wipeAll = useCallback(async () => {
    await deleteAllMemories();
    deleteAllPhotoFiles();
    await saveProfile({ name: '', homeCity: '', avatar: null });
    setProfile({ name: '', homeCity: '', avatar: null });
    await refresh();
  }, [refresh]);

  const updateProfile = useCallback(async (p: Profile) => {
    await saveProfile(p);
    setProfile(p);
  }, []);

  const updatePreferences = useCallback(async (patch: Partial<Preferences>) => {
    const next = { ...prefsRef.current, ...patch };
    await savePreferences(next);
    setPreferences(next);
  }, []);

  const value = useMemo<AppState>(
    () => ({
      ready,
      memories,
      profile,
      preferences,
      refresh,
      save,
      toggleFavorite,
      remove,
      wipeAll,
      updateProfile,
      updatePreferences,
      haptic,
    }),
    [ready, memories, profile, preferences, refresh, save, toggleFavorite, remove, wipeAll, updateProfile, updatePreferences, haptic],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside AppStateProvider');
  return ctx;
}
