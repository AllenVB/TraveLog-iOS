import { Redirect, router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { GlassTabBar, type TabSpec } from '@/components/GlassTabBar';
import { CalendarPage } from '@/pages/CalendarPage';
import { FeedPage } from '@/pages/FeedPage';
import { MapPage } from '@/pages/MapPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { useApp } from '@/state/AppState';
import { useTheme } from '@/theme';

const AnimatedPager = Animated.createAnimatedComponent(PagerView);

const TABS: TabSpec[] = [
  { key: 'feed', label: 'Anılar', icon: 'house', iconActive: 'house.fill' },
  { key: 'map', label: 'Harita', icon: 'map', iconActive: 'map.fill' },
  { key: 'calendar', label: 'Takvim', icon: 'calendar', iconActive: 'calendar' },
  { key: 'profile', label: 'Profil', icon: 'person.crop.circle', iconActive: 'person.crop.circle.fill' },
];
const MAP_PAGE = 1;

/**
 * Home: the four main pages side by side. Swipe left/right between them like Instagram,
 * or tap the floating glass tab bar. The map page keeps horizontal drags for panning
 * the map, so paging is paused while it is on screen.
 */
export default function Home() {
  const t = useTheme();
  const { preferences, haptic } = useApp();
  const pager = useRef<PagerView>(null);
  const [page, setPage] = useState(0);
  const [{ progress, onPageScroll }] = useState(() => {
    const pos = new Animated.Value(0);
    const off = new Animated.Value(0);
    return {
      progress: Animated.add(pos, off),
      onPageScroll: Animated.event([{ nativeEvent: { position: pos, offset: off } }], { useNativeDriver: true }),
    };
  });

  // The page-selected handler gives the haptic tick, so tab taps don't double up.
  const select = useCallback((i: number) => pager.current?.setPage(i), []);

  const add = useCallback(() => {
    haptic('heavy');
    router.push('/memory/edit');
  }, [haptic]);

  if (!preferences.onboarded) return <Redirect href="/onboarding" />;

  return (
    <View style={[styles.root, { backgroundColor: t.background }]}>
      <AnimatedPager
        ref={pager}
        style={styles.root}
        initialPage={0}
        offscreenPageLimit={1}
        overdrag
        scrollEnabled={page !== MAP_PAGE}
        onPageScroll={onPageScroll}
        onPageSelected={(e) => {
          const next = e.nativeEvent.position;
          if (next !== page) haptic('select');
          setPage(next);
        }}
      >
        <View key="feed" style={styles.root}>
          <FeedPage onAdd={add} />
        </View>
        <View key="map" style={styles.root}>
          <MapPage visible={page === MAP_PAGE} />
        </View>
        <View key="calendar" style={styles.root}>
          <CalendarPage />
        </View>
        <View key="profile" style={styles.root}>
          <ProfilePage />
        </View>
      </AnimatedPager>

      <GlassTabBar tabs={TABS} active={page} progress={progress} onSelect={select} onAdd={add} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
