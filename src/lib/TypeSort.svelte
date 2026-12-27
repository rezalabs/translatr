<script lang="ts">
  /** The letter cut into the block. Changing it turns the block over. */
  export let glyph: string;
  /** Prints in the mode's colour, for the side the result lands on. */
  export let accent = false;
  export let small = false;
  /** Animates changes. Off for the many blocks in the language case. */
  export let live = false;
</script>

<span class="sort has-keyline" class:accent class:small class:live aria-hidden="true">
  {#key glyph}
    <span class="glyph">{glyph}</span>
  {/key}
</span>

<style>
  .sort {
    --size: var(--sort-size);

    position: relative;
    display: inline-grid;
    flex-shrink: 0;
    place-items: center;
    width: var(--size);
    height: var(--size);
    margin-bottom: var(--space-1);
    border-radius: var(--radius-sort);
    background: var(--color-action);
    box-shadow: 0 var(--space-1) 0 var(--color-mode-edge);
    color: var(--color-on-action);
    font-family: var(--font-text);
    font-size: calc(var(--size) * 0.5);
    font-weight: 600;
    line-height: 1;
    perspective: 200px;
  }

  .accent {
    background: var(--color-mode-strong);
    color: var(--color-paper);
  }

  .small {
    --size: 38px;

    box-shadow: 0 3px 0 var(--color-block-edge);
  }

  /* Letters without a descender look high when centred by their line box. */
  .glyph {
    padding-top: 0.12em;
  }

  .live .glyph {
    animation: turn-over var(--duration-slow) var(--ease-spring);
  }

  @keyframes turn-over {
    from {
      opacity: 0%;
      transform: rotateX(-100deg);
    }
  }

  @media (forced-colors: active) {
    .sort {
      border: var(--rule) solid CanvasText;
    }
  }
</style>
