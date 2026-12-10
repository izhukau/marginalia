// A shared clock so "due" labels stay current without reading the time during render.
import { createStore, useStore } from '@/lib/store';

const TICK_MS = 30_000;
const clock = createStore(Date.now());
setInterval(() => clock.set(() => Date.now()), TICK_MS);

/** Current time, refreshed every 30 seconds. */
export function useNow(): number {
  return useStore(clock, (now) => now);
}
