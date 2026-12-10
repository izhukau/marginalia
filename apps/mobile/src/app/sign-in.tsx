import { CredentialsSchema } from '@marginalia/core';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Screen } from '@/components/ui/screen';
import { SentenceText } from '@/components/ui/sentence-text';
import { Txt } from '@/components/ui/txt';
import { Spacing } from '@/constants/theme';
import { authenticate, normalizeServerUrl, sessionStore } from '@/features/auth/session';
import { errorMessage } from '@/lib/api';

const SAMPLE = 'He gave a reluctant shrug and turned away.';
const SAMPLE_HIGHLIGHTS = [
  { start: 10, end: 19, lemma: 'reluctant', partOfSpeech: 'adjective', translation: 'неохотный' },
  { start: 20, end: 25, lemma: 'shrug', partOfSpeech: 'noun', translation: 'пожатие плечами' },
];

export default function SignInScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [server, setServer] = useState(() => sessionStore.get().serverUrl);
  const [showServer, setShowServer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const registering = mode === 'register';

  const submit = async () => {
    const serverUrl = normalizeServerUrl(server);
    if (!serverUrl) {
      setShowServer(true);
      setError('Enter the server address, for example https://marginalia.example.com');
      return;
    }
    const credentials = CredentialsSchema.safeParse({ email: email.trim(), password, inviteCode: inviteCode.trim() || undefined });
    if (!credentials.success) {
      setError('Enter a valid email and a password of at least 8 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await authenticate(mode, credentials.data, serverUrl);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen tabbed={false}>
      <View style={styles.hero}>
        <Txt variant="label">Marginalia</Txt>
        <SentenceText sentence={SAMPLE} highlights={SAMPLE_HIGHLIGHTS} />
        <Txt color="textSecondary">Read a sentence aloud. Keep the words you didn’t know.</Txt>
      </View>

      <View style={styles.form}>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username" autoComplete="email" />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          textContentType={registering ? 'newPassword' : 'password'}
          autoComplete={registering ? 'new-password' : 'current-password'}
          onSubmitEditing={() => void submit()}
        />
        {registering ? (
          <Field label="Invite code (if the server asks for one)" value={inviteCode} onChangeText={setInviteCode} autoCapitalize="none" autoCorrect={false} />
        ) : null}
        {showServer ? (
          <Field label="Server" value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
        ) : null}
        {error ? (
          <Txt color="again" accessibilityRole="alert">
            {error}
          </Txt>
        ) : null}
        <Button label={registering ? 'Create account' : 'Sign in'} busy={busy} onPress={() => void submit()} />
        <Button
          label={registering ? 'I already have an account' : 'Create an account'}
          kind="quiet"
          onPress={() => {
            setMode(registering ? 'login' : 'register');
            setError(null);
          }}
        />
        {showServer ? null : (
          <Pressable accessibilityRole="button" onPress={() => setShowServer(true)} hitSlop={8} style={styles.serverLink}>
            <Txt variant="caption">Change server</Txt>
          </Pressable>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: Spacing.three, marginTop: Spacing.five, marginBottom: Spacing.six },
  form: { gap: Spacing.three },
  serverLink: { alignSelf: 'center', paddingVertical: Spacing.two },
});
