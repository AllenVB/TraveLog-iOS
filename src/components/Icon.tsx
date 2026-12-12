import { SymbolView, type SFSymbol, type SymbolWeight } from 'expo-symbols';
import { Platform, Text, type ColorValue } from 'react-native';

/** Text glyphs for platforms without SF Symbols. */
const FALLBACK: Partial<Record<SFSymbol, string>> = {
  'house.fill': '⌂',
  house: '⌂',
  'map.fill': '◎',
  map: '◎',
  'calendar': '▦',
  'person.crop.circle.fill': '◉',
  'person.crop.circle': '◉',
  plus: '+',
  'heart.fill': '♥',
  heart: '♡',
  'chevron.left': '‹',
  'chevron.right': '›',
  'chevron.down': '⌄',
  'square.and.arrow.up': '⇪',
  'square.and.arrow.down': '⤓',
  pencil: '✎',
  trash: '🗑',
  magnifyingglass: '⌕',
  'arrow.up.arrow.down': '⇅',
  'location.fill': '➤',
  camera: '◙',
  'photo.on.rectangle': '▣',
  xmark: '✕',
  checkmark: '✓',
  'checkmark.circle.fill': '✓',
  circle: '○',
  gearshape: '⚙',
  'airplane.departure': '✈',
  'mappin.and.ellipse': '⌖',
  'doc.richtext': '⎙',
  'faceid': '☺',
  'bell.badge': '🔔',
  'hand.tap': '☝',
  'lock.fill': '🔒',
  'sparkles': '✦',
  'ellipsis': '…',
};

type Props = {
  name: SFSymbol;
  size?: number;
  color: ColorValue;
  weight?: SymbolWeight;
};

export function Icon({ name, size = 22, color, weight = 'semibold' }: Props) {
  if (Platform.OS === 'ios') {
    return (
      <SymbolView name={name} size={size} tintColor={color} weight={weight} resizeMode="scaleAspectFit" style={{ width: size, height: size }} />
    );
  }
  return (
    <Text style={{ fontSize: size * 0.9, color, width: size, height: size, textAlign: 'center', lineHeight: size }}>
      {FALLBACK[name] ?? '•'}
    </Text>
  );
}
