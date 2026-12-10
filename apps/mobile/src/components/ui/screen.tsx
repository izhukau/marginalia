import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface ScreenProps {
  children: ReactNode;
  /** Set false for screens that own their scrolling (lists). */
  scroll?: boolean;
  /** Leaves room for the tab bar. */
  tabbed?: boolean;
}

export function Screen({ children, scroll = true, tabbed = true }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const padding = {
    paddingTop: insets.top + Spacing.four,
    paddingBottom: insets.bottom + (tabbed ? BottomTabInset : 0) + Spacing.four,
  };
  const column = <View style={styles.column}>{children}</View>;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.content, padding]} keyboardShouldPersistTaps="handled">
          {column}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill, padding]}>{column}</View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: Spacing.four, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
});
