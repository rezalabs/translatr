<script lang="ts">
  import { X } from '@lucide/svelte';
  import Overlay from './Overlay.svelte';
  import { SHORTCUT_MODIFIER } from './platform';

  export let isOpen: boolean;
  export let onClose: () => void;

  const SHORTCUTS: ReadonlyArray<{ keys: readonly string[]; does: string }> = [
    { keys: [SHORTCUT_MODIFIER, 'Enter'], does: 'Run the current mode, or stop it' },
    { keys: ['Esc'], does: 'Stop a run, or dismiss an error' },
    { keys: [SHORTCUT_MODIFIER, 'Shift', 'C'], does: 'Copy the result' },
    { keys: [SHORTCUT_MODIFIER, 'Shift', 'L'], does: 'Jump to your text' },
    { keys: [SHORTCUT_MODIFIER, 'Shift', 'Backspace'], does: 'Clear both sheets' },
    { keys: [SHORTCUT_MODIFIER, ','], does: 'Open or close Settings' },
    { keys: [SHORTCUT_MODIFIER, '/'], does: 'Open or close this list' }
  ];
</script>

<Overlay {isOpen} {onClose} labelledBy="shortcuts-title">
  <div class="top">
    <h2 id="shortcuts-title">Keyboard shortcuts</h2>
    <button class="tool" type="button" on:click={onClose} aria-label="Close keyboard shortcuts">
      <X size={20} aria-hidden="true" />
    </button>
  </div>
  <dl>
    {#each SHORTCUTS as { keys, does }}
      <div class="row">
        <dt>{does}</dt>
        <dd>{#each keys as key}<kbd>{key}</kbd>{/each}</dd>
      </div>
    {/each}
  </dl>
</Overlay>

<style>
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-4) var(--space-4) var(--space-2) var(--space-6);
  }

  h2 {
    font-size: var(--text-xl);
    font-stretch: 108%;
    font-weight: 800;
  }

  dl {
    margin: 0;
    padding: 0 var(--space-6) var(--space-5);
    overflow-y: auto;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-1) var(--space-4);
    padding-block: 10px;
    border-top: var(--rule) solid var(--color-line);
  }

  dd {
    display: flex;
    gap: 5px;
    margin: 0;
  }
</style>
