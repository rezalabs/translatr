<script lang="ts">
  import { MODES, type ModeId } from './modes';

  export let value: ModeId;
  export let onSelect: (id: ModeId) => void;
  export let busy = false;
</script>

<fieldset disabled={busy}>
  <legend class="sr-only">Mode</legend>
  <div class="modes">
    {#each MODES as mode (mode.id)}
      {@const Icon = mode.icon}
      <label
        class="block mode"
        class:is-set={value === mode.id}
        style:--hue-face={`var(--${mode.id}-face)`}
        style:--hue-edge={`var(--${mode.id}-edge)`}
      >
        <input
          type="radio"
          name="workspace-mode"
          value={mode.id}
          checked={value === mode.id}
          on:change={() => onSelect(mode.id)}
        />
        <Icon size={18} aria-hidden="true" />
        <span>{mode.label}</span>
      </label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    flex: none;
  }

  .modes {
    display: flex;
    gap: 10px;
  }

  /* Each mode wears its own colour until it is chosen; then the colour moves to
     the bench and the block prints in ink. */
  .mode {
    --face: var(--hue-face);
    --edge: var(--hue-edge);
    --on-face: var(--color-on-hue);

    min-height: 46px;
    padding-inline: 18px;
    font-size: var(--text-lg);
    font-stretch: 106%;
    font-weight: 750;
  }

  .mode.is-set {
    --face: var(--color-action);
    --on-face: var(--color-on-action);
    --edge: var(--color-mode-edge);
  }

  fieldset:disabled .mode:not(.is-set) {
    opacity: 60%;
  }

  @media (width <= 760px) {
    fieldset {
      flex: 1;
    }

    .modes {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 7px;
    }

    .mode {
      flex-direction: column;
      gap: 3px;
      min-width: 0;
      min-height: 56px;
      padding-inline: 2px;
      font-size: var(--text-md);
      font-stretch: 84%;
    }
  }
</style>
