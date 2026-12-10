import { ActionSheetIOS, Alert, Platform, Share } from 'react-native';
import type { Memory } from '@/db/memories';
import { photoUri } from '@/services/photos';
import { formatDay } from './dates';

export type SheetOption = { label: string; destructive?: boolean; onPress: () => void };

/** Native action sheet on iOS, an alert-style list elsewhere. */
export function showSheet(title: string | undefined, options: SheetOption[]) {
  if (Platform.OS === 'ios') {
    const destructiveButtonIndex = options.findIndex((o) => o.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...options.map((o) => o.label), 'Vazgeç'],
        cancelButtonIndex: options.length,
        destructiveButtonIndex: destructiveButtonIndex >= 0 ? destructiveButtonIndex : undefined,
      },
      (i) => options[i]?.onPress(),
    );
    return;
  }
  Alert.alert(title ?? '', undefined, [
    ...options.map((o) => ({ text: o.label, style: o.destructive ? ('destructive' as const) : ('default' as const), onPress: o.onPress })),
    { text: 'Vazgeç', style: 'cancel' as const },
  ]);
}

export function confirmDelete(what: string, onConfirm: () => void) {
  Alert.alert(`${what} silinsin mi?`, 'Bu işlem geri alınamaz.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Sil', style: 'destructive', onPress: onConfirm },
  ]);
}

export async function shareMemory(m: Memory) {
  const place = [m.city, m.country].filter(Boolean).join(', ');
  const message = [`${m.title} — ${place}`, formatDay(m.day), m.description].filter(Boolean).join('\n');
  await Share.share(
    Platform.OS === 'ios' && m.photos[0] ? { message, url: photoUri(m.photos[0]) } : { message },
  );
}
