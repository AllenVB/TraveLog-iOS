import type { SFSymbol } from 'expo-symbols';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, space, type as typo, useTheme } from '@/theme';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }, style]}>{children}</View>;
}

export function SectionTitle({ children, action }: { children: string; action?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={styles.sectionRow}>
      <Text style={[typo.headline, { color: t.text }]}>{children}</Text>
      {action}
    </View>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  icon?: SFSymbol;
  kind?: 'primary' | 'secondary' | 'destructive';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, icon, kind = 'primary', disabled, style }: ButtonProps) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.accent : kind === 'destructive' ? 'rgba(255,69,58,0.14)' : t.surfaceRaised;
  const fg = kind === 'primary' ? '#fff' : kind === 'destructive' ? '#FF453A' : t.text;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      style={[styles.button, { backgroundColor: bg, opacity: disabled ? 0.45 : 1, borderColor: t.border }, style]}
    >
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
    </PressableScale>
  );
}

export function Chip({ label, selected, onPress, color }: { label: string; selected: boolean; onPress: () => void; color?: string }) {
  const t = useTheme();
  const active = color ?? t.accent;
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { backgroundColor: selected ? active : t.surface, borderColor: selected ? active : t.border },
      ]}
    >
      <Text style={[styles.chipText, { color: selected ? '#fff' : t.text }]}>{label}</Text>
    </PressableScale>
  );
}

export function EmptyState({ icon, title, message, action }: { icon: SFSymbol; title: string; message: string; action?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: t.surface }]}>
        <Icon name={icon} size={34} color={t.accent} />
      </View>
      <Text style={[typo.title, { color: t.text, textAlign: 'center' }]}>{title}</Text>
      <Text style={[typo.body, { color: t.textSecondary, textAlign: 'center' }]}>{message}</Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, padding: space.lg, borderWidth: StyleSheet.hairlineWidth, borderCurve: 'continuous' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm },
  button: {
    height: 52,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: space.xl,
    borderCurve: 'continuous',
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: 18, justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  chipText: { fontSize: 14, fontWeight: '600' },
  empty: { alignItems: 'center', paddingHorizontal: 36, paddingVertical: 48, gap: 10 },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
});
