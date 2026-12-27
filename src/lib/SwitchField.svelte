<script lang="ts">
  export let label: string;
  export let helper: string;
  export let checked: boolean;
  export let onChange: (checked: boolean) => void = () => {};
</script>

<label class="switch-field">
  <span class="copy">
    <span class="field-label">{label}</span>
    <span class="helper">{helper}</span>
  </span>
  <span class="switch">
    <input
      type="checkbox"
      role="switch"
      bind:checked
      on:change={(event) => onChange(event.currentTarget.checked)}
    />
    <span class="track" aria-hidden="true"></span>
  </span>
</label>

<style>
  .switch-field {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-4);
    padding-block: var(--space-2);
    cursor: pointer;
  }

  .copy {
    display: grid;
    gap: 1px;
  }

  .switch {
    position: relative;
    flex-shrink: 0;
    width: 52px;
    height: 32px;
  }

  input {
    position: absolute;
    inset: 0;
    z-index: 1;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0%;
    cursor: inherit;
  }

  /* A block sliding in a slot. */
  .track {
    position: absolute;
    inset: 2px 0;
    border-radius: var(--radius-block);
    background: var(--color-line-strong);
    transition: background-color var(--duration-base) var(--ease-out);
  }

  .track::after {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 22px;
    height: 20px;
    border-radius: 7px;
    background: var(--color-paper);
    box-shadow: 0 2px 0 rgb(18 33 63 / 40%);
    content: '';
    transition: transform var(--duration-base) var(--ease-spring);
  }

  input:checked + .track {
    background: var(--color-mode-strong);
  }

  input:checked + .track::after {
    transform: translateX(24px);
  }

  input:focus-visible + .track {
    outline: var(--focus-width) solid var(--color-focus);
    outline-offset: 3px;
  }

  /* Forced colours flatten the slot, which would hide which side it is on. */
  @media (forced-colors: active) {
    .track {
      forced-color-adjust: none;
      border: var(--rule) solid CanvasText;
      background: Canvas;
    }

    .track::after {
      background: CanvasText;
    }

    input:checked + .track {
      background: Highlight;
    }

    input:checked + .track::after {
      background: HighlightText;
    }
  }
</style>
