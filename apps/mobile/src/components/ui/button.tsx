import { ActivityIndicator, Pressable, type PressableProps, StyleSheet, type ViewStyle } from 'react-native';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Txt } from './txt';

interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  kind?: 'primary' | 'quiet' | 'danger';
  busy?: boolean;
  style?: ViewStyle;
}

export function Button({ label, kind = 'primary', busy = false, disabled, style, ...rest }: ButtonProps) {
  const theme = useTheme();
  const inactive = disabled || busy;
  const textColor: ThemeColor = kind === 'primary' ? 'onAccent' : kind === 'danger' ? 'again' : 'text';
  const surface: ViewStyle =
    kind === 'primary'
      ? { backgroundColor: theme.accent, borderColor: theme.accent }
      : { backgroundColor: 'transparent', borderColor: theme.hairline };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      style={({ pressed }) => [styles.base, surface, pressed && styles.pressed, inactive && styles.inactive, style]}
      {...rest}>
      {busy ? <ActivityIndicator color={theme[textColor]} /> : null}
      <Txt color={textColor} style={styles.label}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.medium,
    borderWidth: 1,
  },
  label: { fontWeight: '600' },
  pressed: { opacity: 0.75, transform: [{ scale: 0.985 }] },
  inactive: { opacity: 0.45 },
});
