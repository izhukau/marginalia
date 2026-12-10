import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { GlossList } from '@/components/ui/gloss-list';
import { Screen } from '@/components/ui/screen';
import { SentenceText } from '@/components/ui/sentence-text';
import { Txt } from '@/components/ui/txt';
import { Motion, Radius, Spacing } from '@/constants/theme';
import { MicButton } from '@/features/capture/mic-button';
import { useDictation } from '@/features/capture/use-dictation';
import { useDraft } from '@/features/capture/use-draft';
import { addCard } from '@/features/deck/deck-store';
import { useTheme } from '@/hooks/use-theme';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { storage } from '@/lib/storage';

const SOURCE_KEY = 'marginalia.lastSource';

export default function AddScreen() {
  const theme = useTheme();
  const [text, setText] = useState('');
  const [source, setSource] = useState(() => storage.get(SOURCE_KEY) ?? '');
  const [savedCount, setSavedCount] = useState(0);
  const draft = useDraft();
  const dictation = useDictation({ onText: setText, onFinish: (heard) => void draft.analyze(heard) });

  const toggleMic = () => {
    tapFeedback();
    if (dictation.listening) dictation.stop();
    else void dictation.start();
  };

  const startOver = () => {
    draft.reset();
    setText('');
  };

  const save = () => {
    if (!draft.analysis) return;
    addCard({
      sentence: draft.analysis.sentence,
      translation: draft.analysis.translation,
      highlights: draft.highlights,
      source,
    });
    storage.set(SOURCE_KEY, source.trim());
    successFeedback();
    setSavedCount((n) => n + 1);
    startOver();
  };

  const error = draft.error ?? dictation.error;

  return (
    <Screen>
      <View style={styles.header}>
        <Txt variant="label">New card</Txt>
        <Txt variant="title">{draft.analysis ? 'Mark what you don’t know' : 'Read it aloud'}</Txt>
      </View>

      {draft.analysis ? (
        <Animated.View entering={FadeInDown.duration(Motion.normal)} style={styles.section}>
          <View style={[styles.page, { backgroundColor: theme.surface, borderColor: theme.hairline }]}>
            <SentenceText
              sentence={draft.analysis.sentence}
              highlights={draft.highlights}
              onPressWord={(word) => {
                tapFeedback();
                void draft.toggleWord(word);
              }}
              pending={draft.pending}
            />
            <Txt variant="lead" color="textSecondary">
              {draft.analysis.translation}
            </Txt>
          </View>
          <Txt variant="caption">Tap a word to highlight it or to clear it. Words you clear won’t be suggested again.</Txt>
          <GlossList sentence={draft.analysis.sentence} highlights={draft.highlights} />
          <Field label="From (book, article)" value={source} onChangeText={setSource} placeholder="Optional" maxLength={120} />
          <View style={styles.actions}>
            <Button label="Discard" kind="quiet" onPress={startOver} style={styles.action} />
            <Button label="Save card" onPress={save} disabled={draft.pending !== null} style={styles.action} />
          </View>
        </Animated.View>
      ) : (
        <View style={styles.section}>
          <MicButton listening={dictation.listening} disabled={draft.status === 'analyzing'} onPress={toggleMic} />
          <Field
            label="Or type a sentence or a single word"
            serif
            multiline
            value={text}
            onChangeText={setText}
            editable={!dictation.listening}
            placeholder="He gave a reluctant shrug."
            maxLength={600}
            style={styles.input}
          />
          <Button
            label={draft.status === 'analyzing' ? 'Translating…' : 'Translate and pick words'}
            busy={draft.status === 'analyzing'}
            disabled={!text.trim() || dictation.listening}
            onPress={() => void draft.analyze(text)}
          />
          {savedCount > 0 ? (
            <Txt variant="caption" color="good" accessibilityLiveRegion="polite">
              {savedCount === 1 ? 'Card saved.' : `${savedCount} cards saved this session.`}
            </Txt>
          ) : null}
        </View>
      )}

      {error ? (
        <Txt color="again" style={styles.error} accessibilityRole="alert">
          {error}
        </Txt>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.one, marginBottom: Spacing.five },
  section: { gap: Spacing.four },
  page: { gap: Spacing.three, padding: Spacing.four, borderRadius: Radius.large, borderWidth: 1 },
  input: { minHeight: 120, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', gap: Spacing.three },
  action: { flex: 1 },
  error: { marginTop: Spacing.three },
});
