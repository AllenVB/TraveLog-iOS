import { useColorScheme } from 'react-native';

const shared = {
  accent: '#FF7A45',
  accentDeep: '#F0532F',
  sky: '#4C8DFF',
  favorite: '#FF4D6D',
  plan: '#FFB547',
  success: '#34C759',
} as const;

type Palette = typeof shared & {
  background: string;
  surface: string;
  surfaceRaised: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  overlay: string;
};

const dark: Palette = {
  ...shared,
  background: '#0B0D12',
  surface: '#151821',
  surfaceRaised: '#1D212C',
  text: '#F5F6F8',
  textSecondary: '#9AA0AC',
  textTertiary: '#5F6573',
  border: 'rgba(255,255,255,0.08)',
  overlay: 'rgba(0,0,0,0.45)',
};

const light: Palette = {
  ...shared,
  background: '#F2F3F7',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  text: '#0E1116',
  textSecondary: '#5E6472',
  textTertiary: '#A3A8B3',
  border: 'rgba(15,20,30,0.08)',
  overlay: 'rgba(0,0,0,0.25)',
};

export type Theme = Palette & { isDark: boolean };

export function useTheme(): Theme {
  const isDark = useColorScheme() !== 'light';
  return { ...(isDark ? dark : light), isDark };
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 10, md: 16, lg: 24, xl: 32, pill: 999 } as const;

export const type = {
  largeTitle: { fontSize: 34, fontWeight: '800', letterSpacing: -0.8 },
  title: { fontSize: 24, fontWeight: '700', letterSpacing: -0.4 },
  headline: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 16, fontWeight: '400' },
  callout: { fontSize: 15, fontWeight: '500' },
  caption: { fontSize: 13, fontWeight: '500' },
  micro: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4 },
} as const;

/** Height of the floating glass tab bar, used to pad scrollable content. */
export const TAB_BAR_HEIGHT = 64;
