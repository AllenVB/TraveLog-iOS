import { BlurView } from 'expo-blur';
import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { useApp } from '@/state/AppState';
import { type as typo, useTheme } from '@/theme';
import { Icon } from './Icon';
import { Button } from './ui';

/** Re-lock only after the app has been away this long, so quick app switches don't nag. */
const RELOCK_AFTER_MS = 30_000;

/**
 * Screens presented as native modals sit above the app's root view, so on iOS the cover has to live
 * in a window-level overlay to hide them too.
 */
function AboveModals({ children }: { children: ReactNode }) {
  return Platform.OS === 'ios' ? <FullWindowOverlay>{children}</FullWindowOverlay> : <>{children}</>;
}

/**
 * When the user enabled the app lock, content stays covered until Face ID / Touch ID / passcode
 * succeeds. While the app is in the app switcher the content is blurred either way.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const t = useTheme();
  const { preferences } = useApp();
  const enabled = preferences.lockEnabled;
  const [locked, setLocked] = useState(enabled);
  const [obscured, setObscured] = useState(false);
  const leftAt = useRef<number | null>(null);
  const authenticating = useRef(false);

  const unlock = useCallback(async () => {
    if (authenticating.current) return;
    authenticating.current = true;
    try {
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: 'TraveLog kilidini aç',
        cancelLabel: 'Vazgeç',
        disableDeviceFallback: false, // allow the device passcode if biometrics fail
      });
      if (res.success) setLocked(false);
    } finally {
      authenticating.current = false;
    }
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setObscured(false);
        if (enabled && leftAt.current !== null && Date.now() - leftAt.current > RELOCK_AFTER_MS) setLocked(true);
        leftAt.current = null;
      } else {
        // The Face ID sheet itself makes the app 'inactive'; don't treat that as leaving.
        if (authenticating.current) return;
        if (enabled) setObscured(true);
        if (state === 'background' && leftAt.current === null) leftAt.current = Date.now();
      }
    });
    return () => sub.remove();
  }, [enabled]);

  // Turning the lock off in Settings unlocks immediately.
  const showLock = enabled && locked;

  useEffect(() => {
    if (showLock && AppState.currentState === 'active') void unlock();
  }, [showLock, unlock]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {showLock || obscured ? (
        <AboveModals>
          <View style={StyleSheet.absoluteFill}>
          <BlurView intensity={80} tint={t.isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
          {showLock ? (
            <View style={styles.center}>
              <View style={[styles.lockIcon, { backgroundColor: t.accent }]}>
                <Icon name="lock.fill" size={30} color="#fff" />
              </View>
              <Text style={[typo.title, { color: t.text }]}>TraveLog kilitli</Text>
              <Text style={[typo.body, { color: t.textSecondary, textAlign: 'center' }]}>
                Anılarını görmek için kimliğini doğrula.
              </Text>
              <Button title="Kilidi aç" icon="faceid" onPress={() => void unlock()} style={{ alignSelf: 'stretch', marginTop: 12 }} />
            </View>
          ) : null}
          </View>
        </AboveModals>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 40 },
  lockIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
});
