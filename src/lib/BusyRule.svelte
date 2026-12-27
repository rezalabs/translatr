<script lang="ts">
  /** Names the work in progress for assistive technology. */
  export let label: string;
</script>

<span class="progress" role="progressbar" aria-label={label}></span>

<style>
  /* Busy state: an inked rule runs across the head of the result sheet until
     the last word is in. It positions against the nearest positioned ancestor. */
  .progress {
    position: absolute;
    inset-inline: 0;
    bottom: -3px;
    height: 5px;
    overflow: hidden;
    background: var(--color-line);
  }

  .progress::after {
    position: absolute;
    inset: 0;
    background: var(--color-mode-strong);
    content: '';
    transform: scaleX(0.34);
    transform-origin: left;
    animation: ink-rule calc(var(--duration-loop) / 2) linear infinite;
  }

  @keyframes ink-rule {
    from {
      transform: translateX(-34%) scaleX(0.34);
    }

    to {
      transform: translateX(100%) scaleX(0.34);
    }
  }

  /* A still, full rule keeps the working state visible without movement. */
  :global(:root[data-motion='reduced']) .progress::after {
    transform: none;
  }

  @media (forced-colors: active) {
    .progress::after {
      forced-color-adjust: none;
      background: Highlight;
    }
  }
</style>
