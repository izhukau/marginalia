import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { restoreSession, sessionStore } from '@/features/auth/session';
import { closeDeck, openDeck } from '@/features/deck/deck-store';
import { startAutoSync } from '@/features/deck/sync';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const status = useStore(sessionStore, (s) => s.status);
  const userId = useStore(sessionStore, (s) => s.user?.id ?? null);

  useEffect(() => {
    void restoreSession();
  }, []);

  useEffect(() => {
    if (status !== 'loading') void SplashScreen.hideAsync();
  }, [status]);

  useEffect(() => {
    if (status !== 'signedIn' || !userId) return;
    openDeck(userId);
    const stopSync = startAutoSync();
    return () => {
      stopSync();
      closeDeck();
    };
  }, [status, userId]);

  if (status === 'loading') return null;

  const base = dark ? DarkTheme : DefaultTheme;
  const navigation = {
    ...base,
    colors: { ...base.colors, background: theme.background, card: theme.background, text: theme.text, primary: theme.accent, border: theme.hairline },
  };

  return (
    <ThemeProvider value={navigation}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }}>
        <Stack.Protected guard={status === 'signedIn'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="card/[id]" options={{ presentation: 'modal', headerShown: true, title: 'Card' }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
