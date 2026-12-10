// Typed HTTP client. Every response is validated against the shared contract.
import { ErrorSchema } from '@marginalia/core';
import type { z } from 'zod';

const TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiTarget {
  baseUrl: string;
  token: string | null;
}

interface RequestOptions<S extends z.ZodType> {
  method?: 'GET' | 'POST' | 'PUT';
  body?: unknown;
  schema: S;
}

function messageFor(status: number, payload: unknown): string {
  const parsed = ErrorSchema.safeParse(payload);
  if (parsed.success) return parsed.data.error;
  return status >= 500 ? 'The server had a problem. Try again in a moment.' : `Request failed (${status}).`;
}

export async function request<S extends z.ZodType>(
  target: ApiTarget,
  path: string,
  { method = 'GET', body, schema }: RequestOptions<S>,
): Promise<z.output<S>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${target.baseUrl.replace(/\/+$/, '')}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(target.token ? { Authorization: `Bearer ${target.token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection.', 0);
  } finally {
    clearTimeout(timer);
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(messageFor(response.status, payload), response.status);

  const parsed = schema.safeParse(payload);
  if (!parsed.success) throw new ApiError('The server sent an unexpected response.', response.status);
  return parsed.data;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}
