import DateTimePicker from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from '@/components/Glass';
import { GlassButton } from '@/components/GlassButton';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { Button, Card } from '@/components/ui';
import { getMemory } from '@/db/memories';
import { daysBetween, formatDay, parseDay, toDayString, today, type DayString } from '@/lib/dates';
import { searchCities, locateMe, weatherFor, type CityMatch } from '@/services/geo';
import { famousPlaces } from '@/services/places';
import { deletePhotoFile, explainDenied, photoUri, pickFromLibrary, takePhoto } from '@/services/photos';
import { useApp } from '@/state/AppState';
import { radius, type as typo, useTheme } from '@/theme';

type PlaceDraft = { name: string; isVisited: boolean; selected: boolean };
type Coords = { latitude: number; longitude: number };

const MAX_PHOTOS = 20;

export default function EditMemoryScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editingId = id ? Number(id) : undefined;
  const { save, haptic } = useApp();

  const [loading, setLoading] = useState(editingId !== undefined);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [coords, setCoords] = useState<Coords | null>(null);
  const [day, setDay] = useState<DayString>(today());
  const [isPlan, setIsPlan] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [places, setPlaces] = useState<PlaceDraft[]>([]);
  const [customPlace, setCustomPlace] = useState('');
  const [weather, setWeather] = useState<string | null>(null);
  const [weatherState, setWeatherState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [placesState, setPlacesState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [suggestions, setSuggestions] = useState<CityMatch[]>([]);
  const [cityFocused, setCityFocused] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [showAndroidPicker, setShowAndroidPicker] = useState(false);

  /** Files imported during this session; removed again if the user discards. */
  const imported = useRef<string[]>([]);
  const savedRef = useRef(false);
  const touch = () => setDirty(true);

  // Load an existing memory for editing.
  useEffect(() => {
    if (editingId === undefined) return;
    void getMemory(editingId).then((m) => {
      if (m) {
        setTitle(m.title);
        setDescription(m.description);
        setCity(m.city);
        setCountry(m.country);
        setCountryCode(m.countryCode);
        setCoords(m.latitude != null && m.longitude != null ? { latitude: m.latitude, longitude: m.longitude } : null);
        setDay(m.day);
        setIsPlan(m.isPlan);
        setPhotos(m.photos);
        setWeather(m.weather);
        setPlaces(m.places.map((p) => ({ name: p.name, isVisited: p.isVisited, selected: true })));
      }
      setLoading(false);
    });
  }, [editingId]);

  // Discarding a new draft shouldn't leave orphaned photo files behind.
  useEffect(
    () => () => {
      if (!savedRef.current) imported.current.forEach(deletePhotoFile);
    },
    [],
  );

  // City autocomplete (debounced).
  const wantsSuggestions = cityFocused && city.trim().length >= 2;
  useEffect(() => {
    if (!wantsSuggestions) return;
    let alive = true;
    const timer = setTimeout(() => {
      searchCities(city)
        .then((r) => alive && setSuggestions(r))
        .catch(() => alive && setSuggestions([]));
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [city, wantsSuggestions]);

  const loadWeather = async (c: Coords, d: DayString) => {
    setWeatherState('loading');
    try {
      setWeather(await weatherFor(c.latitude, c.longitude, d));
      setWeatherState('idle');
    } catch {
      setWeatherState('error');
    }
  };

  const loadPlaces = async (c: Coords) => {
    setPlacesState('loading');
    try {
      const names = await famousPlaces(c.latitude, c.longitude);
      setPlaces((current) => {
        const kept = current.filter((p) => p.selected);
        const keptNames = new Set(kept.map((p) => p.name.toLowerCase()));
        return [...kept, ...names.filter((n) => !keptNames.has(n.toLowerCase())).map((n) => ({ name: n, isVisited: false, selected: false }))];
      });
      setPlacesState('idle');
    } catch {
      setPlacesState('error');
    }
  };

  const applyPlace = (name: string, countryName: string, code: string, c: Coords) => {
    setCity(name);
    setCountry(countryName);
    setCountryCode(code);
    setCoords(c);
    setSuggestions([]);
    touch();
    void loadWeather(c, day);
    void loadPlaces(c);
  };

  const pickSuggestion = (s: CityMatch) => {
    haptic('select');
    setCityFocused(false);
    applyPlace(s.name, s.country, s.countryCode, { latitude: s.latitude, longitude: s.longitude });
  };

  const fillFromMyLocation = async () => {
    haptic('tap');
    setLocating(true);
    try {
      const res = await locateMe();
      if (res === 'denied') explainDenied('Konum');
      else if (res === null) Alert.alert('Konum bulunamadı', 'Şehri elle yazabilirsin.');
      else applyPlace(res.city, res.country, res.countryCode, res);
    } catch {
      Alert.alert('Konum alınamadı', 'Konum servislerinin açık olduğundan emin ol.');
    } finally {
      setLocating(false);
    }
  };

  const changeDay = (next: DayString) => {
    setDay(next);
    touch();
    // A future date is, by definition, a plan.
    if (daysBetween(today(), next) > 0) setIsPlan(true);
    if (coords) void loadWeather(coords, next);
  };

  const togglePlan = (value: boolean) => {
    haptic('select');
    setIsPlan(value);
    touch();
    if (!value && daysBetween(today(), day) > 0) changeDay(today());
  };

  const addPhotos = async (source: 'library' | 'camera') => {
    try {
      const added =
        source === 'camera'
          ? await takePhoto().then((f) => (f ? [f] : []))
          : await pickFromLibrary(Math.max(1, MAX_PHOTOS - photos.length));
      if (added.length === 0) return;
      imported.current.push(...added);
      setPhotos((p) => [...p, ...added].slice(0, MAX_PHOTOS));
      touch();
      haptic('success');
    } catch {
      Alert.alert('Fotoğraf eklenemedi', 'Lütfen tekrar dene.');
    }
  };

  const photoActions = (fileName: string, index: number) => {
    haptic('heavy');
    const options: { text: string; style?: 'destructive' | 'cancel'; onPress?: () => void }[] = [];
    if (index > 0)
      options.push({
        text: 'Kapak yap',
        onPress: () => {
          setPhotos((p) => [fileName, ...p.filter((f) => f !== fileName)]);
          touch();
        },
      });
    options.push({
      text: 'Kaldır',
      style: 'destructive',
      onPress: () => {
        setPhotos((p) => p.filter((f) => f !== fileName));
        touch();
      },
    });
    options.push({ text: 'Vazgeç', style: 'cancel' });
    Alert.alert('Fotoğraf', undefined, options);
  };

  const addCustomPlace = () => {
    const name = customPlace.trim();
    if (!name) return;
    setPlaces((p) => [...p, { name, isVisited: false, selected: true }]);
    setCustomPlace('');
    touch();
  };

  const titleMissing = title.trim().length === 0;

  const submit = async () => {
    if (titleMissing) {
      setShowErrors(true);
      haptic('warning');
      return;
    }
    setSaving(true);
    try {
      let finalCoords = coords;
      let finalCountry = country.trim();
      let finalCode = countryCode;
      // A typed (not picked) city still gets a map pin when we can resolve it.
      if (!finalCoords && city.trim()) {
        const [match] = await searchCities(city).catch(() => [] as CityMatch[]);
        if (match) {
          finalCoords = { latitude: match.latitude, longitude: match.longitude };
          if (!finalCountry) {
            finalCountry = match.country;
            finalCode = match.countryCode;
          }
        }
      }
      await save(
        {
          title: title.trim(),
          description: description.trim(),
          city: city.trim(),
          country: finalCountry,
          // The code only describes the name it came with; a hand-edited country drops it.
          countryCode: finalCountry ? finalCode : '',
          latitude: finalCoords?.latitude ?? null,
          longitude: finalCoords?.longitude ?? null,
          weather,
          day,
          isPlan,
          photos,
          places: places.filter((p) => p.selected).map((p) => ({ name: p.name, isVisited: p.isVisited })),
        },
        editingId,
      );
      savedRef.current = true;
      // Imported files that were removed before saving are no longer referenced anywhere.
      imported.current.filter((f) => !photos.includes(f)).forEach(deletePhotoFile);
      haptic('success');
      router.back();
    } catch (e) {
      Alert.alert('Kaydedilemedi', e instanceof Error ? e.message : 'Bilinmeyen hata');
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    if (!dirty) {
      router.back();
      return;
    }
    Alert.alert('Değişiklikler kaydedilmedi', 'Çıkarsan yaptığın değişiklikler kaybolur.', [
      { text: 'Düzenlemeye devam et', style: 'cancel' },
      { text: 'Vazgeç ve çık', style: 'destructive', onPress: () => router.back() },
    ]);
  };

  const selectedPlaces = useMemo(() => places.filter((p) => p.selected).length, [places]);
  const isFuture = daysBetween(today(), day) > 0;

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }

  const input = [styles.input, { backgroundColor: t.surface, color: t.text, borderColor: t.border }];

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      {/* Block swipe-to-dismiss while there are unsaved changes; the close button asks first. */}
      <Stack.Screen options={{ gestureEnabled: !dirty }} />

      <View style={[styles.header, { borderColor: t.border }]}>
        <GlassButton icon="xmark" label="Kapat" size={38} onPress={close} />
        <Text style={[typo.headline, { color: t.text }]}>{editingId ? 'Anıyı düzenle' : isPlan ? 'Yeni plan' : 'Yeni anı'}</Text>
        <View style={{ width: 38 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          {/* Photos */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
            <PressableScale onPress={() => void addPhotos('library')} style={[styles.addPhoto, { backgroundColor: t.surface, borderColor: t.border }]}>
              <Icon name="photo.on.rectangle" size={24} color={t.accent} />
              <Text style={[typo.caption, { color: t.text }]}>Galeri</Text>
            </PressableScale>
            <PressableScale onPress={() => void addPhotos('camera')} style={[styles.addPhoto, { backgroundColor: t.surface, borderColor: t.border }]}>
              <Icon name="camera" size={24} color={t.accent} />
              <Text style={[typo.caption, { color: t.text }]}>Kamera</Text>
            </PressableScale>
            {photos.map((p, i) => (
              <Pressable key={p} onPress={() => photoActions(p, i)} accessibilityLabel={`Fotoğraf ${i + 1}`}>
                <Image source={{ uri: photoUri(p) }} style={styles.photo} contentFit="cover" />
                {i === 0 ? (
                  <GlassSurface variant="clear" style={styles.coverBadge}>
                    <Text style={styles.coverText}>Kapak</Text>
                  </GlassSurface>
                ) : null}
              </Pressable>
            ))}
          </ScrollView>

          {/* Title */}
          <Text style={[styles.label, { color: t.textSecondary }]}>Başlık</Text>
          <TextInput
            value={title}
            onChangeText={(v) => (setTitle(v), touch())}
            placeholder="Örn. Kapadokya'da gün doğumu"
            placeholderTextColor={t.textTertiary}
            style={[input, showErrors && titleMissing && { borderColor: '#FF453A' }]}
            returnKeyType="next"
            maxLength={120}
          />
          {showErrors && titleMissing ? <Text style={styles.error}>Bir başlık yaz.</Text> : null}

          {/* Place */}
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: t.textSecondary }]}>Şehir</Text>
            <Pressable onPress={() => void fillFromMyLocation()} hitSlop={8} style={styles.locate} accessibilityRole="button">
              {locating ? <ActivityIndicator size="small" color={t.accent} /> : <Icon name="location.fill" size={14} color={t.accent} />}
              <Text style={[typo.caption, { color: t.accent }]}>Konumumu kullan</Text>
            </Pressable>
          </View>
          <TextInput
            value={city}
            onChangeText={(v) => {
              setCity(v);
              setCoords(null); // a new name needs a new lookup
              touch();
            }}
            onFocus={() => setCityFocused(true)}
            onBlur={() => setTimeout(() => setCityFocused(false), 150)}
            placeholder="Şehir ara"
            placeholderTextColor={t.textTertiary}
            style={input}
            autoCorrect={false}
          />
          {wantsSuggestions && suggestions.length > 0 ? (
            <Card style={styles.suggestions}>
              {suggestions.map((s, i) => (
                <Pressable
                  key={`${s.name}-${s.latitude}-${i}`}
                  onPress={() => pickSuggestion(s)}
                  style={[styles.suggestion, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}
                >
                  <Icon name="mappin.and.ellipse" size={16} color={t.textSecondary} />
                  <Text style={[typo.body, { color: t.text, flex: 1 }]} numberOfLines={1}>
                    {s.name}
                    <Text style={{ color: t.textSecondary }}>{[s.admin, s.country].filter(Boolean).join(', ') ? `  ${[s.admin, s.country].filter(Boolean).join(', ')}` : ''}</Text>
                  </Text>
                </Pressable>
              ))}
            </Card>
          ) : null}

          <Text style={[styles.label, { color: t.textSecondary }]}>Ülke</Text>
          <TextInput
            value={country}
            onChangeText={(v) => (setCountry(v), setCountryCode(''), touch())}
            placeholder="Ülke"
            placeholderTextColor={t.textTertiary}
            style={input}
          />

          {/* Date & plan */}
          <Card style={styles.dateCard}>
            <View style={styles.dateRow}>
              <Icon name="calendar" size={20} color={t.accent} />
              <Text style={[typo.body, { color: t.text, flex: 1 }]}>Tarih</Text>
              {Platform.OS === 'ios' ? (
                <DateTimePicker
                  value={parseDay(day)}
                  mode="date"
                  display="compact"
                  locale="tr-TR"
                  accentColor={t.accent}
                  themeVariant={t.isDark ? 'dark' : 'light'}
                  onValueChange={(_, d) => changeDay(toDayString(d))}
                />
              ) : (
                <Pressable onPress={() => setShowAndroidPicker(true)}>
                  <Text style={[typo.callout, { color: t.accent }]}>{formatDay(day)}</Text>
                </Pressable>
              )}
            </View>
            {showAndroidPicker ? (
              <DateTimePicker
                value={parseDay(day)}
                mode="date"
                onValueChange={(_, d) => {
                  setShowAndroidPicker(false);
                  changeDay(toDayString(d));
                }}
                onDismiss={() => setShowAndroidPicker(false)}
              />
            ) : null}
            <View style={[styles.dateRow, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.border, paddingTop: 12, marginTop: 12 }]}>
              <Icon name="airplane.departure" size={20} color={t.plan} />
              <View style={{ flex: 1 }}>
                <Text style={[typo.body, { color: t.text }]}>Gelecek gezi planı</Text>
                <Text style={[typo.caption, { color: t.textSecondary }]}>
                  {isPlan ? 'Bir gün önce ve gezi günü hatırlatılır' : 'Henüz gitmediğin bir yer mi?'}
                </Text>
              </View>
              <Switch value={isPlan} onValueChange={togglePlan} trackColor={{ true: t.plan }} disabled={isFuture} />
            </View>
          </Card>

          {/* Weather */}
          {weatherState !== 'idle' || weather ? (
            <Card style={styles.weatherCard}>
              {weatherState === 'loading' ? (
                <ActivityIndicator color={t.accent} />
              ) : weatherState === 'error' ? (
                <Text style={[typo.callout, { color: t.textSecondary }]}>Hava durumu alınamadı.</Text>
              ) : (
                <Text style={[typo.callout, { color: t.text }]}>{weather}</Text>
              )}
            </Card>
          ) : null}

          {/* Story */}
          <Text style={[styles.label, { color: t.textSecondary }]}>Hikâyen</Text>
          <TextInput
            value={description}
            onChangeText={(v) => (setDescription(v), touch())}
            placeholder="Neler yaşadın, neler hissettin? #yemek gibi etiket ekleyebilirsin."
            placeholderTextColor={t.textTertiary}
            style={[input, styles.multiline]}
            multiline
            textAlignVertical="top"
            maxLength={5000}
          />

          {/* Places */}
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: t.textSecondary }]}>Görülecek yerler</Text>
            {selectedPlaces > 0 ? <Text style={[typo.caption, { color: t.accent }]}>{selectedPlaces} seçildi</Text> : null}
          </View>
          {placesState === 'loading' ? (
            <View style={styles.placesLoading}>
              <ActivityIndicator color={t.accent} />
              <Text style={[typo.caption, { color: t.textSecondary }]}>Ünlü yerler aranıyor…</Text>
            </View>
          ) : placesState === 'error' ? (
            <Text style={[typo.caption, { color: t.textSecondary, marginBottom: 8 }]}>Yer önerileri yüklenemedi.</Text>
          ) : places.length === 0 ? (
            <Text style={[typo.caption, { color: t.textSecondary, marginBottom: 8 }]}>Şehir seçince ünlü yerleri önereceğiz.</Text>
          ) : null}
          <View style={styles.placeChips}>
            {places.map((p, i) => (
              <PressableScale
                key={`${p.name}-${i}`}
                scaleTo={0.94}
                onPress={() => {
                  haptic('select');
                  setPlaces((list) => list.map((x, j) => (j === i ? { ...x, selected: !x.selected } : x)));
                  touch();
                }}
                style={[
                  styles.placeChip,
                  { backgroundColor: p.selected ? t.accent : t.surface, borderColor: p.selected ? t.accent : t.border },
                ]}
              >
                {p.selected ? <Icon name="checkmark" size={12} color="#fff" /> : null}
                <Text style={[typo.caption, { color: p.selected ? '#fff' : t.text }]} numberOfLines={1}>
                  {p.name}
                </Text>
              </PressableScale>
            ))}
          </View>
          <View style={styles.customRow}>
            <TextInput
              value={customPlace}
              onChangeText={setCustomPlace}
              onSubmitEditing={addCustomPlace}
              placeholder="Kendi yerini ekle"
              placeholderTextColor={t.textTertiary}
              style={[input, { flex: 1, marginBottom: 0 }]}
              returnKeyType="done"
            />
            <GlassButton icon="plus" label="Yer ekle" onPress={addCustomPlace} />
          </View>
        </ScrollView>

        {/*
          Save bar within thumb reach. It sits below the ScrollView in normal layout (not as an
          overlay), so it never covers a field; inside the KeyboardAvoidingView it rides above the keyboard.
        */}
        <View
          style={[
            styles.saveBar,
            { paddingBottom: Math.max(insets.bottom, 12), backgroundColor: t.background, borderColor: t.border },
          ]}
        >
          <Button
            title={saving ? 'Kaydediliyor…' : editingId ? 'Değişiklikleri kaydet' : isPlan ? 'Planı kaydet' : 'Anıyı kaydet'}
            icon="checkmark"
            onPress={() => void submit()}
            disabled={saving}
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  photoRow: { gap: 10, paddingBottom: 8 },
  addPhoto: {
    width: 92,
    height: 112,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  photo: { width: 92, height: 112, borderRadius: radius.md },
  coverBadge: { position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 8, height: 20, borderRadius: 10, justifyContent: 'center' },
  coverText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', marginTop: 16, marginBottom: 6, marginLeft: 4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  locate: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
  input: {
    height: 50,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    fontSize: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  multiline: { height: 140, paddingTop: 14 },
  error: { color: '#FF453A', fontSize: 13, marginTop: 6, marginLeft: 4 },
  suggestions: { marginTop: 6, paddingVertical: 4 },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 },
  dateCard: { marginTop: 18 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  weatherCard: { marginTop: 12, paddingVertical: 12, alignItems: 'flex-start' },
  placesLoading: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  placeChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  placeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: '100%',
  },
  customRow: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 12 },
  saveBar: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
});
