<script lang="ts">
  import type { Preset, PresetGroup } from './modes';

  /** Unique per mode, so radio groups never share a name. */
  export let name: string;
  export let group: PresetGroup;
  /** Label of the chosen preset. */
  export let value: string;
  export let busy = false;

  function specimenStyle({ specimen }: Preset): string {
    if (!specimen) return '';
    const family = specimen.serif ? 'font-family: var(--font-text);' : '';
    return `${family} font-weight: ${specimen.weight}; font-stretch: ${specimen.stretch}%;`;
  }
</script>

<!-- One row for every mode: what it can do differently, one press away. -->
<fieldset disabled={busy} class="option-row">
  <legend class="sr-only">{group.label}</legend>
  <div class="row">
    <span class="row-label" aria-hidden="true">{group.label}</span>
    <div class="choices">
      {#each group.options as option (option.label)}
        <label class="block option" class:is-set={value === option.label}>
          <input type="radio" name={`${name}-preset`} value={option.label} bind:group={value} />
          <span style={specimenStyle(option)}>{option.label}</span>
        </label>
      {/each}
    </div>
  </div>
</fieldset>

<style>
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
  }

  .row-label {
    font-weight: 650;
  }

  .option {
    --travel: 3px;

    min-height: 34px;
    padding-inline: var(--space-3);
  }

  .option.is-set {
    --face: var(--color-action);
    --on-face: var(--color-on-action);
    --edge: var(--color-mode-edge);
  }

  @media (width <= 760px) {
    .option {
      min-height: 40px;
    }
  }
</style>
