import { StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, TextSize, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Variant = 'caption' | 'label' | 'body' | 'lead' | 'title';

export interface TxtProps extends TextProps {
  variant?: Variant;
  color?: ThemeColor;
}

export function Txt({ variant = 'body', color, style, ...rest }: TxtProps) {
  const theme = useTheme();
  const fallback: ThemeColor = variant === 'caption' || variant === 'label' ? 'textSecondary' : 'text';
  return <Text style={[styles[variant], { color: theme[color ?? fallback] }, style]} {...rest} />;
}

const styles = StyleSheet.create({
  caption: { ...TextSize.caption, fontFamily: Fonts?.sans },
  label: { fontSize: 12, lineHeight: 16, letterSpacing: 1.4, textTransform: 'uppercase', fontWeight: '600', fontFamily: Fonts?.sans },
  body: { ...TextSize.body, fontFamily: Fonts?.sans },
  lead: { ...TextSize.lead, fontFamily: Fonts?.serif },
  title: { ...TextSize.title, fontFamily: Fonts?.serif, fontWeight: '700', letterSpacing: -0.4 },
});
