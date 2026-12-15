import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { addExpense, deleteExpense, listAllExpenses, listExpenses, type Expense } from '@/db/expenses';
import { CATEGORIES, CURRENCIES, formatAmount, parseAmount, totalsByCurrency, type Category, type Currency } from '@/lib/money';
import { confirmDelete } from '@/lib/sheet';
import { useApp } from '@/state/AppState';
import { radius, type as typo, useTheme } from '@/theme';
import { Button, Card, Chip, SectionTitle } from './ui';

const totalsText = (items: Expense[]) =>
  totalsByCurrency(items)
    .map((x) => formatAmount(x.amount, x.currency))
    .join(' + ');

/** Expenses of one memory or trip plan, with a small add form. */
export function Expenses({ memoryId }: { memoryId: number }) {
  const t = useTheme();
  const { haptic } = useApp();
  const [items, setItems] = useState<Expense[] | null>(null);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [currency, setCurrency] = useState<Currency>('TRY');
  const [category, setCategory] = useState<Category>('Yemek');

  useEffect(() => {
    let alive = true;
    void listExpenses(memoryId).then((list) => {
      if (alive) setItems(list);
    });
    return () => {
      alive = false;
    };
  }, [memoryId]);

  if (items === null) return null;
  const reload = async () => setItems(await listExpenses(memoryId));

  const add = async () => {
    const minor = parseAmount(amount);
    if (minor === null) {
      Alert.alert('Tutar geçersiz', 'Örneğin 250 ya da 1.250,50 yaz.');
      return;
    }
    setAmount('');
    setNote('');
    haptic('success');
    await addExpense(memoryId, { amount: minor, currency, category, note });
    await reload();
  };

  const remove = (e: Expense) => {
    haptic('heavy');
    confirmDelete('Harcama', () => void deleteExpense(e.id).then(reload));
  };

  const input = [styles.input, { color: t.text, borderColor: t.border }];

  return (
    <Card style={styles.card}>
      <SectionTitle
        action={items.length > 0 ? <Text style={[typo.headline, { color: t.accent }]}>{totalsText(items)}</Text> : undefined}
      >
        Harcamalar
      </SectionTitle>

      {items.map((e) => (
        <Pressable key={e.id} onLongPress={() => remove(e)} style={styles.row} accessibilityHint="Silmek için basılı tut">
          <View style={{ flex: 1 }}>
            <Text style={[typo.body, { color: t.text }]} numberOfLines={1}>
              {e.note || e.category}
            </Text>
            {e.note ? <Text style={[typo.caption, { color: t.textSecondary }]}>{e.category}</Text> : null}
          </View>
          <Text style={[typo.callout, { color: t.text }]}>{formatAmount(e.amount, e.currency)}</Text>
        </Pressable>
      ))}
      {items.length > 0 ? (
        <Text style={[typo.micro, { color: t.textTertiary }]}>Bir harcamayı silmek için basılı tut.</Text>
      ) : null}

      {open ? (
        <View style={styles.form}>
          <View style={styles.chips}>
            {CATEGORIES.map((c) => (
              <Chip key={c} label={c} selected={c === category} onPress={() => setCategory(c)} />
            ))}
          </View>
          <View style={styles.chips}>
            {(Object.keys(CURRENCIES) as Currency[]).map((c) => (
              <Chip key={c} label={`${CURRENCIES[c]} ${c}`} selected={c === currency} onPress={() => setCurrency(c)} />
            ))}
          </View>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            placeholder="Tutar"
            placeholderTextColor={t.textTertiary}
            keyboardType="decimal-pad"
            style={input}
          />
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Not (isteğe bağlı)"
            placeholderTextColor={t.textTertiary}
            style={input}
            returnKeyType="done"
            maxLength={80}
          />
          <Button title="Kaydet" icon="checkmark" onPress={() => void add()} />
        </View>
      ) : (
        <Button title="Harcama ekle" icon="plus" kind="secondary" onPress={() => setOpen(true)} style={{ marginTop: 10 }} />
      )}
    </Card>
  );
}

/** Overall spending, per currency and per category. Hidden until there is an expense. */
export function SpendingSummary() {
  const t = useTheme();
  const { memories } = useApp();
  const [items, setItems] = useState<Expense[]>([]);

  // Expenses are edited on the detail screen, so reload when this screen is shown again, and when
  // memories change (deleting one from the feed removes its expenses without leaving this screen).
  useFocusEffect(
    useCallback(() => {
      void listAllExpenses().then(setItems);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [memories]),
  );

  if (items.length === 0) return null;
  return (
    <Card style={styles.card}>
      <SectionTitle action={<Text style={[typo.headline, { color: t.accent }]}>{totalsText(items)}</Text>}>
        Toplam harcama
      </SectionTitle>
      {CATEGORIES.map((c) => {
        const inCategory = items.filter((e) => e.category === c);
        return inCategory.length > 0 ? (
          <View key={c} style={styles.row}>
            <Text style={[typo.body, { color: t.text, flex: 1 }]}>{c}</Text>
            <Text style={[typo.callout, { color: t.textSecondary }]}>{totalsText(inCategory)}</Text>
          </View>
        ) : null;
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  form: { gap: 10, marginTop: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { height: 46, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, fontSize: 16 },
});
