<script lang="ts">
  import { ChevronDown } from '@lucide/svelte';
  import {
    CHANGE_CATEGORIES,
    CHANGE_CATEGORY_LABELS,
    type ProofreadChange
  } from './writing';

  export let changes: readonly ProofreadChange[];

  $: groups = CHANGE_CATEGORIES.map((category) => ({
    category,
    label: CHANGE_CATEGORY_LABELS[category],
    items: changes.filter((change) => change.category === category)
  })).filter((group) => group.items.length > 0);
</script>

{#if changes.length === 0}
  <p class="sheet clean"><strong>No changes needed.</strong> This one was clean already.</p>
{:else}
  <details class="sheet changes" open>
    <summary>
      <span class="total">{changes.length} {changes.length === 1 ? 'change' : 'changes'}</span>
      <span class="chevron" aria-hidden="true"><ChevronDown size={20} /></span>
    </summary>

    <div class="groups">
      {#each groups as group (group.category)}
        <section aria-label={group.label}>
          <h3>{group.label} <span class="group-count">{group.items.length}</span></h3>
          <ul>
            {#each group.items as change}
              <li>
                <p class="diff" dir="auto">
                  {#if change.original}<del>{change.original}</del>{/if}
                  {#if change.revised}<ins>{change.revised}</ins>{/if}
                </p>
                {#if change.explanation}
                  <p class="why" dir="auto">{change.explanation}</p>
                {/if}
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  </details>
{/if}

<style>
  .changes,
  .clean {
    flex-shrink: 0;
    margin-top: var(--sheet-gap);
  }

  .clean {
    padding: var(--space-4) var(--sheet-pad);
    font-size: var(--text-lg);
  }

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 52px;
    padding-inline: var(--sheet-pad);
    border-radius: var(--radius-paper);
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary:focus-visible {
    outline-offset: -4px;
  }

  .total {
    font-size: var(--text-xl);
    font-stretch: 108%;
    font-weight: 800;
  }

  .chevron {
    display: flex;
    transition: transform var(--duration-base) var(--ease-spring);
  }

  .changes[open] .chevron {
    transform: rotate(180deg);
  }

  .groups {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
    gap: var(--space-5) var(--space-8);
    max-height: 32vh;
    padding: var(--space-1) var(--sheet-pad) var(--space-5);
    overflow-y: auto;
  }

  h3 {
    margin-bottom: var(--space-2);
    font-size: var(--text-lg);
    font-weight: 750;
  }

  .group-count {
    color: var(--color-ink-muted);
    font-weight: 500;
  }

  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    padding-block: var(--space-2) 10px;
    border-top: var(--rule) solid var(--color-line);
  }

  .diff {
    font-family: var(--font-text);
    font-size: 18px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  /* Colour never carries the change alone: strikethrough and underline mark it too. */
  del {
    margin-inline-end: 6px;
    color: var(--color-danger);
    text-decoration: line-through;
  }

  ins {
    color: var(--color-success);
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }

  .why {
    margin-top: 2px;
    color: var(--color-ink-muted);
    line-height: 1.45;
  }

  @media (width <= 760px) {
    .groups {
      max-height: none;
    }
  }
</style>
