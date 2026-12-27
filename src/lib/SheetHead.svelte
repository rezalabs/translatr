<script lang="ts">
  import { ChevronDown } from '@lucide/svelte';
  import { DETECT_LANGUAGE, findLanguage } from './languages';
  import LanguageCase from './LanguageCase.svelte';
  import TypeSort from './TypeSort.svelte';

  /** Which sheet this heads; the swap animation finds the block by it. */
  export let side: 'source' | 'target';
  export let label: string;
  /** Extra words after the label, for example what the text looks like. */
  export let hint = '';
  export let title: string;
  /** Overrides the letter on the block, for example with a guessed language. */
  export let glyph: string | null = null;
  /** Makes the head open the language case. */
  export let onSelect: ((name: string) => void) | null = null;
  export let allowDetect = false;
  export let recents: readonly string[] = [];
  export let disabled = false;

  // Archivo's widths, by how long the name is: short names are set wide, long
  // ones narrow, so each fills the line without wrapping or shrinking.
  const NAME_WIDTHS = [
    { maxLength: 9, stretch: 114 },
    { maxLength: 16, stretch: 100 },
    { maxLength: Infinity, stretch: 78 }
  ] as const;

  let isCaseOpen = false;
  let headEl: HTMLElement | null = null;

  $: stretch = NAME_WIDTHS.find(({ maxLength }) => title.length <= maxLength)?.stretch;
  $: letter = glyph ?? findLanguage(title)?.glyph ?? '?';
  $: caseTitle = side === 'source' ? 'Translate from' : 'Translate to';
</script>

<div class="head" bind:this={headEl} data-tray-top>
  <span class="sort-slot" data-sort={side}>
    <TypeSort glyph={letter} accent={side === 'target'} live />
  </span>
  <span class="names">
    <span class="label">
      {label}{#if hint}<span class="hint">, {hint}</span>{/if}
    </span>
    <span class="title" style:font-stretch={`${stretch}%`}>{title}</span>
  </span>
  {#if onSelect}
    <span class="chevron" aria-hidden="true"><ChevronDown size={22} /></span>
    <button
      class="cover"
      type="button"
      id={`${side}-language`}
      aria-haspopup="dialog"
      aria-expanded={isCaseOpen}
      aria-label={`${caseTitle}: ${title}${hint ? `, ${hint}` : ''}`}
      title="Choose a language"
      {disabled}
      on:click={() => (isCaseOpen = true)}
    ></button>
  {/if}
</div>

{#if onSelect}
  <LanguageCase
    isOpen={isCaseOpen}
    title={caseTitle}
    value={title}
    allowDetect={allowDetect || title === DETECT_LANGUAGE}
    {recents}
    anchor={headEl?.parentElement ?? null}
    onClose={() => (isCaseOpen = false)}
    {onSelect}
  />
{/if}

<style>
  .head {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
    padding: 14px var(--sheet-pad) var(--space-3);
  }

  .sort-slot {
    display: flex;
    transition: transform var(--duration-fast) var(--ease-spring);
  }

  .names {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
  }

  .label {
    overflow: hidden;
    color: var(--color-ink-muted);
    font-size: var(--text-md);
    line-height: 1.3;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .hint {
    color: var(--color-mode-strong);
    font-weight: 650;
  }

  .title {
    font-size: var(--text-display);
    font-weight: 800;
    line-height: 1.15;
    letter-spacing: -0.01em;
  }

  .chevron {
    display: flex;
    /* Clears the swap block, which overlaps the inner edge of both sheets. */
    margin-inline-end: var(--space-2);
    color: var(--color-ink-muted);
    transition: transform var(--duration-fast) var(--ease-out);
  }

  /* One button over the whole head: a large target with plain text inside. */
  .cover {
    position: absolute;
    inset: 6px;
    border-radius: var(--radius-block);
    transition: background-color var(--duration-fast) var(--ease-out);
  }

  .cover:focus-visible {
    outline-offset: -2px;
  }

  .cover:disabled {
    cursor: not-allowed;
  }

  @media (width <= 400px) {
    .label {
      font-stretch: 84%;
    }
  }

  @media (hover: hover) {
    .head:has(.cover:hover:not(:disabled)) .sort-slot {
      transform: translateY(-3px) rotate(-4deg);
    }

    .head:has(.cover:hover:not(:disabled)) .chevron {
      color: var(--color-ink);
      transform: translateY(2px);
    }
  }

  .head:has(.cover:active:not(:disabled)) .sort-slot {
    transform: translateY(2px);
  }

  .head:has(.cover:disabled) .chevron {
    opacity: 40%;
  }
</style>
