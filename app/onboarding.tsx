import { LinearGradient } from 'expo-linear-gradient';
import type { SFSymbol } from 'expo-symbols';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from '@/components/Glass';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { requestNotificationPermission } from '@/services/notifications';
import { useApp } from '@/state/AppState';
import { radius } from '@/theme';

type Slide = { icon: SFSymbol; title: string; body: string; colors: [string, string] };

const SLIDES: Slide[] = [
  {
    icon: 'photo.on.rectangle',
    title: 'Her gezi bir hikâye',
    body: 'Fotoğrafların, notların ve o günün hava durumuyla anılarını tek yerde topla.',
    colors: ['#FF7A45', '#F0532F'],
  },
  {
    icon: 'map.fill',
    title: 'Haritanda gör',
    body: 'Gittiğin her şehir haritada bir pin olur. Rotan kendiliğinden çizilir.',
    colors: ['#4C8DFF', '#7B5CFF'],
  },
  {
    icon: 'airplane.departure',
    title: 'Sıradaki gezini planla',
    body: 'Planlarını ekle; ünlü yerleri önerelim, yola çıkmadan önce hatırlatalım.',
    colors: ['#FFB547', '#FF7A45'],
  },
];

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { updatePreferences, updateProfile, profile, haptic } = useApp();
  const pager = useRef<PagerView>(null);
  const [page, setPage] = useState(0);
  const [name, setName] = useState(profile.name);
  const lastPage = SLIDES.length;
  const colors = page < SLIDES.length ? SLIDES[page].colors : (['#1D212C', '#0B0D12'] as [string, string]);

  const next = () => {
    haptic('tap');
    pager.current?.setPage(page + 1);
  };

  const finish = async () => {
    haptic('success');
    // Ask for notifications here, with context, rather than on first launch.
    await requestNotificationPermission().catch(() => false);
    if (name.trim()) await updateProfile({ ...profile, name: name.trim() });
    await updatePreferences({ onboarded: true });
    router.replace('/');
  };

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient colors={colors} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <PagerView
          ref={pager}
          style={{ flex: 1 }}
          initialPage={0}
          onPageSelected={(e) => {
            haptic('select');
            setPage(e.nativeEvent.position);
          }}
        >
          {SLIDES.map((s) => (
            <View key={s.title} style={[styles.slide, { paddingTop: insets.top + 80 }]}>
              <GlassSurface variant="clear" style={styles.iconGlass}>
                <Icon name={s.icon} size={64} color="#fff" />
              </GlassSurface>
              <Text style={styles.title}>{s.title}</Text>
              <Text style={styles.body}>{s.body}</Text>
            </View>
          ))}
          <View key="setup" style={[styles.slide, { paddingTop: insets.top + 80 }]}>
            <GlassSurface variant="clear" style={styles.iconGlass}>
              <Icon name="sparkles" size={64} color="#fff" />
            </GlassSurface>
            <Text style={styles.title}>Hoş geldin!</Text>
            <Text style={styles.body}>Sana nasıl hitap edelim? Verilerin yalnızca bu cihazda kalır, hesap gerekmez.</Text>
            <GlassSurface style={styles.inputGlass}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Adın (isteğe bağlı)"
                placeholderTextColor="rgba(255,255,255,0.6)"
                style={styles.input}
                returnKeyType="done"
              />
            </GlassSurface>
          </View>
        </PagerView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <View style={styles.dots}>
            {[...SLIDES, null].map((_, i) => (
              <View key={i} style={[styles.dot, { width: i === page ? 22 : 8, opacity: i === page ? 1 : 0.5 }]} />
            ))}
          </View>
          <PressableScale
            onPress={() => (page === lastPage ? void finish() : next())}
            accessibilityRole="button"
            accessibilityLabel={page === lastPage ? 'Başla' : 'Devam'}
          >
            <GlassSurface interactive style={styles.cta}>
              <Text style={styles.ctaText}>{page === lastPage ? 'Başlayalım' : 'Devam'}</Text>
              <Icon name="chevron.right" size={16} color="#fff" />
            </GlassSurface>
          </PressableScale>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  slide: { flex: 1, alignItems: 'center', paddingHorizontal: 32, gap: 16 },
  iconGlass: { width: 140, height: 140, borderRadius: 70, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  title: { color: '#fff', fontSize: 34, fontWeight: '800', textAlign: 'center', letterSpacing: -0.6 },
  body: { color: 'rgba(255,255,255,0.9)', fontSize: 17, textAlign: 'center', lineHeight: 24 },
  inputGlass: { alignSelf: 'stretch', borderRadius: radius.md, marginTop: 12 },
  input: { height: 54, paddingHorizontal: 18, fontSize: 17, color: '#fff' },
  footer: { paddingHorizontal: 24, gap: 20 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { height: 8, borderRadius: 4, backgroundColor: '#fff' },
  cta: { height: 58, borderRadius: 29, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  ctaText: { color: '#fff', fontSize: 18, fontWeight: '700' },
});
