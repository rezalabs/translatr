<script lang="ts">
  import { X } from '@lucide/svelte';
  import { onDestroy } from 'svelte';
  import { fly } from 'svelte/transition';
  import { motionMs } from './motion';
  import { dismissToast, toast } from './toast';

  /** Long enough to read the slip, decide, and reach Undo. */
  const VISIBLE_MS = 9000;
  const TRAVEL = 40;

  let timer: ReturnType<typeof setTimeout> | null = null;

  function hold() {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  function resume() {
    hold();
    timer = setTimeout(dismissToast, VISIBLE_MS);
  }

  function runAction() {
    const action = $toast?.action;
    dismissToast();
    action?.run();
  }

  $: if ($toast) resume();
  onDestroy(hold);
</script>

<!-- The region stays in the page so assistive technology announces what arrives in it. -->
<div class="region" role="status">
  {#if $toast}
    {#key $toast.id}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class="slip"
        in:fly={{ y: TRAVEL, duration: motionMs('--duration-base') }}
        on:pointerenter={hold}
        on:pointerleave={resume}
        on:focusin={hold}
        on:focusout={resume}
      >
        <p>{$toast.message}</p>
        {#if $toast.action}
          <button class="action" type="button" on:click={runAction}>{$toast.action.label}</button>
        {/if}
        <button class="dismiss" type="button" on:click={dismissToast} aria-label="Dismiss message">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    {/key}
  {/if}
</div>

<style>
  .region {
    position: fixed;
    inset: auto var(--space-4) calc(var(--space-2) + env(safe-area-inset-bottom));
    z-index: 5;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }

  .slip {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    max-width: 560px;
    padding: var(--space-2) var(--space-2) var(--space-2) var(--space-5);
    border-radius: var(--radius-block);
    background: var(--color-action);
    box-shadow:
      0 var(--space-1) 0 var(--color-mode-edge),
      var(--shadow-overlay);
    color: var(--color-on-action);
    font-weight: 550;
    line-height: 1.4;
    pointer-events: auto;
  }

  .action,
  .dismiss {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    min-width: var(--control-height);
    min-height: var(--control-height);
    border-radius: var(--radius-paper);
  }

  .action {
    padding-inline: var(--space-3);
    font-weight: 750;
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }

  .action:hover,
  .dismiss:hover {
    background: rgb(128 150 220 / 30%);
  }

  .action:focus-visible,
  .dismiss:focus-visible {
    outline-color: currentcolor;
    outline-offset: -4px;
  }
</style>
