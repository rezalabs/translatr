/**
 * Display preferences: theme, text size, and motion. They apply to the root
 * element at once, where the tokens in app.css pick them up. The inline script
 * in index.html applies the same values before first paint.
 */

import { writable } from 'svelte/store';
import type { ModeId } from './modes';
import { readItem, writeItem } from './storage';

export const THEME_CHOICES = ['system', 'light', 'dark'] as const;
export const TEXT_SIZES = ['small', 'medium', 'large', 'huge'] as const;
export const MOTION_CHOICES = ['system', 'reduced'] as const;

interface Display {
  theme: (typeof THEME_CHOICES)[number];
  textSize: (typeof TEXT_SIZES)[number];
  motion: (typeof MOTION_CHOICES)[number];
}

const DEFAULTS: Display = { theme: 'system', textSize: 'medium', motion: 'system' };

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

function readChoice<T extends string>(key: string, choices: readonly T[], fallback: T): T {
  const stored = readItem(key);
  return choices.find((choice) => choice === stored) ?? fallback;
}

function readDisplay(): Display {
  return {
    theme: readChoice('theme', THEME_CHOICES, DEFAULTS.theme),
    textSize: readChoice('textSize', TEXT_SIZES, DEFAULTS.textSize),
    motion: readChoice('motion', MOTION_CHOICES, DEFAULTS.motion)
  };
}

let current = readDisplay();

export const display = writable<Display>(current);
export const isDark = writable<boolean>(false);

/** The browser's own chrome takes the bench colour, read from the token so it cannot drift. */
function syncBrowserColor() {
  const bench = getComputedStyle(document.documentElement).getPropertyValue('--color-bench').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bench);
}

function apply() {
  const root = document.documentElement;
  const dark = current.theme === 'dark' || (current.theme === 'system' && darkQuery.matches);
  root.classList.toggle('dark', dark);
  root.dataset.textSize = current.textSize;
  // The system's request for less motion always wins; the preference can only ask for less.
  root.dataset.motion = current.motion === 'reduced' || reducedQuery.matches ? 'reduced' : 'full';
  isDark.set(dark);
  syncBrowserColor();
}

export function setDisplay(change: Partial<Display>): void {
  current = { ...current, ...change };
  for (const [key, value] of Object.entries(change)) {
    // "Match system" is stored as no choice at all.
    writeItem(key, value === 'system' ? null : value);
  }
  display.set(current);
  apply();
}

export function resetDisplay(): void {
  for (const key of Object.keys(DEFAULTS)) writeItem(key, null);
  current = DEFAULTS;
  display.set(current);
  apply();
}

/** Colours the bench for the current mode. */
export function applyModeColor(mode: ModeId): void {
  document.documentElement.dataset.mode = mode;
  syncBrowserColor();
}

darkQuery.addEventListener('change', apply);
reducedQuery.addEventListener('change', apply);
apply();
