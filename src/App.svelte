<script lang="ts">
  import { WifiOff } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import Header from './lib/Header.svelte';
  import QuickSetup from './lib/QuickSetup.svelte';
  import SettingsDrawer from './lib/SettingsDrawer.svelte';
  import ShortcutsDialog from './lib/ShortcutsDialog.svelte';
  import Toast from './lib/Toast.svelte';
  import Workspace from './lib/Workspace.svelte';

  type Panel = 'settings' | 'history' | 'shortcuts';

  let openPanel: Panel | null = null;
  let settingsClosedAt = 0;
  // Read the browser's state before the first render so the banner never
  // shifts the layout after paint.
  let isOnline = navigator.onLine;

  function open(panel: Panel) {
    openPanel = panel;
  }

  function close(panel: Panel) {
    // A dialog's late close event must not shut the panel that replaced it.
    if (openPanel === panel) openPanel = null;
    if (panel === 'settings') announceConnection();
  }

  /** Has the page reread the saved connection. */
  function announceConnection() {
    settingsClosedAt = Date.now();
  }

  function toggle(panel: Panel) {
    if (openPanel === panel) close(panel);
    // Another dialog, such as the language case, keeps the keyboard to itself.
    else if (!document.querySelector('dialog[open]')) open(panel);
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!event.ctrlKey && !event.metaKey) return;
    if (event.key === ',') {
      event.preventDefault();
      toggle('settings');
    } else if (event.key === '/') {
      event.preventDefault();
      toggle('shortcuts');
    }
  }

  onMount(() => {
    const update = () => (isOnline = navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  });
</script>

<svelte:window onkeydown={handleKeydown} />

<a class="block is-ink skip-link" href="#main">Skip to workspace</a>

<Header
  onOpenSettings={() => open('settings')}
  onOpenHistory={() => open('history')}
  onOpenShortcuts={() => open('shortcuts')}
/>

{#if !isOnline}
  <div class="offline" role="alert">
    <WifiOff size={18} aria-hidden="true" />
    <span>You’re offline. Hosted models need a connection; Ollama on this computer still works.</span>
  </div>
{/if}

<main id="main" tabindex="-1">
  <QuickSetup
    {settingsClosedAt}
    onOpenSettings={() => open('settings')}
    onConnected={announceConnection}
  />
  <Workspace
    {settingsClosedAt}
    onOpenSettings={() => open('settings')}
    isHistoryOpen={openPanel === 'history'}
    onCloseHistory={() => close('history')}
  />
</main>

<SettingsDrawer
  isOpen={openPanel === 'settings'}
  onClose={() => close('settings')}
  onOpenShortcuts={() => {
    close('settings');
    open('shortcuts');
  }}
/>
<ShortcutsDialog isOpen={openPanel === 'shortcuts'} onClose={() => close('shortcuts')} />
<Toast />

<style>
  .offline {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: 10px var(--space-4);
    border-radius: var(--radius-paper);
    background: var(--color-warning-bg);
    color: var(--color-warning);
    font-weight: 600;
    line-height: 1.4;
  }
</style>
