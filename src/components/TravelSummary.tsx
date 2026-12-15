import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Memory } from '@/db/memories';
import { formatDay } from '@/lib/dates';
import {
  badges,
  continentProgress,
  travelDays,
  travelDistanceKm,
  trips,
  visitedCountries,
  WORLD_COUNTRIES,
  yearlyRecap,
} from '@/lib/travel';
import { photoUri } from '@/services/photos';
import { radius, type as typo, useTheme } from '@/theme';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Card, SectionTitle } from './ui';

/** Passport, automatic trips and yearly totals, all derived from the saved memories. */
export function TravelSummary({ memories }: { memories: Memory[] }) {
  const t = useTheme();
  const data = useMemo(
    () => ({
      countries: visitedCountries(memories),
      distance: travelDistanceKm(memories),
      days: travelDays(memories),
      trips: trips(memories),
      years: yearlyRecap(memories),
      badges: badges(memories),
      // Newest first, matching the order memories are listed in.
      photos: memories.flatMap((m) => (m.isPlan ? [] : m.photos.map((file) => ({ file, memoryId: m.id, title: m.title })))).slice(0, 9),
    }),
    [memories],
  );
  if (data.days === 0) return null;

  const share = (data.countries.length / WORLD_COUNTRIES) * 100;

  return (
    <>
      <Card style={styles.card}>
        <SectionTitle
          action={
            <Text style={[typo.caption, { color: t.textSecondary }]}>
              {data.countries.length}/{WORLD_COUNTRIES} ülke
            </Text>
          }
        >
          Gezi pasaportu
        </SectionTitle>
        <Text style={[styles.big, { color: t.text }]}>%{share.toFixed(1).replace('.', ',')}</Text>
        <Text style={[typo.caption, { color: t.textSecondary }]}>dünyanın gezilen kısmı</Text>
        <View style={[styles.track, { backgroundColor: t.surfaceRaised }]}>
          <View style={[styles.fill, { width: `${Math.min(100, share)}%`, backgroundColor: t.success }]} />
        </View>
        {data.countries.length > 0 ? (
          <View style={styles.flags}>
            {data.countries.map((c) => (
              <View key={c.key} style={[styles.flag, { borderColor: t.border }]}>
                <Text style={styles.flagEmoji}>{c.flag}</Text>
                <Text style={[typo.caption, { color: t.text }]} numberOfLines={1}>
                  {c.name}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <View style={styles.continents}>
          {continentProgress(data.countries).map((c) => (
            <View key={c.name} style={styles.continent}>
              <Text style={[typo.caption, { color: t.text, width: 108 }]}>{c.name}</Text>
              <View style={[styles.continentTrack, { backgroundColor: t.surfaceRaised }]}>
                <View style={[styles.fill, { width: `${(c.visited / c.total) * 100}%`, backgroundColor: t.sky }]} />
              </View>
              <Text style={[typo.caption, { color: t.textSecondary, width: 44, textAlign: 'right' }]}>
                {c.visited}/{c.total}
              </Text>
            </View>
          ))}
        </View>
        <View style={[styles.totals, { borderColor: t.border }]}>
          <View style={styles.total}>
            <Text style={[typo.title, { color: t.text }]}>{data.days}</Text>
            <Text style={[typo.caption, { color: t.textSecondary }]}>gezi günü</Text>
          </View>
          <View style={styles.total}>
            <Text style={[typo.title, { color: t.text }]}>{data.distance.toLocaleString('tr-TR')} km</Text>
            <Text style={[typo.caption, { color: t.textSecondary }]}>anılar arası (kuş uçuşu)</Text>
          </View>
        </View>
      </Card>

      <Card style={styles.card}>
        <SectionTitle
          action={
            <Text style={[typo.caption, { color: t.textSecondary }]}>
              {data.badges.filter((b) => b.value >= b.target).length}/{data.badges.length}
            </Text>
          }
        >
          Rozetler
        </SectionTitle>
        <View style={styles.badges}>
          {data.badges.map((b) => {
            const earned = b.value >= b.target;
            return (
              <View
                key={b.id}
                accessible
                accessibilityLabel={`${b.title}, ${b.hint}, ${earned ? 'kazanıldı' : `${b.value} / ${b.target}`}`}
                style={[styles.badge, { borderColor: earned ? t.accent : t.border, opacity: earned ? 1 : 0.6 }]}
              >
                <Icon name={earned ? 'checkmark.circle.fill' : 'circle'} size={20} color={earned ? t.accent : t.textTertiary} />
                <Text style={[typo.caption, { color: t.text }]} numberOfLines={1}>
                  {b.title}
                </Text>
                <Text style={[typo.micro, { color: t.textSecondary, textAlign: 'center' }]} numberOfLines={2}>
                  {earned ? b.hint : `${b.value.toLocaleString('tr-TR')} / ${b.target.toLocaleString('tr-TR')}`}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>

      {data.photos.length > 0 ? (
        <Card style={styles.card}>
          <SectionTitle>Son fotoğraflar</SectionTitle>
          <View style={styles.grid}>
            {data.photos.map((p) => (
              <PressableScale
                key={p.file}
                style={styles.gridCell}
                accessibilityRole="imagebutton"
                accessibilityLabel={`${p.title} anısını aç`}
                onPress={() => router.push({ pathname: '/memory/[id]', params: { id: String(p.memoryId) } })}
              >
                <Image source={{ uri: photoUri(p.file) }} style={styles.gridPhoto} contentFit="cover" />
              </PressableScale>
            ))}
          </View>
        </Card>
      ) : null}

      {data.trips.length > 0 ? (
        <Card style={styles.card}>
          <SectionTitle>Geziler</SectionTitle>
          {data.trips.slice(0, 5).map((trip) => (
            <PressableScale
              key={trip.id}
              style={styles.trip}
              accessibilityRole="button"
              accessibilityLabel={`${trip.title} gezisi`}
              onPress={() => router.push({ pathname: '/memory/[id]', params: { id: String(trip.id) } })}
            >
              {trip.cover ? (
                <Image source={{ uri: photoUri(trip.cover) }} style={styles.cover} contentFit="cover" />
              ) : (
                <View style={[styles.cover, styles.noCover, { backgroundColor: t.sky }]}>
                  <Icon name="airplane.departure" size={18} color="#fff" />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={[typo.headline, { color: t.text }]} numberOfLines={1}>
                  {trip.title}
                </Text>
                <Text style={[typo.caption, { color: t.textSecondary }]} numberOfLines={1}>
                  {trip.start === trip.end ? formatDay(trip.start) : `${formatDay(trip.start)} – ${formatDay(trip.end)}`}
                  {` · ${trip.memoryCount} anı`}
                </Text>
              </View>
              <Icon name="chevron.right" size={14} color={t.textSecondary} />
            </PressableScale>
          ))}
        </Card>
      ) : null}

      <Card style={styles.card}>
        <SectionTitle>Yıllara göre</SectionTitle>
        {data.years.map((y) => (
          <View key={y.year} style={styles.year}>
            <Text style={[typo.headline, { color: t.accent, width: 56 }]}>{y.year}</Text>
            <Text style={[typo.callout, { color: t.text, flex: 1 }]}>
              {y.memories} anı · {y.cities} şehir · {y.countries} ülke
            </Text>
          </View>
        ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 16 },
  big: { fontSize: 40, fontWeight: '800', letterSpacing: -1 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 10 },
  fill: { height: '100%', borderRadius: 4 },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  flag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: '100%',
  },
  flagEmoji: { fontSize: 18 },
  totals: { flexDirection: 'row', gap: 16, marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  total: { flex: 1 },
  trip: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  cover: { width: 52, height: 52, borderRadius: radius.sm },
  noCover: { alignItems: 'center', justifyContent: 'center' },
  continents: { marginTop: 14, gap: 8 },
  continent: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  continentTrack: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: { width: '31%', flexGrow: 1, alignItems: 'center', gap: 4, padding: 10, borderRadius: radius.md, borderWidth: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  gridCell: { width: '31.8%', aspectRatio: 1 },
  gridPhoto: { width: '100%', height: '100%', borderRadius: radius.sm },
  year: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
});
