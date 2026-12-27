<script lang="ts">
  import { diffWords } from './diff';

  export let before: string;
  export let after: string;

  $: parts = diffWords(before, after);
  $: hasEdits = parts.some((part) => part.kind !== 'same');
</script>

<!-- A scrolling region needs keyboard focus to be scrollable without a mouse. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="view" role="region" aria-label="Changes from your text" tabindex="0">
  <p class="key">
    {#if hasEdits}
      <del>Struck</del> words came out, <ins>underlined</ins> words went in.
    {:else}
      Nothing changed. Your text came back exactly as it went in.
    {/if}
  </p>
  <p class="text" dir="auto">{#each parts as part}{#if part.kind === 'removed'}<del>{part.text}</del>{:else if part.kind === 'added'}<ins>{part.text}</ins>{:else}{part.text}{/if}{/each}</p>
</div>

<style>
  .view {
    flex: 1;
    min-height: 0;
    padding: var(--space-3) var(--sheet-pad) var(--space-5);
    overflow-y: auto;
  }

  .view:focus-visible {
    outline-offset: -5px;
  }

  .key {
    margin-bottom: var(--space-3);
    color: var(--color-ink-muted);
  }

  .text {
    font-family: var(--font-text);
    font-size: var(--text-field);
    line-height: 1.7;
    overflow-wrap: anywhere;
    text-wrap: wrap;
    white-space: pre-wrap;
  }

  /* Colour never carries the change alone: strike and underline mark it too. */
  del {
    border-radius: 3px;
    background: var(--color-danger-bg);
    color: var(--color-danger);
    text-decoration: line-through;
  }

  ins {
    border-radius: 3px;
    background: var(--color-success-bg);
    color: var(--color-success);
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }

  @media (width <= 760px) {
    .view {
      flex: none;
      max-height: 60vh;
    }
  }
</style>
