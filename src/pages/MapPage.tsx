import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from '@/components/Glass';
import { GlassButton } from '@/components/GlassButton';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import type { Memory } from '@/db/memories';
import { formatDay } from '@/lib/dates';
import { photoUri } from '@/services/photos';
import { useApp } from '@/state/AppState';
import { radius, TAB_BAR_HEIGHT, type as typo, useTheme } from '@/theme';

type Located = Memory & { latitude: number; longitude: number };
const CARD_GAP = 12;

export function MapPage({ visible }: { visible: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { memories, haptic } = useApp();
  const mapRef = useRef<MapView>(null);
  const listRef = useRef<FlatList<Located>>(null);
  const [selected, setSelected] = useState(0);

  const located = useMemo(
    () =>
      memories
        .filter((m): m is Located => m.latitude != null && m.longitude != null)
        .sort((a, b) => a.day.localeCompare(b.day)),
    [memories],
  );
  const route = useMemo(
    () => located.filter((m) => !m.isPlan).map((m) => ({ latitude: m.latitude, longitude: m.longitude })),
    [located],
  );

  // Several memories in one city share a pin, so count places and memories separately.
  const placeCount = useMemo(
    () => new Set(located.map((m) => `${m.latitude.toFixed(3)},${m.longitude.toFixed(3)}`)).size,
    [located],
  );

  const cardWidth = width - 64;

  const fitAll = () => {
    if (located.length === 0) return;
    mapRef.current?.fitToCoordinates(
      located.map((m) => ({ latitude: m.latitude, longitude: m.longitude })),
      { edgePadding: { top: insets.top + 80, right: 60, bottom: 280, left: 60 }, animated: true },
    );
  };

  // Frame every pin the first time the page becomes visible and whenever the data changes.
  useEffect(() => {
    if (visible) fitAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, located.length]);

  const focus = (m: Located) => {
    mapRef.current?.animateToRegion(
      { latitude: m.latitude, longitude: m.longitude, latitudeDelta: 0.6, longitudeDelta: 0.6 },
      450,
    );
  };

  const onCardsScrolled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (cardWidth + CARD_GAP));
    const m = located[i];
    if (m && i !== selected) {
      haptic('select');
      setSelected(i);
      focus(m);
    }
  };

  const pinColor = (m: Memory) => (m.isPlan ? t.plan : m.isFavorite ? t.favorite : t.sky);

  return (
    <View style={{ flex: 1 }}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{ latitude: 39, longitude: 35, latitudeDelta: 20, longitudeDelta: 20 }}
        showsCompass={false}
        showsUserLocation={false}
        toolbarEnabled={false}
      >
        {route.length > 1 ? (
          <Polyline coordinates={route} strokeColor={t.accent} strokeWidth={3} lineDashPattern={[6, 6]} />
        ) : null}
        {located.map((m, i) => (
          <Marker
            key={m.id}
            coordinate={{ latitude: m.latitude, longitude: m.longitude }}
            pinColor={pinColor(m)}
            title={m.title}
            description={m.city}
            onPress={() => {
              haptic('select');
              setSelected(i);
              listRef.current?.scrollToIndex({ index: i, animated: true });
            }}
          />
        ))}
      </MapView>

      <View style={[styles.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <GlassSurface style={styles.titlePill}>
          <Text style={[typo.headline, { color: t.text }]}>Gezi Haritam</Text>
          <Text style={[typo.caption, { color: t.textSecondary }]}>
            {placeCount === located.length ? `${placeCount} konum` : `${placeCount} konum · ${located.length} anı`}
          </Text>
        </GlassSurface>
        <GlassButton icon="map" label="Tüm konumları göster" onPress={fitAll} />
      </View>

      <View style={[styles.legend, { top: insets.top + 64 }]} pointerEvents="none">
        <GlassSurface style={styles.legendInner}>
          {[
            { c: t.sky, l: 'Anı' },
            { c: t.favorite, l: 'Favori' },
            { c: t.plan, l: 'Plan' },
          ].map((x) => (
            <View key={x.l} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: x.c }]} />
              <Text style={[typo.caption, { color: t.text }]}>{x.l}</Text>
            </View>
          ))}
        </GlassSurface>
      </View>

      {located.length > 0 ? (
        <FlatList
          ref={listRef}
          data={located}
          horizontal
          keyExtractor={(m) => String(m.id)}
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardWidth + CARD_GAP}
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: 32, gap: CARD_GAP }}
          style={[styles.cards, { bottom: TAB_BAR_HEIGHT + Math.max(insets.bottom, 12) + 16 }]}
          onMomentumScrollEnd={onCardsScrolled}
          getItemLayout={(_, index) => ({ length: cardWidth + CARD_GAP, offset: (cardWidth + CARD_GAP) * index, index })}
          renderItem={({ item }) => (
            <PressableScale
              onPress={() => router.push({ pathname: '/memory/[id]', params: { id: String(item.id) } })}
              style={{ width: cardWidth }}
            >
              <GlassSurface style={styles.card}>
                {item.photos[0] ? (
                  <Image source={{ uri: photoUri(item.photos[0]) }} style={styles.thumb} contentFit="cover" />
                ) : (
                  <View style={[styles.thumb, { backgroundColor: pinColor(item), alignItems: 'center', justifyContent: 'center' }]}>
                    <Icon name="mappin.and.ellipse" size={24} color="#fff" />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[typo.headline, { color: t.text }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={[typo.caption, { color: t.textSecondary }]} numberOfLines={1}>
                    {[item.city, item.country].filter(Boolean).join(', ')}
                  </Text>
                  <Text style={[typo.caption, { color: pinColor(item), marginTop: 4 }]}>
                    {item.isPlan ? 'Plan · ' : ''}
                    {formatDay(item.day)}
                  </Text>
                </View>
                <Icon name="chevron.right" size={14} color={t.textSecondary} />
              </GlassSurface>
            </PressableScale>
          )}
        />
      ) : (
        <View style={[styles.emptyWrap, { bottom: TAB_BAR_HEIGHT + Math.max(insets.bottom, 12) + 16 }]}>
          <GlassSurface style={styles.emptyCard}>
            <Icon name="mappin.and.ellipse" size={22} color={t.accent} />
            <Text style={[typo.callout, { color: t.text, flex: 1 }]}>
              Şehir seçerek eklediğin anılar burada pin olarak görünür.
            </Text>
          </GlassSurface>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  titlePill: { flex: 1, height: 48, borderRadius: 24, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  legend: { position: 'absolute', left: 16 },
  legendInner: { flexDirection: 'row', gap: 12, paddingHorizontal: 14, height: 32, alignItems: 'center', borderRadius: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cards: { position: 'absolute', left: 0, right: 0, flexGrow: 0 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.lg },
  thumb: { width: 64, height: 64, borderRadius: 14 },
  emptyWrap: { position: 'absolute', left: 16, right: 16 },
  emptyCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.md },
});
