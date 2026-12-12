import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { addChecklistItems, deleteChecklistItem, listChecklist, setChecklistItemDone, type ChecklistItem } from '@/db/checklist';
import { confirmDelete } from '@/lib/sheet';
import { useApp } from '@/state/AppState';
import { radius, type as typo, useTheme } from '@/theme';
import { GlassButton } from './GlassButton';
import { Icon } from './Icon';
import { Button, Card, SectionTitle } from './ui';

const STARTER_ITEMS = [
  'Kimlik / pasaport',
  'Bilet ve rezervasyonlar',
  'Şarj aleti',
  'İlaçlar',
  'Diş fırçası ve bakım çantası',
  'Yedek kıyafet',
  'Rahat ayakkabı',
  'Kulaklık',
];

/** Packing list of a trip. Stays visible after the trip when it has items. */
export function PackingList({ memoryId, isPlan }: { memoryId: number; isPlan: boolean }) {
  const t = useTheme();
  const { haptic } = useApp();
  const [items, setItems] = useState<ChecklistItem[] | null>(null);
  const [draft, setDraft] = useState('');

  const load = useCallback(async () => setItems(await listChecklist(memoryId)), [memoryId]);
  useEffect(() => {
    let alive = true;
    void listChecklist(memoryId).then((list) => {
      if (alive) setItems(list);
    });
    return () => {
      alive = false;
    };
  }, [memoryId]);

  if (items === null || (!isPlan && items.length === 0)) return null;
  const done = items.filter((i) => i.isDone).length;

  const add = async (names: string[]) => {
    haptic('select');
    await addChecklistItems(memoryId, names);
    await load();
  };
  const addDraft = () => {
    const name = draft;
    setDraft('');
    void add([name]);
  };
  const toggle = async (item: ChecklistItem) => {
    haptic('select');
    await setChecklistItemDone(item.id, !item.isDone);
    await load();
  };
  const remove = (item: ChecklistItem) => {
    haptic('heavy');
    confirmDelete(item.name, () => void deleteChecklistItem(item.id).then(load));
  };

  return (
    <Card style={styles.card}>
      <SectionTitle
        action={
          items.length > 0 ? (
            <Text style={[typo.caption, { color: t.textSecondary }]}>
              {done}/{items.length} hazır
            </Text>
          ) : undefined
        }
      >
        Bavul listesi
      </SectionTitle>

      {items.length === 0 ? (
        <Button title="Örnek listeyle başla" icon="plus" kind="secondary" onPress={() => void add(STARTER_ITEMS)} />
      ) : (
        <>
          {items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => void toggle(item)}
              onLongPress={() => remove(item)}
              style={styles.row}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.isDone }}
              accessibilityHint="Silmek için basılı tut"
            >
              <Icon name={item.isDone ? 'checkmark.circle.fill' : 'circle'} size={22} color={item.isDone ? t.success : t.textTertiary} />
              <Text
                style={[
                  typo.body,
                  { color: item.isDone ? t.textSecondary : t.text, flex: 1, textDecorationLine: item.isDone ? 'line-through' : 'none' },
                ]}
              >
                {item.name}
              </Text>
            </Pressable>
          ))}
          <Text style={[typo.micro, { color: t.textTertiary }]}>Bir maddeyi silmek için basılı tut.</Text>
        </>
      )}

      <View style={styles.addRow}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={addDraft}
          placeholder="Eşya ekle"
          placeholderTextColor={t.textTertiary}
          style={[styles.input, { color: t.text, borderColor: t.border }]}
          returnKeyType="done"
          maxLength={80}
        />
        <GlassButton icon="plus" label="Eşya ekle" onPress={addDraft} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  input: { flex: 1, height: 44, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, fontSize: 16 },
});
