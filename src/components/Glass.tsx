import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { StyleSheet, View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';

/** True on iOS 26+, where the system Liquid Glass material is available. */
export const HAS_LIQUID_GLASS = isLiquidGlassAvailable();

type Props = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Liquid Glass reacts to touches (iOS 26 interactive glass). */
  interactive?: boolean;
  /** 'clear' is more transparent, best over photos. */
  variant?: 'regular' | 'clear';
  tint?: ColorValue;
};

/**
 * A translucent surface: real Liquid Glass on iOS 26+, a frosted blur everywhere else.
 * Give it a borderRadius through `style`; content is clipped to it.
 */
export function GlassSurface({ children, style, interactive = false, variant = 'regular', tint }: Props) {
  const t = useTheme();

  if (HAS_LIQUID_GLASS) {
    return (
      <GlassView
        glassEffectStyle={variant}
        isInteractive={interactive}
        tintColor={tint}
        style={[styles.clip, style]}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <View style={[styles.clip, { borderColor: t.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.7)' }, styles.fallbackBorder, style]}>
      <BlurView
        intensity={variant === 'clear' ? 30 : 60}
        tint={t.isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
        style={StyleSheet.absoluteFill}
      />
      {tint ? <View style={[StyleSheet.absoluteFill, { backgroundColor: tint, opacity: 0.35 }]} /> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  fallbackBorder: { borderWidth: StyleSheet.hairlineWidth },
});
