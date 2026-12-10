import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassButton } from '@/components/GlassButton';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { Card } from '@/components/ui';
import type { Memory } from '@/db/memories';
import { formatDay, monthGrid, monthName, today, WEEKDAYS_SHORT, type DayString } from '@/lib/dates';
import { useApp } from '@/state/AppState';
import { radius, TAB_BAR_HEIGHT, type as typo, useTheme } from '@/theme';

export function CalendarPage() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { memories, haptic } = useApp();
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selected, setSelected] = useState<DayString>(today());

  const byDay = useMemo(() => {
    const map = new Map<DayString, Memory[]>();
    for (const m of memories) map.set(m.day, [...(map.get(m.day) ?? []), m]);
    return map;
  }, [memories]);

  const cells = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor]);
  const todayStr = today();
  const dayItems = byDay.get(selected) ?? [];

  const shiftMonth = (delta: number) => {
    haptic('select');
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const goToday = () => {
    haptic('select');
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
    setSelected(todayStr);
  };

  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 40 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[typo.largeTitle, { color: t.text, flex: 1 }]}>Takvim</Text>
        <GlassButton icon="calendar" title="Bugün" label="Bugüne git" onPress={goToday} />
      </View>

      <Card style={styles.calendar}>
        <View style={styles.monthRow}>
          <GlassButton icon="chevron.left" label="Önceki ay" size={38} onPress={() => shiftMonth(-1)} />
          <Text style={[typo.title, { color: t.text }]}>
            {monthName(cursor.month)} {cursor.year}
          </Text>
          <GlassButton icon="chevron.right" label="Sonraki ay" size={38} onPress={() => shiftMonth(1)} />
        </View>

        <View style={styles.weekRow}>
          {WEEKDAYS_SHORT.map((w) => (
            <Text key={w} style={[styles.weekday, { color: t.textSecondary }]}>
              {w}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((day, i) => {
            if (!day) return <View key={`e${i}`} style={styles.cell} />;
            const items = byDay.get(day) ?? [];
            const hasMemory = items.some((m) => !m.isPlan);
            const hasPlan = items.some((m) => m.isPlan);
            const isSelected = day === selected;
            const isToday = day === todayStr;
            return (
              <Pressable
                key={day}
                style={styles.cell}
                onPress={() => {
                  haptic('select');
                  setSelected(day);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${formatDay(day)}${items.length ? `, ${items.length} kayıt` : ''}`}
                accessibilityState={{ selected: isSelected }}
              >
                <View
                  style={[
                    styles.dayCircle,
                    isSelected && { backgroundColor: t.accent },
                    !isSelected && isToday && { borderWidth: 1.5, borderColor: t.accent },
                  ]}
                >
                  <Text style={[styles.dayText, { color: isSelected ? '#fff' : t.text }]}>{Number(day.slice(8))}</Text>
                </View>
                <View style={styles.dots}>
                  {hasMemory ? <View style={[styles.dot, { backgroundColor: t.success }]} /> : null}
                  {hasPlan ? <View style={[styles.dot, { backgroundColor: t.plan }]} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <View style={styles.dayHeader}>
        <Text style={[typo.headline, { color: t.text }]}>{formatDay(selected)}</Text>
        <Text style={[typo.caption, { color: t.textSecondary }]}>{dayItems.length ? `${dayItems.length} kayıt` : 'Kayıt yok'}</Text>
      </View>

      {dayItems.map((m) => (
        <PressableScale
          key={m.id}
          onPress={() => router.push({ pathname: '/memory/[id]', params: { id: String(m.id) } })}
          style={[styles.row, { backgroundColor: t.surface, borderColor: t.border }]}
        >
          <View style={[styles.rowIcon, { backgroundColor: m.isPlan ? t.plan : t.success }]}>
            <Icon name={m.isPlan ? 'airplane.departure' : 'mappin.and.ellipse'} size={18} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[typo.headline, { color: t.text }]} numberOfLines={1}>
              {m.title}
            </Text>
            <Text style={[typo.caption, { color: t.textSecondary }]} numberOfLines={1}>
              {[m.city, m.country].filter(Boolean).join(', ') || (m.isPlan ? 'Gezi planı' : 'Anı')}
            </Text>
          </View>
          <Icon name="chevron.right" size={14} color={t.textTertiary} />
        </PressableScale>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 14 },
  calendar: { marginHorizontal: 16, padding: 14, borderRadius: radius.lg },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  weekRow: { flexDirection: 'row', marginBottom: 6 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 50, alignItems: 'center', justifyContent: 'center' },
  dayCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 16, fontWeight: '600' },
  dots: { flexDirection: 'row', gap: 3, height: 6, marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 20, marginTop: 22, marginBottom: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
