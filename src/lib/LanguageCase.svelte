<script lang="ts">
  import { Check, Search } from '@lucide/svelte';
  import { tick } from 'svelte';
  import {
    DETECT_LANGUAGE,
    findLanguage,
    LANGUAGES,
    searchLanguages,
    type Language
  } from './languages';
  import Overlay from './Overlay.svelte';
  import TypeSort from './TypeSort.svelte';

  /**
   * The type case: every language as a block in a tray. A combobox searches it,
   * arrow keys move through the grid, and recent languages sit on top.
   */
  export let isOpen: boolean;
  export let title: string;
  export let value: string;
  /** Offers automatic detection as the first block. */
  export let allowDetect: boolean;
  export let recents: readonly string[];
  export let anchor: HTMLElement | null;
  export let onClose: () => void;
  export let onSelect: (name: string) => void;

  const DETECT: Language = {
    name: DETECT_LANGUAGE,
    endonym: 'Work it out from the text',
    glyph: '?',
    tag: ''
  };

  interface Option {
    id: string;
    language: Language;
  }

  let query = '';
  let activeIndex = 0;
  let listEl: HTMLDivElement | null = null;

  $: everything = allowDetect ? [DETECT, ...LANGUAGES] : LANGUAGES;
  $: matches = searchLanguages(query, everything);
  $: recentLanguages = query
    ? []
    : recents.flatMap((name) => findLanguage(name) ?? []).filter(({ name }) => name !== value);
  $: groups = [
    { label: 'Recent', items: toOptions('recent', recentLanguages) },
    { label: query ? 'Matches' : 'All languages', items: toOptions('all', matches) }
  ].filter((group) => group.items.length > 0);
  $: options = groups.flatMap((group) => group.items);
  $: activeOption = options[activeIndex];

  function toOptions(prefix: string, languages: readonly Language[]): Option[] {
    return languages.map((language) => ({
      id: `language-${prefix}-${LANGUAGES.indexOf(language)}`,
      language
    }));
  }

  // Each opening starts fresh, with the current choice under the cursor.
  $: if (isOpen) startFresh();

  async function startFresh() {
    query = '';
    await tick();
    activeIndex = Math.max(
      0,
      options.findIndex(({ id, language }) => id.startsWith('language-all') && language.name === value)
    );
    scrollToActive();
  }

  async function scrollToActive() {
    await tick();
    listEl?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
  }

  function moveTo(index: number) {
    if (options.length === 0) return;
    activeIndex = (index + options.length) % options.length;
    scrollToActive();
  }

  /** The nearest option in the next or previous row, whatever the column count. */
  function moveByRow(direction: 1 | -1) {
    const nodes = Array.from(listEl?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
    const current = nodes[activeIndex]?.getBoundingClientRect();
    if (!current) return;
    const ordered = nodes.map((node, index) => ({ index, box: node.getBoundingClientRect() }));
    if (direction === -1) ordered.reverse();
    const row = ordered.find(({ box }) => (box.top - current.top) * direction > current.height / 2);
    if (!row) {
      moveTo(direction === 1 ? 0 : options.length - 1);
      return;
    }
    const inRow = ordered.filter(({ box }) => Math.abs(box.top - row.box.top) < current.height / 2);
    const nearest = inRow.reduce((best, item) =>
      Math.abs(item.box.left - current.left) < Math.abs(best.box.left - current.left) ? item : best
    );
    moveTo(nearest.index);
  }

  function choose(name: string) {
    onSelect(name);
    onClose();
  }

  function handleKeydown(event: KeyboardEvent) {
    // While an input method is composing, its keys belong to it.
    if (event.isComposing) return;
    switch (event.key) {
      case 'ArrowDown':
        moveByRow(1);
        break;
      case 'ArrowUp':
        moveByRow(-1);
        break;
      case 'ArrowRight':
      case 'ArrowLeft':
        // With a query typed, sideways arrows edit it.
        if (query) return;
        moveTo(activeIndex + (event.key === 'ArrowRight' ? 1 : -1));
        break;
      case 'Enter':
        if (activeOption) choose(activeOption.language.name);
        break;
      default:
        return;
    }
    event.preventDefault();
  }
</script>

<Overlay {isOpen} {onClose} {anchor} labelledBy="language-case-title" placement="tray">
  <div class="search">
    <h2 id="language-case-title" class="sr-only">{title}</h2>
    <span class="search-icon" aria-hidden="true"><Search size={19} /></span>
    <input
      type="text"
      class="input"
      data-autofocus
      bind:value={query}
      on:input={() => (activeIndex = 0)}
      on:keydown={handleKeydown}
      placeholder="Find a language"
      role="combobox"
      aria-label={title}
      aria-expanded="true"
      aria-controls="language-list"
      aria-autocomplete="list"
      aria-activedescendant={activeOption?.id}
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      enterkeyhint="done"
    />
  </div>

  <div class="tray-body">
    <div id="language-list" role="listbox" aria-label={title} bind:this={listEl}>
      {#each groups as group (group.label)}
        <div role="group" aria-label={group.label}>
          <p class="group-label" aria-hidden="true">{group.label}</p>
          <div class="grid">
            {#each group.items as option (option.id)}
              {@const isCurrent = option.language.name === value}
              <!-- The combobox handles the keyboard for its options. -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div
                id={option.id}
                class="language"
                class:is-active={option.id === activeOption?.id}
                class:is-current={isCurrent}
                role="option"
                tabindex="-1"
                aria-selected={isCurrent}
                on:click={() => choose(option.language.name)}
              >
                <TypeSort glyph={option.language.glyph} accent={isCurrent} small />
                <span class="names">
                  <span class="name">{option.language.name}</span>
                  <span class="endonym">{option.language.endonym}</span>
                </span>
                {#if isCurrent}<Check size={17} aria-hidden="true" />{/if}
              </div>
            {/each}
          </div>
        </div>
      {/each}
    </div>
    {#if options.length === 0}
      <p class="empty">No language matches “{query}”. Try its English name or its own name.</p>
    {/if}
  </div>
  <p class="sr-only" role="status">
    {query ? `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}` : ''}
  </p>
</Overlay>

<style>
  .search {
    position: relative;
    flex-shrink: 0;
    padding: var(--space-4) var(--space-4) var(--space-3);
  }

  .search .input {
    padding-left: 42px;
  }

  .search-icon {
    position: absolute;
    top: calc(var(--space-4) + var(--field-height) / 2);
    left: calc(var(--space-4) + 14px);
    display: flex;
    color: var(--color-ink-muted);
    transform: translateY(-50%);
  }

  .tray-body {
    padding: 0 var(--space-3) calc(var(--space-4) + env(safe-area-inset-bottom));
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .group-label {
    padding: var(--space-2) var(--space-2) var(--space-1);
    color: var(--color-ink-muted);
    font-size: var(--text-sm);
    font-weight: 650;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
    gap: 2px;
  }

  .language {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    padding: 6px var(--space-2);
    border-radius: var(--radius-block);
    cursor: pointer;
    transition: background-color var(--duration-fast) var(--ease-out);
  }

  .language:hover {
    background: var(--color-paper-hover);
  }

  .language:active :global(.sort) {
    transform: translateY(2px);
  }

  /* The keyboard cursor, drawn like focus because it is where Enter lands. */
  .is-active {
    outline: var(--focus-width) solid var(--color-focus);
    outline-offset: -3px;
  }

  .is-current {
    background: var(--color-stock);
    color: var(--color-mode-strong);
  }

  .names {
    display: grid;
    flex: 1;
    min-width: 0;
    line-height: 1.3;
  }

  .name {
    color: var(--color-ink);
    font-weight: 650;
    font-stretch: 92%;
    overflow-wrap: anywhere;
  }

  .endonym {
    color: var(--color-ink-muted);
    font-size: var(--text-sm);
  }

  .empty {
    padding: var(--space-4) var(--space-2) var(--space-5);
    color: var(--color-ink-muted);
    font-size: var(--text-lg);
  }

  /* Two columns on a phone; names wrap instead of shrinking away. */
  @media (width <= 400px) {
    .grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .language {
      gap: var(--space-2);
      padding-inline: 5px;
    }
  }

  @media (forced-colors: active) {
    .is-active {
      outline-color: Highlight;
    }
  }
</style>
