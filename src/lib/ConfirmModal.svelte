<script lang="ts">
  import { AlertTriangle } from '@lucide/svelte';
  import Overlay from './Overlay.svelte';

  export let isOpen = false;
  export let title: string;
  export let message: string;
  export let confirmText: string;
  export let cancelText: string;
  export let onConfirm: () => void;
  export let onCancel: () => void = () => {};
  export let type: 'warning' | 'danger' = 'warning';

  function handleConfirm() {
    onConfirm();
    isOpen = false;
  }

  function handleCancel() {
    if (!isOpen) return;
    onCancel();
    isOpen = false;
  }
</script>

<Overlay
  {isOpen}
  onClose={handleCancel}
  labelledBy="confirm-modal-title"
  describedBy="confirm-modal-message"
>
  <div class="body">
    <span class="icon" class:danger={type === 'danger'} aria-hidden="true">
      <AlertTriangle size={22} />
    </span>
    <div class="copy">
      <h2 id="confirm-modal-title">{title}</h2>
      <p id="confirm-modal-message">{message}</p>
    </div>
  </div>

  <div class="actions">
    <button class="block" type="button" on:click={handleCancel}>{cancelText}</button>
    <button
      class="block"
      class:is-ink={type === 'warning'}
      class:is-danger={type === 'danger'}
      type="button"
      on:click={handleConfirm}
    >
      {confirmText}
    </button>
  </div>
</Overlay>

<style>
  .body {
    display: flex;
    gap: var(--space-4);
    padding: var(--space-6) var(--space-6) var(--space-5);
    overflow-y: auto;
  }

  .icon {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: var(--radius-block);
    background: var(--color-warning-bg);
    color: var(--color-warning);
  }

  .icon.danger {
    background: var(--color-danger-bg);
    color: var(--color-danger);
  }

  h2 {
    margin-bottom: 6px;
    font-size: var(--text-xl);
    font-stretch: 108%;
    font-weight: 800;
    line-height: 1.2;
  }

  p {
    color: var(--color-ink-muted);
    font-size: var(--text-md);
    line-height: 1.55;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-2) var(--space-3);
    padding: 0 var(--space-6) var(--space-5);
  }

  @media (width <= 480px) {
    .actions {
      flex-direction: column-reverse;
    }
  }
</style>
