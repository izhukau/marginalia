// Design tokens. Direction: a well-read paperback — warm paper, ink, highlighter, red margin notes.
import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    background: '#F4EEE1',
    surface: '#FFFCF5',
    surfaceSunken: '#EBE3D2',
    text: '#1F1A14',
    textSecondary: '#6E6456',
    hairline: '#DDD2BD',
    marker: '#FFDF5E',
    markerText: '#1F1A14',
    accent: '#B23A26',
    onAccent: '#FFF8EE',
    again: '#B23A26',
    hard: '#A8691A',
    good: '#3B7355',
    easy: '#2F6690',
  },
  dark: {
    background: '#15120D',
    surface: '#201C15',
    surfaceSunken: '#0F0D09',
    text: '#EFE6D5',
    textSecondary: '#A1978A',
    hairline: '#39322A',
    marker: '#6B5410',
    markerText: '#FFE590',
    accent: '#E57A60',
    onAccent: '#1B120E',
    again: '#E57A60',
    hard: '#DBA34F',
    good: '#7FBF9B',
    easy: '#7DB4DE',
  },
} as const;

export type Theme = { readonly [K in keyof typeof Colors.light]: string };
export type ThemeColor = keyof Theme;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', mono: 'ui-monospace' },
  web: { sans: 'var(--font-sans)', serif: 'var(--font-serif)', mono: 'var(--font-mono)' },
  default: { sans: 'normal', serif: 'serif', mono: 'monospace' },
});

export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 48, seven: 64 } as const;

export const Radius = { small: 6, medium: 12, large: 20, pill: 999 } as const;

export const TextSize = {
  caption: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 16, lineHeight: 23 },
  lead: { fontSize: 19, lineHeight: 28 },
  sentence: { fontSize: 26, lineHeight: 38 },
  title: { fontSize: 34, lineHeight: 40 },
} as const;

export const Motion = { fast: 150, normal: 280 } as const;

export const BottomTabInset = Platform.select({ ios: 60, android: 80 }) ?? 0;
/** Reading measure: keeps lines comfortable on iPad and Mac windows. */
export const MaxContentWidth = 680;
