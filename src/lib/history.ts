/**
 * Finished results, kept in this browser when the user asks for it. History is
 * off until switched on: a privacy tool should not start archiving text on its own.
 */

import { get, writable } from 'svelte/store';
import { isLanguageChoice } from './languages';
import { isModeId, type ModeId } from './modes';
import { isRecord, readItem, readJson, writeItem } from './storage';
import { toChange, type ProofreadChange } from './writing';

const ENTRIES_KEY = 'history';
const ENABLED_KEY = 'keepHistory';

// Both texts can reach 10,000 characters, and localStorage holds about five
// million, so fifty entries leave room for drafts and settings.
export const MAX_HISTORY_ENTRIES = 50;

export interface HistoryEntry {
  id: string;
  /** Milliseconds since the epoch. */
  savedAt: number;
  mode: ModeId;
  sourceLang: string;
  targetLang: string;
  /** The writing option or formality used. */
  option: string;
  source: string;
  result: string;
  changes: ProofreadChange[] | null;
}

function toEntry(value: unknown): HistoryEntry | null {
  if (!isRecord(value)) return null;
  const { id, savedAt, mode, sourceLang, targetLang, option, source, result, changes } = value;
  if (typeof id !== 'string' || typeof savedAt !== 'number') return null;
  if (typeof mode !== 'string' || !isModeId(mode)) return null;
  if (!isLanguageChoice(sourceLang) || !isLanguageChoice(targetLang)) return null;
  if (typeof source !== 'string' || typeof result !== 'string') return null;
  return {
    id,
    savedAt,
    mode,
    sourceLang,
    targetLang,
    option: typeof option === 'string' ? option : '',
    source,
    result,
    changes: Array.isArray(changes) ? changes.flatMap((change) => toChange(change) ?? []) : null
  };
}

function load(): HistoryEntry[] {
  const stored = readJson(ENTRIES_KEY);
  return Array.isArray(stored) ? stored.flatMap((value) => toEntry(value) ?? []) : [];
}

export const history = writable<HistoryEntry[]>(load());
export const isHistoryKept = writable<boolean>(readItem(ENABLED_KEY) === 'true');

/** Saves the newest entries that fit; when the browser's quota is full, the oldest go first. */
function store(entries: HistoryEntry[]): void {
  let kept = entries.slice(0, MAX_HISTORY_ENTRIES);
  while (kept.length > 0 && !writeItem(ENTRIES_KEY, JSON.stringify(kept))) {
    kept = kept.slice(0, -1);
  }
  if (kept.length === 0) writeItem(ENTRIES_KEY, null);
  history.set(kept);
}

// Another tab writes to the same storage; follow it, and build every change on
// what is saved now so one tab never writes over the other's results.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', () => {
    history.set(load());
    isHistoryKept.set(readItem(ENABLED_KEY) === 'true');
  });
}

export function setHistoryKept(kept: boolean): void {
  writeItem(ENABLED_KEY, kept ? 'true' : null);
  isHistoryKept.set(kept);
}

export function addToHistory(entry: Omit<HistoryEntry, 'id' | 'savedAt'>): void {
  if (!get(isHistoryKept)) return;
  const entries = load();
  const savedAt = Date.now();
  // Running the same text again replaces its last entry instead of stacking copies.
  const older = entries.filter(
    (other) => !(other.mode === entry.mode && other.source === entry.source && other.result === entry.result)
  );
  // randomUUID needs a secure context, and self-hosted copies may run on plain http.
  const id = `${savedAt.toString(36)}-${Math.random().toString(36).slice(2)}`;
  store([{ ...entry, id, savedAt }, ...older]);
}

export function removeFromHistory(id: string): void {
  store(load().filter((entry) => entry.id !== id));
}

/** Puts a deleted entry back in its place in time. */
export function returnToHistory(entry: HistoryEntry): void {
  store([entry, ...load()].sort((a, b) => b.savedAt - a.savedAt));
}

export function clearHistory(): void {
  store([]);
}
