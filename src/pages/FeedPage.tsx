import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from '@/components/Glass';
import { GlassButton } from '@/components/GlassButton';
import { Icon } from '@/components/Icon';
import { MemoryCard } from '@/components/MemoryCard';
import { PressableScale } from '@/components/PressableScale';
import { Button, Chip, EmptyState } from '@/components/ui';
import type { Memory } from '@/db/memories';
import { daysBetween, formatDay, yearOf, today } from '@/lib/dates';
import { confirmDelete, shareMemory, showSheet } from '@/lib/sheet';
import { computeStats, filterAndSort, nextTrip, onThisDay, topTags, type Filter, type SortMode } from '@/lib/stats';
import { useApp } from '@/state/AppState';
import { radius, TAB_BAR_HEIGHT, type as typo, useTheme } from '@/theme';

const SORT_LABELS: Record<SortMode, string> = {
  newest: 'En yeni',
  oldest: 'En eski',
  city: 'Şehir A–Z',
  favorites: 'Favoriler önce',
};

function greeting(): string {
  const h = new Date().getHours();
  if (h < 6) return 'İyi geceler';
  if (h < 12) return 'Günaydın';
  if (h < 18) return 'İyi günler';
  return 'İyi akşamlar';
}

export function FeedPage({ onAdd }: { onAdd: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { memories, profile, toggleFavorite, remove, haptic } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<SortMode>('newest');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [scrollY] = useState(() => new Animated.Value(0));

  const stats = useMemo(() => computeStats(memories), [memories]);
  const tags = useMemo(() => {
    const list = topTags(filterAndSort(memories, '', filter, 'newest')); // only tags of what this view shows
    return query.startsWith('#') && !list.includes(query) ? [query, ...list] : list; // keep the active tag tappable
  }, [memories, filter, query]);
  const memoriesToday = useMemo(() => onThisDay(memories), [memories]);
  const upcoming = useMemo(() => nextTrip(memories), [memories]);
  const data = useMemo(() => filterAndSort(memories, query, filter, sort), [memories, query, filter, sort]);

  const open = useCallback((m: Memory) => router.push({ pathname: '/memory/[id]', params: { id: String(m.id) } }), []);
  const like = useCallback(
    (m: Memory) => {
      haptic(m.isFavorite ? 'tap' : 'success');
      void toggleFavorite(m.id);
    },
    [haptic, toggleFavorite],
  );
  const actions = useCallback(
    (m: Memory) => {
      haptic('heavy');
      showSheet(m.title, [
        { label: 'Düzenle', onPress: () => router.push({ pathname: '/memory/edit', params: { id: String(m.id) } }) },
        { label: m.isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle', onPress: () => like(m) },
        { label: 'Paylaş', onPress: () => void shareMemory(m) },
        {
          label: 'Sil',
          destructive: true,
          onPress: () => confirmDelete('Anı', () => void remove(m.id).then(() => haptic('warning'))),
        },
      ]);
    },
    [haptic, like, remove],
  );

  const chooseSort = () =>
    showSheet(
      'Sırala',
      (Object.keys(SORT_LABELS) as SortMode[]).map((k) => ({
        label: (k === sort ? '✓ ' : '') + SORT_LABELS[k],
        onPress: () => {
          haptic('select');
          setSort(k);
        },
      })),
    );

  const barOpacity = scrollY.interpolate({ inputRange: [40, 90], outputRange: [0, 1], extrapolate: 'clamp' });

  const header = (
    <View style={{ paddingTop: insets.top + 8 }}>
      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={[typo.caption, { color: t.textSecondary }]}>
            {greeting()}
            {profile.name ? `, ${profile.name}` : ''} 👋
          </Text>
          <Text style={[typo.largeTitle, { color: t.text }]}>Anılarım</Text>
        </View>
        <GlassButton
          icon="magnifyingglass"
          label="Ara"
          onPress={() => {
            haptic('select');
            setSearching((s) => !s);
            if (searching) setQuery('');
          }}
        />
        <GlassButton icon="arrow.up.arrow.down" label="Sırala" onPress={chooseSort} />
      </View>

      {searching ? (
        <View style={[styles.search, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Icon name="magnifyingglass" size={16} color={t.textSecondary} />
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder="Şehir, ülke veya başlık ara"
            placeholderTextColor={t.textTertiary}
            style={[styles.searchInput, { color: t.text }]}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
      ) : null}

      <View style={styles.statsRow}>
        {[
          { value: stats.cityCount, label: 'Şehir' },
          { value: stats.countryCount, label: 'Ülke' },
          { value: stats.memoryCount, label: 'Anı' },
          { value: stats.planCount, label: 'Plan' },
        ].map((s) => (
          <View key={s.label} style={[styles.stat, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Text style={[styles.statValue, { color: t.text }]}>{s.value}</Text>
            <Text style={[typo.micro, { color: t.textSecondary }]}>{s.label.toUpperCase()}</Text>
          </View>
        ))}
      </View>

      {upcoming && filter === 'all' && !query ? (
        <PressableScale onPress={() => open(upcoming)} style={styles.onThisDayWrap} accessibilityRole="button">
          <GlassSurface tint={t.plan} style={styles.onThisDay}>
            <Icon name="airplane.departure" size={22} color="#fff" />
            <View style={{ flex: 1 }}>
              <Text style={styles.otdTitle}>
                {upcoming.day === today() ? 'Bugün yola çıkıyorsun!' : `Sıradaki gezi: ${daysBetween(today(), upcoming.day)} gün kaldı`}
              </Text>
              <Text style={styles.otdBody} numberOfLines={1}>
                {upcoming.city || upcoming.title} · {formatDay(upcoming.day)}
              </Text>
            </View>
            <Icon name="chevron.right" size={16} color="#fff" />
          </GlassSurface>
        </PressableScale>
      ) : null}

      {memoriesToday.length > 0 && filter === 'all' && !query ? (
        <PressableScale onPress={() => open(memoriesToday[0])} style={styles.onThisDayWrap}>
          <GlassSurface tint={t.accent} style={styles.onThisDay}>
            <Icon name="sparkles" size={22} color="#fff" />
            <View style={{ flex: 1 }}>
              <Text style={styles.otdTitle}>Bu gün, {yearOf(today()) - yearOf(memoriesToday[0].day)} yıl önce</Text>
              <Text style={styles.otdBody} numberOfLines={1}>
                {memoriesToday[0].city || memoriesToday[0].title}
                {memoriesToday.length > 1 ? ` ve ${memoriesToday.length - 1} anı daha` : ''}
              </Text>
            </View>
            <Icon name="chevron.right" size={16} color="#fff" />
          </GlassSurface>
        </PressableScale>
      ) : null}

      <View style={styles.chips}>
        <Chip label="Anılar" selected={filter === 'all'} onPress={() => (haptic('select'), setFilter('all'))} />
        <Chip label="Favoriler" color={t.favorite} selected={filter === 'favorites'} onPress={() => (haptic('select'), setFilter('favorites'))} />
        <Chip label="Planlar" color={t.plan} selected={filter === 'plans'} onPress={() => (haptic('select'), setFilter('plans'))} />
      </View>

      {tags.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tags}>
          {tags.map((tag) => (
            <Chip
              key={tag}
              label={tag}
              color={t.sky}
              selected={query === tag}
              onPress={() => (haptic('select'), setQuery(query === tag ? '' : tag))}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );

  const empty =
    memories.length === 0 ? (
      <EmptyState
        icon="airplane.departure"
        title="İlk anını ekle"
        message="Gezdiğin yerleri fotoğraflarıyla kaydet; harita ve takvimin kendiliğinden dolsun."
        action={<Button title="Anı ekle" icon="plus" onPress={onAdd} style={{ marginTop: 12, alignSelf: 'stretch' }} />}
      />
    ) : (
      <EmptyState
        icon={filter === 'plans' ? 'airplane.departure' : filter === 'favorites' ? 'heart' : 'magnifyingglass'}
        title={query ? 'Sonuç yok' : filter === 'plans' ? 'Plan yok' : filter === 'favorites' ? 'Favori yok' : 'Anı yok'}
        message={
          query
            ? 'Farklı bir kelime dene.'
            : filter === 'favorites'
              ? 'Bir anıya iki kez dokunarak favorilere ekleyebilirsin.'
              : 'Yeni bir şey eklemek için + düğmesine dokun.'
        }
      />
    );

  return (
    <View style={{ flex: 1 }}>
      <Animated.FlatList
        data={data}
        keyExtractor={(m: Memory) => String(m.id)}
        renderItem={({ item }: { item: Memory }) => (
          <MemoryCard memory={item} onOpen={open} onToggleFavorite={like} onLongPress={actions} />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 40 }}
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        initialNumToRender={4}
        windowSize={7}
      />
      {/* Compact glass status bar that fades in once the big title scrolls away. */}
      <Animated.View pointerEvents="none" style={[styles.topBar, { height: insets.top + 44, opacity: barOpacity }]}>
        <GlassSurface style={StyleSheet.absoluteFill} />
        <Text style={[typo.headline, { color: t.text, marginTop: insets.top + 10, textAlign: 'center' }]}>Anılarım</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 20, marginBottom: 14 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 14,
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: { flex: 1, fontSize: 16 },
  statsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 14 },
  stat: {
    flex: 1,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderCurve: 'continuous',
  },
  statValue: { fontSize: 22, fontWeight: '800' },
  onThisDayWrap: { marginHorizontal: 16, marginBottom: 14 },
  onThisDay: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.md },
  otdTitle: { color: '#fff', fontWeight: '800', fontSize: 15 },
  otdBody: { color: 'rgba(255,255,255,0.9)', fontSize: 13, marginTop: 2 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 16 },
  tags: { gap: 8, paddingHorizontal: 16, paddingBottom: 16 },
  topBar: { position: 'absolute', top: 0, left: 0, right: 0 },
});
