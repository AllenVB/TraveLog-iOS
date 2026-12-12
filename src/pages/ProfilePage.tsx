import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SpendingSummary } from '@/components/Expenses';
import { GlassButton } from '@/components/GlassButton';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { TravelSummary } from '@/components/TravelSummary';
import { Button, Card, SectionTitle } from '@/components/ui';
import { showSheet } from '@/lib/sheet';
import { computeStats } from '@/lib/stats';
import { exportJournalPdf } from '@/services/pdf';
import { deletePhotoFile, photoUri, pickFromLibrary, takePhoto } from '@/services/photos';
import { useApp } from '@/state/AppState';
import { radius, TAB_BAR_HEIGHT, type as typo, useTheme } from '@/theme';

export function ProfilePage() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { memories, profile, updateProfile, haptic } = useApp();
  const stats = useMemo(() => computeStats(memories), [memories]);
  const [exporting, setExporting] = useState(false);

  const setAvatar = async (fileName: string | null) => {
    if (!fileName) return;
    const old = profile.avatar;
    await updateProfile({ ...profile, avatar: fileName });
    if (old) deletePhotoFile(old);
    haptic('success');
  };

  const changeAvatar = () =>
    showSheet('Profil fotoğrafı', [
      { label: 'Fotoğraf çek', onPress: () => void takePhoto().then(setAvatar) },
      { label: 'Galeriden seç', onPress: () => void pickFromLibrary(1).then((f) => setAvatar(f[0] ?? null)) },
    ]);

  const exportPdf = async () => {
    setExporting(true);
    try {
      await exportJournalPdf(memories, profile.name);
    } catch (e) {
      Alert.alert('PDF oluşturulamadı', e instanceof Error ? e.message : 'Bilinmeyen hata');
    } finally {
      setExporting(false);
    }
  };

  const maxCount = stats.cityRanking[0]?.count ?? 1;
  const tiles = [
    { label: 'Şehir', value: stats.cityCount, icon: 'mappin.and.ellipse' as const, color: t.sky },
    { label: 'Ülke', value: stats.countryCount, icon: 'map' as const, color: t.success },
    { label: 'Anı', value: stats.memoryCount, icon: 'photo.on.rectangle' as const, color: t.accent },
    { label: 'Favori', value: stats.favoriteCount, icon: 'heart.fill' as const, color: t.favorite },
    { label: 'Plan', value: stats.planCount, icon: 'airplane.departure' as const, color: t.plan },
  ];

  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 40, paddingHorizontal: 16 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[typo.largeTitle, { color: t.text, flex: 1 }]}>Profil</Text>
        <GlassButton icon="gearshape" label="Ayarlar" onPress={() => router.push('/settings')} />
      </View>

      <Card style={styles.profileCard}>
        <PressableScale onPress={changeAvatar} accessibilityRole="button" accessibilityLabel="Profil fotoğrafını değiştir">
          {profile.avatar ? (
            <Image source={{ uri: photoUri(profile.avatar) }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={[styles.avatar, { backgroundColor: t.surfaceRaised, alignItems: 'center', justifyContent: 'center' }]}>
              <Icon name="person.crop.circle.fill" size={44} color={t.textTertiary} />
            </View>
          )}
          <View style={[styles.cameraBadge, { backgroundColor: t.accent, borderColor: t.surface }]}>
            <Icon name="camera" size={13} color="#fff" />
          </View>
        </PressableScale>
        <View style={{ flex: 1 }}>
          <Text style={[typo.title, { color: t.text }]} numberOfLines={1}>
            {profile.name || 'Gezgin'}
          </Text>
          <Text style={[typo.callout, { color: t.textSecondary }]} numberOfLines={1}>
            {profile.homeCity ? `📍 ${profile.homeCity}` : 'Profilini düzenle'}
          </Text>
          {stats.topCity ? (
            <Text style={[typo.caption, { color: t.accent, marginTop: 4 }]}>En sevdiğin şehir: {stats.topCity}</Text>
          ) : null}
        </View>
        <GlassButton icon="pencil" label="Profili düzenle" size={38} onPress={() => router.push('/settings')} />
      </Card>

      <View style={styles.tiles}>
        {tiles.map((tile) => (
          <View key={tile.label} style={[styles.tile, { backgroundColor: t.surface, borderColor: t.border }]}>
            <View style={[styles.tileIcon, { backgroundColor: tile.color }]}>
              <Icon name={tile.icon} size={16} color="#fff" />
            </View>
            <Text style={[styles.tileValue, { color: t.text }]}>{tile.value}</Text>
            <Text style={[typo.caption, { color: t.textSecondary }]}>{tile.label}</Text>
          </View>
        ))}
      </View>

      <TravelSummary memories={memories} />
      <SpendingSummary />

      {stats.cityRanking.length > 0 ? (
        <Card style={{ marginTop: 16 }}>
          <SectionTitle>En çok gidilen şehirler</SectionTitle>
          {stats.cityRanking.slice(0, 6).map((c) => (
            <View key={c.city} style={styles.barRow}>
              <Text style={[typo.callout, { color: t.text, width: 96 }]} numberOfLines={1}>
                {c.city}
              </Text>
              <View style={[styles.barTrack, { backgroundColor: t.surfaceRaised }]}>
                <View style={[styles.barFill, { width: `${(c.count / maxCount) * 100}%`, backgroundColor: t.accent }]} />
              </View>
              <Text style={[typo.caption, { color: t.textSecondary, width: 24, textAlign: 'right' }]}>{c.count}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <Button
        title={exporting ? 'Hazırlanıyor…' : 'Gezi günlüğünü PDF olarak paylaş'}
        icon="doc.richtext"
        kind="secondary"
        disabled={exporting || stats.memoryCount === 0}
        onPress={() => void exportPdf()}
        style={{ marginTop: 16 }}
      />
      {exporting ? <ActivityIndicator style={{ marginTop: 10 }} color={t.accent} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, marginBottom: 14 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: radius.lg },
  avatar: { width: 76, height: 76, borderRadius: 38 },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  tile: {
    width: '31%',
    flexGrow: 1,
    borderRadius: radius.md,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderCurve: 'continuous',
  },
  tileIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  tileValue: { fontSize: 24, fontWeight: '800' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  barTrack: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },
});
