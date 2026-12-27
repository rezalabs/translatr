/**
 * Bridges the motion tokens in app.css to JavaScript-driven motion. Reading
 * them live keeps one source of truth, and reduced motion comes along for free:
 * app.css sets every duration to zero for it.
 */

type DurationToken = '--duration-fast' | '--duration-base' | '--duration-slow';

/** A duration token in milliseconds. The CSS minifier may rewrite ms as s, so both parse. */
export function motionMs(token: DurationToken): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const amount = Number.parseFloat(value) || 0;
  return value.endsWith('ms') ? amount : amount * 1000;
}
