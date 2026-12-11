import { GlassContainer } from 'expo-glass-effect';
import type { SFSymbol } from 'expo-symbols';
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_HEIGHT, useTheme } from '@/theme';
import { GlassSurface } from './Glass';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

export type TabSpec = { key: string; label: string; icon: SFSymbol; iconActive: SFSymbol };

type Props = {
  tabs: TabSpec[];
  active: number;
  /** Live pager position (page index + swipe offset), drives the liquid indicator. */
  progress: Animated.AnimatedAddition;
  onSelect: (index: number) => void;
  onAdd: () => void;
};

const PAD = 6;
const ADD_SIZE = TAB_BAR_HEIGHT;

/**
 * Floating bottom bar within thumb reach: a glass pill of tabs with an indicator that
 * follows the finger while swiping between pages, plus a separate glass "+" button.
 * On iOS 26 both shapes live in one GlassContainer so the glass melts together.
 */
export function GlassTabBar({ tabs, active, progress, onSelect, onAdd }: Props) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [pillWidth, setPillWidth] = useState(0);
  const tabWidth = pillWidth > 0 ? (pillWidth - PAD * 2) / tabs.length : 0;

  const translateX = progress.interpolate({
    inputRange: [0, tabs.length - 1],
    outputRange: [0, tabWidth * (tabs.length - 1)],
    extrapolate: 'clamp',
  });

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <GlassContainer spacing={12} style={styles.row}>
        {/* Tinted so the labels stay readable over photos and the map, not just dark screens. */}
        <GlassSurface
          interactive
          tint={t.isDark ? 'rgba(18,20,26,0.72)' : 'rgba(255,255,255,0.78)'}
          style={styles.pill}
        >
          <View style={styles.pillInner} onLayout={(e: LayoutChangeEvent) => setPillWidth(e.nativeEvent.layout.width)}>
            {tabWidth > 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.indicator,
                  {
                    width: tabWidth,
                    backgroundColor: t.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.07)',
                    transform: [{ translateX }],
                  },
                ]}
              />
            ) : null}
            {tabs.map((tab, i) => {
              const selected = i === active;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => onSelect(i)}
                  style={styles.tab}
                  accessibilityRole="tab"
                  accessibilityLabel={tab.label}
                  accessibilityState={{ selected }}
                >
                  <Icon
                    name={selected ? tab.iconActive : tab.icon}
                    size={24}
                    color={selected ? t.accent : t.textSecondary}
                  />
                  <Text style={[styles.label, { color: selected ? t.accent : t.textSecondary }]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </GlassSurface>

        <PressableScale onPress={onAdd} scaleTo={0.88} accessibilityRole="button" accessibilityLabel="Yeni anı ekle">
          <GlassSurface interactive tint={t.accent} style={styles.add}>
            <Icon name="plus" size={26} color="#fff" weight="bold" />
          </GlassSurface>
        </PressableScale>
      </GlassContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pill: { flex: 1, height: TAB_BAR_HEIGHT, borderRadius: TAB_BAR_HEIGHT / 2 },
  pillInner: { flex: 1, flexDirection: 'row', padding: PAD },
  indicator: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: (TAB_BAR_HEIGHT - PAD * 2) / 2,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 10, fontWeight: '600' },
  add: {
    width: ADD_SIZE,
    height: ADD_SIZE,
    borderRadius: ADD_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
