import * as ImagePicker from 'expo-image-picker';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassButton } from '@/components/GlassButton';
import { Icon } from '@/components/Icon';
import { Card } from '@/components/ui';
import { BackupError } from '@/lib/backup';
import { exportBackup, importBackup } from '@/services/backup';
import { requestNotificationPermission } from '@/services/notifications';
import { useApp } from '@/state/AppState';
import { radius, type as typo, useTheme } from '@/theme';

type PermissionRow = { key: string; label: string; status: 'granted' | 'denied' | 'undetermined' | 'limited' };

async function readPermissions(): Promise<PermissionRow[]> {
  // The system photo picker needs no library permission, so photos are not listed here.
  const [notif, loc, cam] = await Promise.all([
    Notifications.getPermissionsAsync(),
    Location.getForegroundPermissionsAsync(),
    ImagePicker.getCameraPermissionsAsync(),
  ]);
  return [
    { key: 'notif', label: 'Bildirimler', status: notif.status },
    { key: 'loc', label: 'Konum (kullanırken)', status: loc.status },
    { key: 'cam', label: 'Kamera', status: cam.status },
  ];
}

const STATUS_TEXT: Record<PermissionRow['status'], string> = {
  granted: 'Açık',
  limited: 'Sınırlı',
  denied: 'Kapalı',
  undetermined: 'Sorulmadı',
};

