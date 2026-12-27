<script lang="ts">
  export let id: string;
  export let label: string;
  export let value: string;
  export let placeholder: string;
  export let readonly = false;
  export let maxLength: number;
  export let busy = false;
  /** Tinted stock for the sheet the result is printed on. */
  export let tinted = false;
  /** Replaces the text area while something else shows in its place. */
  export let isCovered = false;
  /** Quiet line under the text, for example that the result is out of date. */
  export let note = '';
  export let onPaste: ((event: ClipboardEvent) => void) | null = null;

  /** Share of the limit from which the count starts to warn. */
  const NEAR_LIMIT = 0.9;

  $: fill = readonly ? 0 : Math.min(1, value.length / maxLength);
  $: isAtLimit = fill >= 1;
  $: isNearLimit = fill > NEAR_LIMIT && !isAtLimit;
  $: count = value.length.toLocaleString();
</script>

<section class="sheet panel" class:tinted aria-label={label} aria-busy={busy}>
  <h2 class="sr-only">{label}</h2>
  <slot name="head" />

  <div class="writing-area">
    {#if isCovered}
      <slot name="cover" />
    {:else}
      <textarea
        {id}
        bind:value
        {placeholder}
        {readonly}
        dir="auto"
        maxlength={readonly ? undefined : maxLength}
        aria-label={label}
        spellcheck={!readonly}
        on:paste={onPaste}
      ></textarea>
      {#if !value}
        <div class="start"><slot name="start" /></div>
      {/if}
    {/if}
  </div>

  <p class="count" class:near={isNearLimit} class:full={isAtLimit}>
    <span class="note">{note}</span>
    <span class="number">
      {#if readonly}
        {value ? `${count} characters` : ''}
      {:else if isAtLimit}
        Full: {count} characters is the limit
      {:else}
        {count} of {maxLength.toLocaleString()}
      {/if}
    </span>
    {#if !readonly}
      <span class="gauge" aria-hidden="true" style:--fill={fill}></span>
    {/if}
  </p>

  <div class="foot">
    <div class="tools"><slot name="tools" /></div>
    <div class="actions"><slot name="actions" /></div>
  </div>
</section>

<style>
  .panel {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .tinted {
    background: var(--color-stock);
  }

  .writing-area {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }

  textarea {
    display: block;
    flex: 1;
    width: 100%;
    min-height: 0;
    padding: var(--space-2) var(--sheet-pad) var(--space-4);
    border: none;
    background: transparent;
    font-family: var(--font-text);
    font-size: var(--text-field);
    line-height: 1.6;
    caret-color: var(--color-mode-strong);
    resize: none;
  }

  /* The text area runs to the edge of the sheet, so its focus ring is drawn inside. */
  textarea:focus-visible {
    outline-offset: -5px;
    border-radius: var(--radius-paper);
  }

  /* Ways in, under the placeholder. The wrapper lets clicks through to the text. */
  .start {
    position: absolute;
    inset: auto var(--sheet-pad) var(--space-3);
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    pointer-events: none;
  }

  .start > :global(*) {
    pointer-events: auto;
  }

  .count {
    position: relative;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 32px;
    padding: 7px var(--sheet-pad) 6px;
    color: var(--color-ink-subtle);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
    line-height: 1.4;
  }

  .note {
    color: var(--color-warning);
    font-weight: 600;
  }

  .number {
    margin-inline-start: auto;
    white-space: nowrap;
  }

  .near .number {
    color: var(--color-warning);
    font-weight: 650;
  }

  .full .number {
    color: var(--color-danger);
    font-weight: 750;
  }

  .count::before,
  .gauge {
    position: absolute;
    inset: 0 var(--sheet-pad) auto;
    height: var(--rule-heavy);
    background: var(--color-line);
    content: '';
  }

  .gauge {
    background: var(--color-mode-strong);
    transform: scaleX(var(--fill));
    transform-origin: left;
    transition: transform var(--duration-base) var(--ease-out);
  }

  .full .gauge {
    background: var(--color-danger);
  }

  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: 0 var(--sheet-pad) 14px;
  }

  .tools,
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
  }

  /* Pulls the first icon's visible edge back to the text margin. */
  .tools {
    margin-inline-start: -10px;
  }

  .actions {
    gap: var(--space-3);
    margin-inline-start: auto;
  }

  /* Stacked, the page scrolls, so the sheets take a height of their own. */
  @media (width <= 760px) {
    .panel {
      flex: none;
      width: 100%;
    }

    textarea {
      flex: none;
      height: clamp(170px, 27vh, 260px);
    }
  }

  @media (width <= 480px) {
    .actions {
      flex: 1 0 auto;
      justify-content: flex-end;
    }
  }
</style>
