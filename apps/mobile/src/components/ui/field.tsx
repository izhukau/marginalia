import { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { Fonts, Radius, Spacing, TextSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Txt } from './txt';

interface FieldProps extends TextInputProps {
  label: string;
  serif?: boolean;
}

export function Field({ label, serif = false, style, onFocus, onBlur, ...rest }: FieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <Txt variant="label">{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.textSecondary}
        selectionColor={theme.accent}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          serif ? styles.serif : styles.sans,
          { color: theme.text, backgroundColor: theme.surface, borderColor: focused ? theme.accent : theme.hairline },
          style,
        ]}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  input: {
    minHeight: 50,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
    borderRadius: Radius.medium,
    borderWidth: 1,
  },
  sans: { ...TextSize.body, fontFamily: Fonts?.sans },
  serif: { ...TextSize.lead, fontFamily: Fonts?.serif },
});