export default function SettingsScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { profile, preferences, updateProfile, updatePreferences, wipeAll, refresh, memories, haptic } = useApp();
  const [name, setName] = useState(profile.name);
  const [homeCity, setHomeCity] = useState(profile.homeCity);
  const [permissions, setPermissions] = useState<PermissionRow[]>([]);
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);

  const refreshPermissions = useCallback(() => {
    void readPermissions().then(setPermissions);
  }, []);

  // Re-read permissions on focus and when returning from the iOS Settings app.
  useFocusEffect(
    useCallback(() => {
      refreshPermissions();
      const sub = AppState.addEventListener('change', (s) => s === 'active' && refreshPermissions());
      return () => sub.remove();
    }, [refreshPermissions]),
  );

  const saveProfileFields = () => {
    if (name.trim() === profile.name && homeCity.trim() === profile.homeCity) return;
    void updateProfile({ ...profile, name: name.trim(), homeCity: homeCity.trim() });
  };

  const toggleLock = async (value: boolean) => {
    if (value) {
      const [hardware, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
      if (!hardware || !enrolled) {
        Alert.alert('Face ID kullanılamıyor', 'Cihazında Face ID, Touch ID veya bir parola ayarlı olmalı.');
        return;
      }
      const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Uygulama kilidini aç' });
      if (!res.success) return;
    }
    haptic('select');
    await updatePreferences({ lockEnabled: value });
  };

  const toggleReminders = async (value: boolean) => {
    if (value) {
      const granted = await requestNotificationPermission();
      refreshPermissions();
      if (!granted) {
        Alert.alert('Bildirim izni kapalı', 'Hatırlatıcılar için Ayarlar > TraveLog > Bildirimler bölümünden izin ver.', [
          { text: 'Vazgeç', style: 'cancel' },
          { text: 'Ayarları Aç', onPress: () => void Linking.openSettings() },
        ]);
        return;
      }
    }
    haptic('select');
    await updatePreferences({ remindersEnabled: value });
  };

  const runBackup = async (kind: 'export' | 'import') => {
    if (busy) return;
    setBusy(kind);
    try {
      if (kind === 'export') {
        await exportBackup(profile);
        return;
      }
      const result = await importBackup(profile);
      if (!result) return;
      if (result.profile) {
        await updateProfile(result.profile);
        setName(result.profile.name);
        setHomeCity(result.profile.homeCity);
      }
      await refresh();
      haptic('success');
      Alert.alert(
        'Geri yükleme tamam',
        `${result.added} anı eklendi.${result.skipped > 0 ? ` ${result.skipped} anı zaten vardı.` : ''}`,
      );
    } catch (e) {
      console.warn('Backup failed', e);
      Alert.alert(
        kind === 'export' ? 'Yedek alınamadı' : 'Geri yüklenemedi',
        e instanceof BackupError ? e.message : 'Beklenmeyen bir hata oluştu. Cihazda yeterli boş alan olduğundan emin ol.',
      );
    } finally {
      setBusy(null);
    }
  };

  const confirmExport = () =>
    Alert.alert(
      'Yedek al',
      'Yedek dosyası anılarını ve fotoğraflarını şifresiz içerir. Yalnızca güvendiğin bir yere kaydet (ör. Dosyalar veya iCloud Drive).',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Devam', onPress: () => void runBackup('export') },
      ],
    );

  const wipe = () =>
    Alert.alert(
      'Tüm veriler silinsin mi?',
      `${memories.length} anı, tüm fotoğrafları ve profil bilgilerin bu cihazdan kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Hepsini sil',
          style: 'destructive',
          onPress: async () => {
            await wipeAll();
            haptic('warning');
            setName('');
            setHomeCity('');
            router.back();
          },
        },
      ],
    );

  const version = `${Constants.expoConfig?.version ?? '1.0.0'}`;

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <View style={[styles.header, { borderColor: t.border }]}>
        <View style={{ width: 38 }} />
        <Text style={[typo.headline, { color: t.text }]}>Ayarlar</Text>
        <GlassButton icon="xmark" label="Kapat" size={38} onPress={() => router.back()} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <Group title="Profil" t={t}>
          <TextInput
            value={name}
            onChangeText={setName}
            onBlur={saveProfileFields}
            placeholder="Adın"
            placeholderTextColor={t.textTertiary}
            style={[styles.input, { color: t.text, borderColor: t.border }]}
            returnKeyType="done"
          />
          <TextInput
            value={homeCity}
            onChangeText={setHomeCity}
            onBlur={saveProfileFields}
            placeholder="Yaşadığın şehir"
            placeholderTextColor={t.textTertiary}
            style={[styles.input, { color: t.text, borderColor: t.border, borderBottomWidth: 0 }]}
            returnKeyType="done"
          />
        </Group>

        <Group title="Gizlilik ve güvenlik" t={t}>
          <ToggleRow icon="faceid" label="Face ID ile kilitle" hint="Uygulama açılırken kimlik doğrulaması ister" value={preferences.lockEnabled} onChange={(v) => void toggleLock(v)} t={t} />
        </Group>

        <Group title="Bildirimler ve his" t={t}>
          <ToggleRow icon="bell.badge" label="Hatırlatıcılar" hint="Plan günleri ve “bu gün geçmişte” anıları" value={preferences.remindersEnabled} onChange={(v) => void toggleReminders(v)} t={t} />
          <ToggleRow icon="hand.tap" label="Dokunsal geri bildirim" hint="Dokunuşlarda hafif titreşim" value={preferences.hapticsEnabled} onChange={(v) => void updatePreferences({ hapticsEnabled: v })} t={t} last />
        </Group>

        <Group title="İzinler" t={t}>
          {permissions.map((p, i) => (
            <View key={p.key} style={[styles.row, i < permissions.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}>
              <Text style={[typo.body, { color: t.text, flex: 1 }]}>{p.label}</Text>
              <Text style={[typo.callout, { color: p.status === 'granted' || p.status === 'limited' ? t.success : t.textSecondary }]}>
                {STATUS_TEXT[p.status]}
              </Text>
            </View>
          ))}
          <Pressable onPress={() => void Linking.openSettings()} style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}>
            <Text style={[typo.body, { color: t.accent, flex: 1 }]}>iOS Ayarlarında yönet</Text>
            <Icon name="chevron.right" size={14} color={t.accent} />
          </Pressable>
        </Group>

        <Group title="Verilerin" t={t}>
          <Text style={[typo.caption, { color: t.textSecondary, paddingVertical: 12, lineHeight: 18 }]}>
            Anıların, fotoğrafların ve profilin yalnızca bu cihazda saklanır. TraveLog hesap istemez, verilerini
            sunucuya göndermez ve seni takip etmez. Hava durumu ve yer önerileri için yalnızca seçtiğin şehrin
            koordinatları Open-Meteo, OpenStreetMap ve Wikipedia{"'"}ya gönderilir.
          </Text>
          {(
            [
              { kind: 'export', icon: 'square.and.arrow.up', label: 'Yedek al', onPress: confirmExport },
              { kind: 'import', icon: 'square.and.arrow.down', label: 'Yedekten geri yükle', onPress: () => void runBackup('import') },
            ] as const
          ).map((action) => (
            <Pressable
              key={action.kind}
              onPress={action.onPress}
              disabled={busy !== null}
              accessibilityRole="button"
              style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}
            >
              <Icon name={action.icon} size={18} color={t.accent} />
              <Text style={[typo.body, { color: t.accent, flex: 1, marginLeft: 10 }]}>{action.label}</Text>
              {busy === action.kind ? <ActivityIndicator color={t.accent} /> : null}
            </Pressable>
          ))}
          <Pressable onPress={wipe} disabled={busy !== null} style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}>
            <Icon name="trash" size={18} color="#FF453A" />
            <Text style={[typo.body, { color: '#FF453A', flex: 1, marginLeft: 10 }]}>Tüm verileri sil</Text>
          </Pressable>
        </Group>

        <Text style={[typo.caption, { color: t.textTertiary, textAlign: 'center', marginTop: 8, lineHeight: 16 }]}>
          Hava durumu: Open-Meteo.com (CC BY 4.0){'\n'}Yer verileri: © OpenStreetMap katkıcıları (ODbL), Wikipedia (CC BY-SA)
        </Text>
        <Text style={[typo.caption, { color: t.textTertiary, textAlign: 'center', marginTop: 8 }]}>TraveLog {version}</Text>
      </ScrollView>
    </View>
  );
}

function Group({ title, children, t }: { title: string; children: ReactNode; t: ReturnType<typeof useTheme> }) {
  return (
    <View style={{ marginBottom: 22 }}>
      <Text style={[typo.micro, { color: t.textSecondary, marginLeft: 6, marginBottom: 6 }]}>{title.toLocaleUpperCase('tr')}</Text>
      <Card style={{ paddingVertical: 0, borderRadius: radius.md }}>{children}</Card>
    </View>
  );
}

function ToggleRow({
  icon,
  label,
  hint,
  value,
  onChange,
  t,
  last,
}: {
  icon: 'faceid' | 'bell.badge' | 'hand.tap';
  label: string;
  hint: string;
  value: boolean;
  onChange: (v: boolean) => void;
  t: ReturnType<typeof useTheme>;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}>
      <View style={[styles.rowIcon, { backgroundColor: t.accent }]}>
        <Icon name={icon} size={16} color="#fff" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[typo.body, { color: t.text }]}>{label}</Text>
        <Text style={[typo.caption, { color: t.textSecondary }]}>{hint}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: t.accent }} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  input: { height: 50, fontSize: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  rowIcon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
