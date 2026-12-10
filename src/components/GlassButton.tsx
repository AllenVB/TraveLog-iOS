import type { SFSymbol } from 'expo-symbols';
import { StyleSheet, Text, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { GlassSurface } from './Glass';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

type Props = {
  icon: SFSymbol;
  onPress: () => void;
  label: string; // accessibility label (VoiceOver)
  size?: number;
  color?: ColorValue;
  tint?: ColorValue;
  variant?: 'regular' | 'clear';
  style?: StyleProp<ViewStyle>;
  title?: string;
};

/** Round (or pill, when `title` is set) Liquid Glass button — min 44pt touch target. */
export function GlassButton({ icon, onPress, label, size = 44, color, tint, variant = 'regular', style, title }: Props) {
  const t = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      scaleTo={0.9}
      style={style}
    >
      <GlassSurface
        interactive
        variant={variant}
        tint={tint}
        style={[
          styles.base,
          { height: size, minWidth: size, borderRadius: size / 2, paddingHorizontal: title ? 16 : 0 },
        ]}
      >
        <Icon name={icon} size={size * 0.42} color={color ?? t.text} />
        {title ? <Text style={[styles.title, { color: color ?? t.text }]}>{title}</Text> : null}
      </GlassSurface>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  title: { fontSize: 15, fontWeight: '600' },
});
