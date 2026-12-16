import { useSyncExternalStore } from 'react';
import type { ReadableStore } from '../services/store';

export function useStore<T>(store: ReadableStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get);
}
