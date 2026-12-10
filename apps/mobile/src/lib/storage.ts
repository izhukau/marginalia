// On-device key-value storage (SQLite backed). Web build uses storage.web.ts.
import Storage from 'expo-sqlite/kv-store';

export const storage = {
  get: (key: string): string | null => Storage.getItemSync(key),
  set: (key: string, value: string): void => Storage.setItemSync(key, value),
  remove: (key: string): void => {
    Storage.removeItemSync(key);
  },
};
