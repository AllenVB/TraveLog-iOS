import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { Memory } from '@/db/memories';
import { daysBetween, formatDay, today } from '@/lib/dates';
import { photoUri } from '@/services/photos';
import { radius, useTheme } from '@/theme';
import { GlassSurface } from './Glass';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

type Props = {
  memory: Memory;
  onOpen: (m: Memory) => void;
  onToggleFavorite: (m: Memory) => void;
  onLongPress: (m: Memory) => void;
};

const DOUBLE_TAP_MS = 240;

/** Photo-first card. Double-tap likes it (with a heart burst), single tap opens, long press shows actions. */
function MemoryCardBase({ memory, onOpen, onToggleFavorite, onLongPress }: Props) {
  const t = useTheme();
  const lastTap = useRef(0);
  const pendingOpen = useRef<ReturnType<typeof setTimeout> | null>(null);
  const burst = useSharedValue(0);
  useEffect(
    () => () => {
      if (pendingOpen.current) clearTimeout(pendingOpen.current);
    },
    [],
  );
  const burstStyle = useAnimatedStyle(() => ({
    opacity: burst.get() > 0 ? 1 : 0,
    transform: [{ scale: burst.get() }],
  }));

  const handlePress = () => {
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      if (pendingOpen.current) clearTimeout(pendingOpen.current);
      pendingOpen.current = null;
      lastTap.current = 0;
      burst.set(
        withSequence(withSpring(1.15, { damping: 9, stiffness: 260 }), withDelay(350, withTiming(0, { duration: 180 }))),
      );
      if (!memory.isFavorite) onToggleFavorite(memory);
      return;
    }
    lastTap.current = now;
    pendingOpen.current = setTimeout(() => {
      pendingOpen.current = null;
      onOpen(memory);
    }, DOUBLE_TAP_MS);
  };

  const cover = memory.photos[0];
  const daysLeft = memory.isPlan ? daysBetween(today(), memory.day) : null;
  const place = [memory.city, memory.country].filter(Boolean).join(', ');

  return (
    <PressableScale
      scaleTo={0.98}
      onPress={handlePress}
      onLongPress={() => onLongPress(memory)}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={`${memory.title}, ${place}, ${formatDay(memory.day)}`}
      accessibilityHint="Açmak için dokun, beğenmek için iki kez dokun"
      style={[styles.card, { backgroundColor: t.surface }]}
    >
      {cover ? (
        <Image source={{ uri: photoUri(cover) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} recyclingKey={cover} />
      ) : (
        <LinearGradient
          colors={memory.isPlan ? ['#FFB547', '#FF7A45'] : ['#4C8DFF', '#7B5CFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.72)']} style={styles.shade} />

      <View style={styles.topRow}>
        {memory.isPlan ? (
          <GlassSurface variant="clear" style={styles.badge}>
            <Icon name="airplane.departure" size={13} color="#fff" />
            <Text style={styles.badgeText}>
              {daysLeft === null ? '' : daysLeft > 0 ? `${daysLeft} gün kaldı` : daysLeft === 0 ? 'Bugün!' : 'Gerçekleşti mi?'}
            </Text>
          </GlassSurface>
        ) : (
          <View />
        )}
        <Pressable
          onPress={() => onToggleFavorite(memory)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={memory.isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
        >
          <GlassSurface interactive variant="clear" style={styles.heartBtn}>
            <Icon name={memory.isFavorite ? 'heart.fill' : 'heart'} size={18} color={memory.isFavorite ? t.favorite : '#fff'} />
          </GlassSurface>
        </Pressable>
      </View>

      <Animated.View pointerEvents="none" style={[styles.burst, burstStyle]}>
        <Icon name="heart.fill" size={96} color="#fff" />
      </Animated.View>

      <View style={styles.bottom}>
        <Text style={styles.meta} numberOfLines={1}>
          {formatDay(memory.day).toUpperCase()}
          {memory.photos.length > 1 ? `  ·  ${memory.photos.length} FOTOĞRAF` : ''}
        </Text>
        <Text style={styles.title} numberOfLines={2}>
          {memory.title}
        </Text>
        {place ? (
          <View style={styles.placeRow}>
            <Icon name="mappin.and.ellipse" size={13} color="rgba(255,255,255,0.85)" />
            <Text style={styles.place} numberOfLines={1}>
              {place}
            </Text>
          </View>
        ) : null}
      </View>
    </PressableScale>
  );
}

export const MemoryCard = memo(MemoryCardBase);

const styles = StyleSheet.create({
  card: {
    height: 340,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginHorizontal: 16,
    marginBottom: 16,
    borderCurve: 'continuous',
  },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 30, borderRadius: 15 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  heartBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  burst: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  bottom: { position: 'absolute', left: 18, right: 18, bottom: 18 },
  meta: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  title: { color: '#fff', fontSize: 24, fontWeight: '800', letterSpacing: -0.4, marginTop: 4 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  place: { color: 'rgba(255,255,255,0.9)', fontSize: 14, fontWeight: '500', flexShrink: 1 },
});
