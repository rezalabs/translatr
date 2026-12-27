<script lang="ts" generics="T extends string">
  /** A small either-or preference: a caption and a row of blocks. */
  export let name: string;
  export let label: string;
  export let value: T;
  export let options: ReadonlyArray<{ value: T; label: string }>;
  export let onChange: (value: T) => void;
</script>

<fieldset class="choice-field">
  <legend class="field-label">{label}</legend>
  <div class="choices">
    {#each options as option (option.value)}
      <label class="block" class:is-set={option.value === value} class:is-ink={option.value === value}>
        <input
          type="radio"
          {name}
          value={option.value}
          checked={option.value === value}
          on:change={() => onChange(option.value)}
        />
        {option.label}
      </label>
    {/each}
  </div>
</fieldset>

<style>
  legend {
    margin-bottom: 6px;
    padding: 0;
  }
</style>
