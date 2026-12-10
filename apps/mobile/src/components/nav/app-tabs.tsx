import { dueCards } from '@marginalia/core';
import { NativeTabs } from 'expo-router/native-tabs';

import { deckStore } from '@/features/deck/deck-store';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';

import { TABS } from './tabs';

export default function AppTabs() {
  const theme = useTheme();
  const cards = useStore(deckStore, (s) => s.cards);
  const due = dueCards(cards, useNow()).length;

  return (
    <NativeTabs backgroundColor={theme.background} tintColor={theme.accent} labelStyle={{ selected: { color: theme.accent } }}>
      {TABS.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={tab.symbol} />
          {tab.name === 'index' && due > 0 ? <NativeTabs.Trigger.Badge>{String(due)}</NativeTabs.Trigger.Badge> : null}
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
