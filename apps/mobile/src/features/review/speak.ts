import * as Speech from 'expo-speech';

export function speakSentence(sentence: string): void {
  Speech.stop()
    .catch(() => undefined)
    .then(() => Speech.speak(sentence, { language: 'en-US', rate: 0.92 }));
}
