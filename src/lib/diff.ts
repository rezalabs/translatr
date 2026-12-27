/** Word-level comparison of a text with its edited version, for the changes view. */

export interface DiffPart {
  kind: 'same' | 'removed' | 'added';
  text: string;
}

// The comparison table holds one 16-bit cell per word pair. Two different texts
// at the 10,000 character limit stay under this; anything larger would stall.
const MAX_CELLS = 24_000_000;

function toWords(text: string): string[] {
  if (typeof Intl.Segmenter === 'function') {
    // Handles languages that do not put spaces between words.
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });
    return Array.from(segmenter.segment(text), ({ segment }) => segment);
  }
  return text.match(/\s+|[^\s]+/g) ?? [];
}

/** Marks which words of each side survive, by longest common subsequence. */
function align(before: readonly string[], after: readonly string[]): DiffPart[] {
  const width = after.length + 1;
  const table = new Uint16Array((before.length + 1) * width);
  for (let i = before.length - 1; i >= 0; i -= 1) {
    for (let j = after.length - 1; j >= 0; j -= 1) {
      table[i * width + j] =
        before[i] === after[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }

  const parts: DiffPart[] = [];
  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && before[i] === after[j]) {
      parts.push({ kind: 'same', text: before[i] });
      i += 1;
      j += 1;
    } else if (
      j >= after.length ||
      (i < before.length && table[(i + 1) * width + j] >= table[i * width + j + 1])
    ) {
      parts.push({ kind: 'removed', text: before[i] });
      i += 1;
    } else {
      parts.push({ kind: 'added', text: after[j] });
      j += 1;
    }
  }
  return parts;
}

/**
 * Joins neighbouring words into phrases. A lone space between two edits belongs
 * to both, so a reworded phrase reads as one removal and one addition instead
 * of a word-by-word stutter.
 */
function toPhrases(parts: readonly DiffPart[]): DiffPart[] {
  const phrases: DiffPart[] = [];
  let removed = '';
  let added = '';

  function flush() {
    if (removed) phrases.push({ kind: 'removed', text: removed });
    if (added) phrases.push({ kind: 'added', text: added });
    removed = '';
    added = '';
  }

  parts.forEach((part, index) => {
    const next = parts[index + 1];
    if (part.kind === 'removed') {
      removed += part.text;
    } else if (part.kind === 'added') {
      added += part.text;
    } else if (removed && added && /^[^\S\n]+$/.test(part.text) && next && next.kind !== 'same') {
      removed += part.text;
      added += part.text;
    } else {
      flush();
      const last = phrases.at(-1);
      if (last?.kind === 'same') last.text += part.text;
      else phrases.push({ ...part });
    }
  });
  flush();
  return phrases;
}

export function diffWords(before: string, after: string): DiffPart[] {
  if (before === after) return before ? [{ kind: 'same', text: before }] : [];

  const a = toWords(before);
  const b = toWords(after);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head += 1;
  let tail = 0;
  while (
    tail < a.length - head &&
    tail < b.length - head &&
    a[a.length - 1 - tail] === b[b.length - 1 - tail]
  ) {
    tail += 1;
  }

  const middleA = a.slice(head, a.length - tail);
  const middleB = b.slice(head, b.length - tail);
  const middle: DiffPart[] =
    (middleA.length + 1) * (middleB.length + 1) > MAX_CELLS
      ? [
          { kind: 'removed', text: middleA.join('') },
          { kind: 'added', text: middleB.join('') }
        ]
      : align(middleA, middleB);

  return toPhrases([
    { kind: 'same', text: a.slice(0, head).join('') },
    ...middle,
    { kind: 'same', text: a.slice(a.length - tail).join('') }
  ]).filter((part) => part.text !== '');
}
