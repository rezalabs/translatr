<script lang="ts">
  import { fade, fly } from 'svelte/transition';
  import { motionMs } from './motion';

  /**
   * The one overlay behind every drawer, dialog, and picker. The native modal
   * dialog supplies the focus trap, the inert page, and Escape; this adds the
   * backdrop click, the exit motion, and the return of focus.
   */
  export let isOpen: boolean;
  export let onClose: () => void;
  /** Id of the element that names the dialog. */
  export let labelledBy: string;
  export let describedBy: string | undefined = undefined;
  /** A drawer from the side, a centred slip, or a tray under the sheet it belongs to. */
  export let placement: 'drawer' | 'slip' | 'tray' = 'slip';
  /** The element a tray lines up with. */
  export let anchor: HTMLElement | null = null;

  /** The least height a tray is worth opening into, about five rows of the language case. */
  const MIN_TRAY_HEIGHT = 380;
  const VIEWPORT_MARGIN = 16;
  const DRAWER_TRAVEL = 80;
  const SLIP_TRAVEL = 14;

  let pressedBackdrop = false;

  function placeTray(node: HTMLDialogElement) {
    if (placement !== 'tray' || !anchor) return;
    const { left, width } = anchor.getBoundingClientRect();
    const below = anchor.querySelector('[data-tray-top]')?.getBoundingClientRect().bottom ?? 0;
    const lowestTop = window.innerHeight - MIN_TRAY_HEIGHT - VIEWPORT_MARGIN;
    const top = Math.max(VIEWPORT_MARGIN, Math.min(below, lowestTop));
    node.style.setProperty('--tray-left', `${left}px`);
    node.style.setProperty('--tray-width', `${width}px`);
    node.style.setProperty('--tray-top', `${top}px`);
  }

  function modal(node: HTMLDialogElement) {
    const opener = document.activeElement;
    const reposition = () => placeTray(node);
    reposition();
    window.addEventListener('resize', reposition);
    node.showModal();
    (node.querySelector<HTMLElement>('[data-autofocus]') ?? node).focus();
    return {
      destroy() {
        window.removeEventListener('resize', reposition);
        if (node.open) node.close();
        if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
      }
    };
  }

  function isOnBackdrop(event: MouseEvent, node: HTMLElement): boolean {
    if (event.target !== node) return false;
    const box = node.getBoundingClientRect();
    return (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    );
  }

  // Selecting text in a field and letting go outside must not close the dialog,
  // so the press has to start on the backdrop too.
  function handlePointerDown(event: PointerEvent & { currentTarget: HTMLDialogElement }) {
    pressedBackdrop = isOnBackdrop(event, event.currentTarget);
  }

  function handleClick(event: MouseEvent & { currentTarget: HTMLDialogElement }) {
    if (pressedBackdrop && isOnBackdrop(event, event.currentTarget)) onClose();
    pressedBackdrop = false;
  }

  function handleCancel(event: Event) {
    // Keep the dialog up for its exit motion; the owner's state removes it.
    event.preventDefault();
    onClose();
  }

  function enter(node: Element) {
    const duration = motionMs('--duration-base');
    if (duration === 0) return { duration };
    if (placement === 'drawer') return fly(node, { x: DRAWER_TRAVEL, duration });
    return placement === 'tray'
      ? fly(node, { y: -SLIP_TRAVEL, duration })
      : fly(node, { y: SLIP_TRAVEL, duration });
  }

  function leave(node: Element) {
    node.classList.add('leaving');
    return fade(node, { duration: motionMs('--duration-fast') });
  }
</script>

{#if isOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <dialog
    class={placement}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    tabindex="-1"
    use:modal
    in:enter
    out:leave
    on:pointerdown={handlePointerDown}
    on:click={handleClick}
    on:cancel={handleCancel}
    on:close={onClose}
  >
    <slot />
  </dialog>
{/if}

<style>
  dialog {
    display: flex;
    flex-direction: column;
    max-width: none;
    max-height: none;
    padding: 0;
    overflow: hidden;
    border: none;
    background: var(--color-paper);
    color: var(--color-ink);
    box-shadow: var(--shadow-overlay);
  }

  dialog:focus-visible {
    outline: none;
  }

  dialog::backdrop {
    background: color-mix(in srgb, var(--color-scrim) var(--scrim-strength), transparent);
    animation: dim var(--duration-base) var(--ease-out);
  }

  /* `leaving` is added from JavaScript as the exit starts. */
  dialog:global(.leaving)::backdrop {
    opacity: 0%;
    transition: opacity var(--duration-fast) var(--ease-out);
  }

  @keyframes dim {
    from {
      opacity: 0%;
    }
  }

  .drawer {
    width: min(100%, 460px);
    height: 100dvh;
    margin: 0 0 0 auto;
  }

  .slip {
    width: min(100% - 2 * var(--space-4), 480px);
    max-height: calc(100dvh - 2 * var(--space-4));
    margin: auto;
    border-radius: var(--radius-paper);
  }

  .tray {
    top: var(--tray-top);
    left: var(--tray-left);
    width: var(--tray-width);
    max-height: calc(100dvh - var(--tray-top) - var(--space-4));
    margin: 0;
    border-radius: var(--radius-paper);
  }

  .tray::backdrop {
    background: color-mix(
      in srgb,
      var(--color-scrim) var(--scrim-light-strength),
      transparent
    );
  }

  /* On a phone the tray slides up from the thumb's side of the screen. */
  @media (width <= 760px) {
    .tray {
      inset: auto 0 0;
      width: 100%;
      max-height: 86dvh;
      border-radius: 14px 14px 0 0;
    }

    .tray::backdrop {
      background: color-mix(in srgb, var(--color-scrim) var(--scrim-strength), transparent);
    }
  }

  @media (forced-colors: active) {
    dialog {
      border: var(--rule-heavy) solid CanvasText;
    }
  }
</style>
