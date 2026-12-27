<script lang="ts">
  import { Code, History, Keyboard, Moon, Settings, Sun } from '@lucide/svelte';
  import { isDark, setDisplay } from './display';
  import { SHORTCUT_MODIFIER } from './platform';

  export let onOpenSettings: () => void;
  export let onOpenHistory: () => void;
  export let onOpenShortcuts: () => void;

  $: themeLabel = $isDark ? 'Switch to light theme' : 'Switch to dark theme';
</script>

<header>
  <h1 class="brand">
    <span class="mark has-keyline" aria-hidden="true">
      <svg viewBox="0 0 32 32">
        <path d="M10 10H22M16 10V22.5" />
      </svg>
    </span>
    <span class="brand-name">Translatr</span>
  </h1>

  <div class="actions">
    <button class="bench-tool" type="button" on:click={onOpenHistory} title="History">
      <History size={20} aria-hidden="true" />
      <span class="tool-label">History</span>
    </button>
    <button
      class="bench-tool wide-only"
      type="button"
      on:click={onOpenShortcuts}
      aria-label="Keyboard shortcuts"
      aria-keyshortcuts="Control+/ Meta+/"
      title={`Keyboard shortcuts (${SHORTCUT_MODIFIER}+/)`}
    >
      <Keyboard size={20} aria-hidden="true" />
    </button>
    <a
      class="bench-tool wide-only"
      href="https://github.com/rezalabs/translatr"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="View source code on GitHub"
      title="Source code on GitHub"
    >
      <Code size={20} aria-hidden="true" />
    </a>
    <button
      class="bench-tool"
      type="button"
      on:click={() => setDisplay({ theme: $isDark ? 'light' : 'dark' })}
      aria-label={themeLabel}
      title={themeLabel}
    >
      {#key $isDark}
        <span class="theme-icon">
          {#if $isDark}<Sun size={20} aria-hidden="true" />{:else}<Moon size={20} aria-hidden="true" />{/if}
        </span>
      {/key}
    </button>
    <button
      class="block settings"
      type="button"
      on:click={onOpenSettings}
      aria-keyshortcuts="Control+Comma Meta+Comma"
      title={`Settings (${SHORTCUT_MODIFIER}+,)`}
    >
      <Settings size={18} aria-hidden="true" />
      <span class="tool-label">Settings</span>
    </button>
  </div>
</header>

<style>
  header {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 76px;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
  }

  .mark {
    position: relative;
    flex-shrink: 0;
    width: 42px;
    height: 42px;
    margin-bottom: var(--space-1);
    border-radius: var(--radius-block);
    background: var(--color-action);
    box-shadow: 0 var(--space-1) 0 var(--color-mode-edge);
    color: var(--color-on-action);
  }

  .mark svg {
    display: block;
    fill: none;
    stroke: currentcolor;
    stroke-width: 3;
    stroke-linecap: square;
  }

  .brand-name {
    font-family: var(--font-text);
    font-size: 29px;
    font-weight: 640;
    letter-spacing: -0.02em;
    line-height: 1;
  }

  .actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-1);
  }

  /* Tools lying on the bench: no block until the pointer finds them. */
  .bench-tool {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-width: 42px;
    min-height: 42px;
    padding-inline: 10px;
    border-radius: var(--radius-block);
    color: var(--color-ink);
    font-weight: 650;
    transition:
      background-color var(--duration-fast) var(--ease-out),
      transform var(--duration-fast) var(--ease-out);
  }

  .bench-tool:hover {
    background: var(--color-paper);
  }

  .bench-tool:active {
    transform: scale(0.93);
  }

  .settings {
    margin-inline-start: var(--space-2);
  }

  .theme-icon {
    display: flex;
    animation: roll-in var(--duration-slow) var(--ease-spring);
  }

  @keyframes roll-in {
    from {
      opacity: 0%;
      transform: rotate(-120deg) scale(0.4);
    }
  }

  @media (width <= 760px) {
    header {
      min-height: 66px;
    }

    .brand-name {
      font-size: 25px;
    }

    .bench-tool {
      min-width: var(--control-height-touch);
      min-height: var(--control-height-touch);
      padding-inline: 0;
    }

    .settings {
      margin-inline-start: var(--space-1);
      padding-inline: 0;
    }

    /* Both also live in Settings, where there is room for them. */
    .wide-only {
      display: none;
    }

    .tool-label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  @media (forced-colors: active) {
    .mark {
      border: var(--rule-heavy) solid CanvasText;
    }
  }
</style>
