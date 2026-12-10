import { LEVELS, type Level } from '@marginalia/core';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/txt';
import { Radius, Spacing } from '@/constants/theme';
import { sessionStore, setLevel, signOut } from '@/features/auth/session';
import { deckStore } from '@/features/deck/deck-store';
import { deckStats } from '@/features/deck/stats';
import { syncNow, syncStore } from '@/features/deck/sync';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { useStore } from '@/lib/store';

const LEVEL_HINT: Record<Level, string> = {
  A2: 'Highlights most non-basic words',
  B1: 'Highlights intermediate vocabulary and up',
  B2: 'Highlights upper-intermediate words and idioms',
  C1: 'Highlights only rare and literary words',
};

export default function SettingsScreen() {
  const theme = useTheme();
  const user = useStore(sessionStore, (s) => s.user);
  const serverUrl = useStore(sessionStore, (s) => s.serverUrl);
  const cards = useStore(deckStore, (s) => s.cards);
  const pending = useStore(deckStore, (s) => s.pendingCardIds.length);
  const sync = useStore(syncStore, (s) => s);
  const [levelError, setLevelError] = useState<string | null>(null);
  const stats = deckStats(cards, useNow());
  const level = user?.level ?? 'B1';

  const chooseLevel = (next: Level) => {
    setLevelError(null);
    setLevel(next).catch((error: unknown) => setLevelError(errorMessage(error)));
  };

  const syncLine =
    sync.status === 'syncing'
      ? 'Syncing…'
      : sync.status === 'error'
        ? `Not synced: ${sync.error}`
        : pending > 0
          ? `${pending} changes waiting to sync`
          : 'Everything is synced';

  const figures: [string, number][] = [
    ['Cards', stats.total],
    ['New', stats.fresh],
    ['Learning', stats.learning],
    ['Mature', stats.mature],
  ];

  return (
    <Screen>
      <View style={styles.header}>
        <Txt variant="label">{user?.email}</Txt>
        <Txt variant="title">Settings</Txt>
      </View>

      <View style={styles.section}>
        <Txt variant="label">Deck</Txt>
        <View style={[styles.figures, { borderColor: theme.hairline }]}>
          {figures.map(([name, value]) => (
            <View key={name} style={styles.figure}>
              <Txt variant="title">{value}</Txt>
              <Txt variant="caption">{name}</Txt>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Txt variant="label">My English level</Txt>
        <View accessibilityRole="radiogroup" style={styles.levels}>
          {LEVELS.map((option) => {
            const selected = option === level;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => chooseLevel(option)}
                style={({ pressed }) => [
                  styles.level,
                  { borderColor: selected ? theme.accent : theme.hairline, backgroundColor: selected ? theme.accent : theme.surface },
                  pressed && styles.pressed,
                ]}>
                <Txt color={selected ? 'onAccent' : 'text'} style={styles.levelText}>
                  {option}
                </Txt>
              </Pressable>
            );
          })}
        </View>
        <Txt variant="caption" color={levelError ? 'again' : 'textSecondary'}>
          {levelError ?? LEVEL_HINT[level]}
        </Txt>
      </View>

      <View style={styles.section}>
        <Txt variant="label">Sync</Txt>
        <Txt color={sync.status === 'error' ? 'again' : 'text'}>{syncLine}</Txt>
        <Txt variant="caption">{serverUrl}</Txt>
        <Button label="Sync now" kind="quiet" busy={sync.status === 'syncing'} onPress={() => void syncNow()} />
      </View>

      <Button label="Sign out" kind="danger" onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.one, marginBottom: Spacing.five },
  section: { gap: Spacing.two, marginBottom: Spacing.five },
  figures: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: Spacing.three },
  figure: { flex: 1, gap: Spacing.half },
  levels: { flexDirection: 'row', gap: Spacing.two },
  level: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.medium, borderWidth: 1 },
  levelText: { fontWeight: '700' },
  pressed: { opacity: 0.75 },
});
