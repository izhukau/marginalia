// Browser preview only: there is no Keychain, so the token sits in sessionStorage for the tab's lifetime.
export const secret = {
  get: async (key: string): Promise<string | null> => globalThis.sessionStorage?.getItem(key) ?? null,
  set: async (key: string, value: string): Promise<void> => globalThis.sessionStorage?.setItem(key, value),
  remove: async (key: string): Promise<void> => globalThis.sessionStorage?.removeItem(key),
};
