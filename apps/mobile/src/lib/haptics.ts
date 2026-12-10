import * as Haptics from 'expo-haptics';

// Haptics are decoration: unsupported platforms (web, Mac) must never surface an error.
export const tapFeedback = (): void => {
  Haptics.selectionAsync().catch(() => undefined);
};

export const successFeedback = (): void => {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
};
