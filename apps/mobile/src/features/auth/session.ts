// Who is signed in and which server they use.
import { type Credentials, type Level, SessionSchema, type User, UserSchema } from '@marginalia/core';
import { z } from 'zod';

import { ApiError, type ApiTarget, request } from '@/lib/api';
import { readJson, writeJson } from '@/lib/json';
import { secret } from '@/lib/secret';
import { storage } from '@/lib/storage';
import { createStore } from '@/lib/store';

const TOKEN_KEY = 'marginalia.token';
const ACCOUNT_KEY = 'marginalia.account';
const SERVER_KEY = 'marginalia.server';
const DEFAULT_SERVER = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

export interface SessionState {
  status: 'loading' | 'signedOut' | 'signedIn';
  token: string | null;
  user: User | null;
  serverUrl: string;
}

export const sessionStore = createStore<SessionState>({
  status: 'loading',
  token: null,
  user: null,
  serverUrl: storage.get(SERVER_KEY) ?? DEFAULT_SERVER,
});

export function apiTarget(): ApiTarget {
  const { serverUrl, token } = sessionStore.get();
  return { baseUrl: serverUrl, token };
}

export async function restoreSession(): Promise<void> {
  const token = await secret.get(TOKEN_KEY).catch(() => null);
  const user = readJson(ACCOUNT_KEY, UserSchema.nullable(), null);
  sessionStore.set((s) =>
    token && user ? { ...s, status: 'signedIn', token, user } : { ...s, status: 'signedOut', token: null, user: null },
  );
}

export function normalizeServerUrl(input: string): string | null {
  const trimmed = input.trim().replace(/\/+$/, '');
  return z.url({ protocol: /^https?$/ }).safeParse(trimmed).success ? trimmed : null;
}

export async function authenticate(mode: 'login' | 'register', credentials: Credentials, serverUrl: string): Promise<void> {
  const session = await request({ baseUrl: serverUrl, token: null }, `/api/auth/${mode}`, {
    method: 'POST',
    body: credentials,
    schema: SessionSchema,
  });
  await secret.set(TOKEN_KEY, session.token);
  writeJson(ACCOUNT_KEY, session.user);
  storage.set(SERVER_KEY, serverUrl);
  sessionStore.set(() => ({ status: 'signedIn', token: session.token, user: session.user, serverUrl }));
}

async function clearSession(): Promise<void> {
  await secret.remove(TOKEN_KEY).catch(() => undefined);
  storage.remove(ACCOUNT_KEY);
  sessionStore.set((s) => ({ ...s, status: 'signedOut', token: null, user: null }));
}

export async function signOut(): Promise<void> {
  const target = apiTarget();
  // Best effort: the local sign-out must succeed even when offline.
  await request(target, '/api/auth/logout', { method: 'POST', schema: z.unknown() }).catch(() => undefined);
  await clearSession();
}

/** Call from any request failure: an expired or revoked token sends the user back to sign-in. */
export async function handleAuthFailure(error: unknown): Promise<void> {
  if (error instanceof ApiError && error.status === 401) await clearSession();
}

export async function setLevel(level: Level): Promise<void> {
  const user = await request(apiTarget(), '/api/me', { method: 'PUT', body: { level }, schema: UserSchema });
  writeJson(ACCOUNT_KEY, user);
  sessionStore.set((s) => ({ ...s, user }));
}
