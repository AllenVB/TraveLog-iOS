import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Expenses } from '@/components/Expenses';
import { GlassSurface } from '@/components/Glass';
import { GlassButton } from '@/components/GlassButton';
import { Icon } from '@/components/Icon';
import { PackingList } from '@/components/PackingList';
import { PhotoViewer } from '@/components/PhotoViewer';
import { Button, Card, EmptyState, SectionTitle } from '@/components/ui';
import { getMemory, markPlanDone, setPlaceVisited, type MemoryDetail } from '@/db/memories';
import { daysBetween, formatDay, today } from '@/lib/dates';
import { confirmDelete, shareMemory, showSheet } from '@/lib/sheet';
import { photoUri } from '@/services/photos';
import { useApp } from '@/state/AppState';
import { radius, type as typo, useTheme } from '@/theme';

export default function MemoryDetailScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const memoryId = Number(id);
  const { toggleFavorite, remove, refresh, haptic } = useApp();
  const [memory, setMemory] = useState<MemoryDetail | null | undefined>(undefined);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [viewing, setViewing] = useState<number | null>(null);
  const [scrollY] = useState(() => new Animated.Value(0));
  const heroHeight = Math.round(height * 0.56);

  const load = useCallback(async () => {
    setMemory(await getMemory(memoryId));
  }, [memoryId]);

  // Reload whenever the screen regains focus (e.g. after editing).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (memory === undefined) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }
  if (memory === null) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <EmptyState icon="magnifyingglass" title="Anı bulunamadı" message="Silinmiş olabilir." action={<Button title="Geri dön" onPress={() => router.back()} />} />
      </View>
    );
  }

  const m = memory;
  const daysLeft = m.isPlan ? daysBetween(today(), m.day) : null;
  const visitedCount = m.places.filter((p) => p.isVisited).length;

  const like = async () => {
    haptic(m.isFavorite ? 'tap' : 'success');
    setMemory({ ...m, isFavorite: !m.isFavorite });
    await toggleFavorite(m.id);
  };

  const togglePlace = async (placeId: number, visited: boolean) => {
    haptic('select');
    setMemory({ ...m, places: m.places.map((p) => (p.id === placeId ? { ...p, isVisited: visited } : p)) });
    await setPlaceVisited(placeId, visited);
  };

  const completePlan = async () => {
    await markPlanDone(m.id);
    haptic('success');
    await Promise.all([load(), refresh()]);
  };

  const more = () =>
    showSheet(m.title, [
      { label: 'Düzenle', onPress: () => router.push({ pathname: '/memory/edit', params: { id: String(m.id) } }) },
      { label: 'Paylaş', onPress: () => void shareMemory(m) },
      {
        label: 'Sil',
        destructive: true,
        onPress: () =>
          confirmDelete('Anı', async () => {
            await remove(m.id);
            haptic('warning');
            router.back();
          }),
      },
    ]);

  // Pulling down stretches the hero photo; scrolling up gently parallaxes it.
  const heroScale = scrollY.interpolate({ inputRange: [-heroHeight, 0], outputRange: [2, 1], extrapolateRight: 'clamp' });
  const heroTranslate = scrollY.interpolate({
    inputRange: [-heroHeight, 0, heroHeight],
    outputRange: [-heroHeight / 2, 0, heroHeight * 0.35],
  });

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <Animated.View style={{ height: heroHeight, transform: [{ translateY: heroTranslate }, { scale: heroScale }] }}>
          {m.photos.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setPhotoIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            >
              {m.photos.map((p, i) => (
                <Pressable key={p} onPress={() => setViewing(i)} accessibilityRole="imagebutton" accessibilityLabel={`Fotoğraf ${i + 1}, tam ekran aç`}>
                  <Image source={{ uri: photoUri(p) }} style={{ width, height: heroHeight }} contentFit="cover" transition={200} />
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <LinearGradient colors={m.isPlan ? ['#FFB547', '#FF7A45'] : ['#4C8DFF', '#7B5CFF']} style={StyleSheet.absoluteFill} />
          )}
          <LinearGradient colors={['rgba(0,0,0,0.35)', 'transparent']} style={styles.topShade} pointerEvents="none" />
          {m.photos.length > 1 ? (
            <View style={styles.dotsWrap} pointerEvents="none">
              <GlassSurface variant="clear" style={styles.dots}>
                {m.photos.map((p, i) => (
                  <View key={p} style={[styles.dot, { opacity: i === photoIndex ? 1 : 0.45, width: i === photoIndex ? 16 : 6 }]} />
                ))}
              </GlassSurface>
            </View>
          ) : null}
        </Animated.View>

        <View style={[styles.sheet, { backgroundColor: t.background }]}>
          <Text style={[typo.micro, { color: t.accent }]}>
            {formatDay(m.day).toUpperCase()}
            {m.isPlan ? ' · PLAN' : ''}
          </Text>
          <Text style={[typo.largeTitle, { color: t.text, marginTop: 4 }]}>{m.title}</Text>
          {m.city || m.country ? (
            <View style={styles.row}>
              <Icon name="mappin.and.ellipse" size={15} color={t.textSecondary} />
              <Text style={[typo.callout, { color: t.textSecondary }]}>{[m.city, m.country].filter(Boolean).join(', ')}</Text>
            </View>
          ) : null}

          {m.isPlan && daysLeft !== null ? (
            <Card style={[styles.planCard, { borderColor: t.plan }]}>
              <Icon name="airplane.departure" size={22} color={t.plan} />
              <View style={{ flex: 1 }}>
                <Text style={[typo.headline, { color: t.text }]}>
                  {daysLeft > 0 ? `${daysLeft} gün kaldı` : daysLeft === 0 ? 'Bugün yola çıkıyorsun!' : 'Bu gezi gerçekleşti mi?'}
                </Text>
                <Text style={[typo.caption, { color: t.textSecondary }]}>
                  {daysLeft > 0 ? 'Bir gün önce ve gezi günü sabah hatırlatırız.' : 'Anıya dönüştürüp fotoğraflarını ekleyebilirsin.'}
                </Text>
              </View>
            </Card>
          ) : null}
          {m.isPlan && daysLeft !== null && daysLeft <= 0 ? (
            <Button title="Gittim! Anıya dönüştür" icon="checkmark" onPress={() => void completePlan()} style={{ marginTop: 10 }} />
          ) : null}

          {m.weather ? (
            <Card style={styles.weather}>
              <Text style={[typo.callout, { color: t.text }]}>{m.weather}</Text>
            </Card>
          ) : null}

          {m.description ? <Text style={[styles.description, { color: t.text }]}>{m.description}</Text> : null}

          {m.places.length > 0 ? (
            <Card style={{ marginTop: 18 }}>
              <SectionTitle
                action={
                  <Text style={[typo.caption, { color: t.textSecondary }]}>
                    {visitedCount}/{m.places.length} gezildi
                  </Text>
                }
              >
                Görülecek yerler
              </SectionTitle>
              <View style={[styles.progressTrack, { backgroundColor: t.surfaceRaised }]}>
                <View style={[styles.progressFill, { width: `${(visitedCount / m.places.length) * 100}%`, backgroundColor: t.success }]} />
              </View>
              {m.places.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => void togglePlace(p.id, !p.isVisited)}
                  style={styles.place}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: p.isVisited }}
                >
                  <Icon name={p.isVisited ? 'checkmark.circle.fill' : 'circle'} size={22} color={p.isVisited ? t.success : t.textTertiary} />
                  <Text
                    style={[
                      typo.body,
                      { color: p.isVisited ? t.textSecondary : t.text, flex: 1, textDecorationLine: p.isVisited ? 'line-through' : 'none' },
                    ]}
                  >
                    {p.name}
                  </Text>
                </Pressable>
              ))}
            </Card>
          ) : null}

          <PackingList memoryId={m.id} isPlan={m.isPlan} />
          <Expenses memoryId={m.id} />

          {m.latitude != null && m.longitude != null ? (
            <View style={styles.mapWrap}>
              <MapView
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
                scrollEnabled={false}
                zoomEnabled={false}
                rotateEnabled={false}
                pitchEnabled={false}
                initialRegion={{ latitude: m.latitude, longitude: m.longitude, latitudeDelta: 0.4, longitudeDelta: 0.4 }}
              >
                <Marker coordinate={{ latitude: m.latitude, longitude: m.longitude }} pinColor={t.accent} />
              </MapView>
            </View>
          ) : null}
        </View>
      </Animated.ScrollView>

      {viewing !== null ? <PhotoViewer photos={m.photos} start={viewing} onClose={() => setViewing(null)} /> : null}

      {/* Floating glass controls */}
      <View style={[styles.topBar, { top: insets.top + 6 }]} pointerEvents="box-none">
        <GlassButton icon="chevron.left" label="Geri" variant="clear" color="#fff" onPress={() => router.back()} />
        <View style={styles.topActions}>
          <GlassButton
            icon={m.isFavorite ? 'heart.fill' : 'heart'}
            label={m.isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
            variant="clear"
            color={m.isFavorite ? t.favorite : '#fff'}
            onPress={() => void like()}
          />
          <GlassButton icon="square.and.arrow.up" label="Paylaş" variant="clear" color="#fff" onPress={() => void shareMemory(m)} />
          <GlassButton icon="ellipsis" label="Diğer işlemler" variant="clear" color="#fff" onPress={more} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 140 },
  dotsWrap: { position: 'absolute', bottom: 40, left: 0, right: 0, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 5, paddingHorizontal: 10, height: 20, alignItems: 'center', borderRadius: 10 },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  sheet: {
    marginTop: -26,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 20,
    paddingTop: 24,
    minHeight: 400,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  planCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, borderWidth: 1 },
  weather: { marginTop: 14, paddingVertical: 12 },
  description: { fontSize: 17, lineHeight: 26, marginTop: 18 },
  progressTrack: { height: 6, borderRadius: 3, overflow: 'hidden', marginBottom: 6 },
  progressFill: { height: '100%', borderRadius: 3 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  mapWrap: { height: 180, borderRadius: radius.lg, overflow: 'hidden', marginTop: 18 },
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  topActions: { flexDirection: 'row', gap: 8 },
});
