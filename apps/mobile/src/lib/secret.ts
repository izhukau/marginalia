// The session token lives in the Keychain. Web build uses secret.web.ts.
import * as SecureStore from 'expo-secure-store';

export const secret = {
  get: (key: string): Promise<string | null> => SecureStore.getItemAsync(key),
  set: (key: string, value: string): Promise<void> => SecureStore.setItemAsync(key, value),
  remove: (key: string): Promise<void> => SecureStore.deleteItemAsync(key),
};
