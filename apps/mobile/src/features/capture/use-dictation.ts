// English dictation through the system speech recognizer.
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useRef, useState } from 'react';

const LANGUAGE = 'en-US';

const ERROR_TEXT: Record<string, string> = {
  'not-allowed': 'Allow microphone and speech recognition for Marginalia in Settings.',
  'service-not-allowed': 'Speech recognition is unavailable on this device.',
  'language-not-supported': 'English dictation is not installed on this device.',
  network: 'Dictation needs a connection right now. You can type the sentence instead.',
  'audio-capture': 'The microphone could not be opened.',
};
// Not failures: the user stopped, or simply said nothing.
const SILENT_ERRORS = new Set(['aborted', 'no-speech', 'speech-timeout']);

interface DictationOptions {
  /** Live text while the user speaks. */
  onText: (text: string) => void;
  /** Called once when listening ends with something recognized. */
  onFinish: (text: string) => void;
}

export function useDictation({ onText, onFinish }: DictationOptions) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const settled = useRef('');
  const latest = useRef('');

  useSpeechRecognitionEvent('start', () => setListening(true));

  useSpeechRecognitionEvent('result', (event) => {
    const heard = event.results[0]?.transcript ?? '';
    const text = `${settled.current} ${heard}`.trim();
    if (event.isFinal) settled.current = text;
    latest.current = text;
    onText(text);
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (!SILENT_ERRORS.has(event.error)) setError(ERROR_TEXT[event.error] ?? 'Dictation stopped unexpectedly.');
  });

  useSpeechRecognitionEvent('end', () => {
    setListening(false);
    const text = latest.current.trim();
    latest.current = '';
    settled.current = '';
    if (text) onFinish(text);
  });

  const start = async () => {
    setError(null);
    settled.current = '';
    latest.current = '';
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setError(ERROR_TEXT['not-allowed'] ?? null);
        return;
      }
      ExpoSpeechRecognitionModule.start({ lang: LANGUAGE, interimResults: true, continuous: true, addsPunctuation: true });
    } catch {
      setError(ERROR_TEXT['service-not-allowed'] ?? null);
    }
  };

  const stop = () => ExpoSpeechRecognitionModule.stop();

  return { listening, error, start, stop };
}
