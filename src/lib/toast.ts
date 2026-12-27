/** One short message at a time, with an optional way back. */

import { writable } from 'svelte/store';

interface Toast {
  /** Tells two identical messages apart so the second is announced and timed afresh. */
  id: number;
  message: string;
  action: { label: string; run: () => void } | null;
}

let nextId = 0;

export const toast = writable<Toast | null>(null);

export function showToast(message: string, action: Toast['action'] = null): void {
  nextId += 1;
  toast.set({ id: nextId, message, action });
}

export function dismissToast(): void {
  toast.set(null);
}
