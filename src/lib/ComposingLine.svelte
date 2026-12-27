<script lang="ts">
  /** The user's own text; its first letters are the ones being reset. */
  export let source: string;
  /** Letters to turn into, normally the target language's name for itself. */
  export let letters: string;
  export let label: string;

  /** A row this long reads as a line of type and still fits a 320px phone. */
  const BLOCK_COUNT = 7;

  function takeLetters(text: string): string[] {
    const found = text.match(/\p{L}\p{M}*/gu) ?? [];
    return Array.from({ length: BLOCK_COUNT }, (_, index) => found[index % found.length] ?? '…');
  }

  // Fixed for the length of one request; typing meanwhile must not reshuffle it.
  const blocks = takeLetters(source.slice(0, 400)).map((front, index) => ({
    front,
    back: takeLetters(letters)[index]
  }));
</script>

<!-- Waiting state: letters from the source flip into letters of the result. The
     busy rule announces the work, so this stays decorative. -->
<div class="line" aria-hidden="true">
  <div class="stick">
    {#each blocks as block, index}
      <span class="slot" style:--order={index}>
        <span class="turning">
          <span class="face">{block.front}</span>
          <span class="face back">{block.back}</span>
        </span>
      </span>
    {/each}
  </div>
  <p>{label}</p>
</div>

<style>
  .line {
    display: grid;
    gap: var(--space-4);
    justify-items: start;
    padding: var(--space-5) var(--sheet-pad);
  }

  .stick {
    display: flex;
    gap: 5px;
    padding-bottom: 7px;
    border-bottom: 4px solid var(--color-ink);
  }

  .slot {
    width: clamp(30px, 8.6vw, 44px);
    aspect-ratio: 5 / 6;
    perspective: 260px;
  }

  .turning {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    transform-style: preserve-3d;
    animation: set-type var(--duration-loop) var(--ease-out) infinite;
    animation-delay: calc(var(--order) * var(--duration-loop) / 22);
  }

  .face {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    border-radius: 7px;
    background: var(--color-action);
    color: var(--color-on-action);
    font-family: var(--font-text);
    font-size: 23px;
    font-weight: 600;
    line-height: 1;
    backface-visibility: hidden;
  }

  .back {
    background: var(--color-mode-strong);
    color: var(--color-paper);
    transform: rotateX(180deg);
  }

  p {
    color: var(--color-ink-muted);
    font-family: var(--font-text);
    font-size: var(--text-field);
  }

  /* Turn, rest long enough to read, turn on. */
  @keyframes set-type {
    0%,
    12% {
      transform: rotateX(0deg);
    }

    32%,
    56% {
      transform: rotateX(180deg);
    }

    76%,
    100% {
      transform: rotateX(360deg);
    }
  }

  @media (forced-colors: active) {
    .face {
      border: var(--rule) solid CanvasText;
    }
  }
</style>
