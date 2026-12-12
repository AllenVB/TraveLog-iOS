import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Memory } from '@/db/memories';
import { formatDay } from '@/lib/dates';
import { travelDays, travelDistanceKm, trips, visitedCountries, WORLD_COUNTRIES, yearlyRecap } from '@/lib/travel';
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
  year: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
});
