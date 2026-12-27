<script lang="ts">
  import { Search, Trash2, X } from '@lucide/svelte';
  import ConfirmModal from './ConfirmModal.svelte';
  import {
    clearHistory,
    history,
    isHistoryKept,
    MAX_HISTORY_ENTRIES,
    removeFromHistory,
    returnToHistory,
    setHistoryKept,
    type HistoryEntry
  } from './history';
  import { DETECT_LANGUAGE } from './languages';
  import { getMode } from './modes';
  import Overlay from './Overlay.svelte';
  import SwitchField from './SwitchField.svelte';

  export let isOpen: boolean;
  export let onClose: () => void;
  export let onRestore: (entry: HistoryEntry) => void;
  /** Called when history is switched on, so the current result can be its first entry. */
  export let onStartKeeping: () => void;

  /** Fewer entries than this are quicker to scan than to search. */
  const SEARCH_FROM = 5;
  const PREVIEW_CHARS = 160;

  const timeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  let query = '';
  let deleted: HistoryEntry | null = null;
  let showClearConfirm = false;
  let kept = false;
  $: kept = $isHistoryKept;

  $: if (isOpen) {
    query = '';
    deleted = null;
  }
  $: wanted = query.trim().toLowerCase();
  $: matches = wanted
    ? $history.filter(({ source, result }) => `${source}\n${result}`.toLowerCase().includes(wanted))
    : $history;

  function describe({ mode, option, sourceLang, targetLang }: HistoryEntry): string {
    if (mode !== 'translate') return `${getMode(mode).label}, ${option.toLowerCase()}`;
    return sourceLang === DETECT_LANGUAGE ? `To ${targetLang}` : `${sourceLang} to ${targetLang}`;
  }

  function preview(text: string): string {
    return text.slice(0, PREVIEW_CHARS);
  }

  function handleKeep(next: boolean) {
    setHistoryKept(next);
    if (next) onStartKeeping();
  }

  function handleDelete(entry: HistoryEntry) {
    removeFromHistory(entry.id);
    deleted = entry;
  }

  function undoDelete() {
    if (deleted) returnToHistory(deleted);
    deleted = null;
  }
</script>

<Overlay {isOpen} {onClose} labelledBy="history-title" placement="drawer">
  <div class="top">
    <h2 id="history-title">History</h2>
    <button class="tool" type="button" on:click={onClose} aria-label="Close history">
      <X size={20} aria-hidden="true" />
    </button>
  </div>

  <div class="content">
    <SwitchField
      label="Keep history"
      helper={`Saves your last ${MAX_HISTORY_ENTRIES} results in this browser and nowhere else. Turning it off keeps what is already here.`}
      bind:checked={kept}
      onChange={handleKeep}
    />

    {#if $history.length === 0}
      <div class="empty">
        <p class="empty-title">{$isHistoryKept ? 'Nothing here yet' : 'History is off'}</p>
        <p>
          {$isHistoryKept
            ? 'Finish a translation or a rewrite and it will be waiting here.'
            : 'Turn it on and finished results will collect here, ready to reopen.'}
        </p>
      </div>
    {:else}
      {#if $history.length >= SEARCH_FROM}
        <div class="input-shell">
          <input
            class="input"
            type="search"
            bind:value={query}
            placeholder="Search your history"
            aria-label="Search your history"
          />
          <span class="chevron" aria-hidden="true"><Search size={18} /></span>
        </div>
      {/if}

      {#if matches.length === 0}
        <p class="empty">Nothing in your history contains “{query.trim()}”.</p>
      {/if}

      <ul>
        {#each matches as entry (entry.id)}
          <li>
            <button class="entry" type="button" on:click={() => onRestore(entry)} title="Reopen this result">
              <span
                class="swatch"
                aria-hidden="true"
                style:background={`var(--${entry.mode}-face)`}
              ></span>
              <span class="entry-copy">
                <span class="entry-what">{describe(entry)}</span>
                <span class="entry-text" dir="auto">{preview(entry.result)}</span>
                <span class="entry-text original" dir="auto">{preview(entry.source)}</span>
                <span class="entry-when">{timeFormat.format(entry.savedAt)}</span>
              </span>
            </button>
            <button
              class="tool"
              type="button"
              on:click={() => handleDelete(entry)}
              aria-label={`Delete “${entry.result.slice(0, 40)}” from history`}
              title="Delete"
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>

  <div class="foot">
    <p class="deleted" role="status">
      {#if deleted}
        Entry deleted.
        <button class="link-button" type="button" on:click={undoDelete}>Undo</button>
      {/if}
    </p>
    {#if $history.length > 0}
      <button class="block is-danger" type="button" on:click={() => (showClearConfirm = true)}>
        Delete all
      </button>
    {/if}
  </div>
</Overlay>

<ConfirmModal
  bind:isOpen={showClearConfirm}
  title="Delete all history?"
  message={`This removes ${$history.length === 1 ? 'the one saved result' : `all ${$history.length} saved results`} from this browser. The text on your sheets stays. You cannot undo this.`}
  confirmText="Delete all history"
  cancelText="Keep history"
  onConfirm={() => {
    clearHistory();
    deleted = null;
  }}
  type="danger"
/>

<style>
  .top {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-4) var(--space-4) var(--space-2) var(--space-6);
  }

  h2 {
    font-size: 25px;
    font-stretch: 112%;
    font-weight: 800;
  }

  .content {
    display: grid;
    flex: 1;
    align-content: start;
    gap: var(--space-4);
    min-height: 0;
    padding: 0 var(--space-6) var(--space-5);
    overflow-y: auto;
  }

  .empty {
    padding-block: var(--space-6);
    color: var(--color-ink-muted);
    font-size: var(--text-lg);
  }

  .empty-title {
    margin-bottom: var(--space-1);
    color: var(--color-ink);
    font-size: var(--text-xl);
    font-weight: 800;
  }

  ul {
    margin: 0 calc(-1 * var(--space-3));
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: flex-start;
    gap: var(--space-1);
    padding-block: var(--space-1);
  }

  li + li {
    border-top: var(--rule) solid var(--color-line);
  }

  li > .tool {
    margin-top: var(--space-1);
  }

  .entry {
    display: flex;
    flex: 1;
    gap: var(--space-3);
    min-width: 0;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-block);
    text-align: start;
    transition: background-color var(--duration-fast) var(--ease-out);
  }

  .entry:hover {
    background: var(--color-paper-hover);
  }

  .entry:focus-visible {
    outline-offset: -2px;
  }

  .swatch {
    flex-shrink: 0;
    width: 8px;
    border-radius: 4px;
  }

  .entry-copy {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
  }

  .entry-what {
    font-weight: 700;
  }

  .entry-text {
    overflow: hidden;
    font-family: var(--font-text);
    font-size: 17px;
    line-height: 1.4;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .original,
  .entry-when {
    color: var(--color-ink-muted);
  }

  .entry-when {
    font-size: var(--text-sm);
  }

  .foot {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 66px;
    padding: var(--space-3) var(--space-6) calc(var(--space-3) + env(safe-area-inset-bottom));
    border-top: var(--rule) solid var(--color-line);
  }

  @media (width <= 480px) {
    .content,
    .foot {
      padding-inline: var(--space-4);
    }

    .top {
      padding-left: var(--space-4);
    }
  }
</style>
