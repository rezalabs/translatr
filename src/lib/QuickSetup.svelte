<script lang="ts">
  import { Check, ChevronDown, Eye, EyeOff, KeyRound } from '@lucide/svelte';
  import { onMount, tick } from 'svelte';
  import { slide } from 'svelte/transition';
  import ChoiceField from './ChoiceField.svelte';
  import { motionMs } from './motion';
  import {
    ANTHROPIC_PROVIDER,
    isProvider,
    OLLAMA_PROVIDER,
    OPENAI_PROVIDER,
    PROVIDER_MODELS,
    providerForKey,
    providerStorageKey
  } from './providers';
  import { readItem } from './storage';

  export let settingsClosedAt = 0;
  export let onOpenSettings: () => void;
  /** Tells the page that a provider is ready, as closing Settings does. */
  export let onConnected: () => void;

  const PROVIDER_CHOICES = [
    { value: OPENAI_PROVIDER, label: 'OpenAI' },
    { value: ANTHROPIC_PROVIDER, label: 'Claude' },
    { value: OLLAMA_PROVIDER, label: 'Ollama' }
  ];
  /** Long enough to see the key accepted before the panel closes. */
  const CONFIRMATION_MS = 500;

  let isExpanded = false;
  let provider = OPENAI_PROVIDER;
  let apiKey = '';
  let showApiKey = false;
  let isSaved = false;
  let isSaving = false;
  let saveError = '';
  let bannerEl: HTMLButtonElement | null = null;
  let keyInput: HTMLInputElement | null = null;

  $: needsKey = provider !== OLLAMA_PROVIDER;
  $: keyProvider = providerForKey(apiKey);
  $: isMismatch = needsKey && keyProvider !== null && keyProvider !== provider;
  $: canSave = !isSaving && (!needsKey || Boolean(apiKey.trim()));

  async function toggleExpand() {
    isExpanded = !isExpanded;
    if (isExpanded) {
      await tick();
      keyInput?.focus();
    } else {
      bannerEl?.focus();
    }
  }

  // A Claude key names its owner. Picking the provider for it keeps the key
  // from being sent to the wrong company.
  function handleKeyInput() {
    const owner = providerForKey(apiKey);
    if (owner) provider = owner;
  }

  function store() {
    localStorage.setItem('provider', provider);
    if (!needsKey) return;
    localStorage.setItem(providerStorageKey('apiKey', provider), apiKey.trim());
    // This panel asks for no endpoint, so the key is meant for the provider's own.
    localStorage.removeItem(providerStorageKey('apiEndpoint', provider));
  }

  async function handleSave() {
    if (!canSave) return;
    saveError = '';
    isSaving = true;

    try {
      store();
    } catch {
      saveError = 'Could not save because browser storage is unavailable.';
      isSaving = false;
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, CONFIRMATION_MS));
    isSaved = true;
    isSaving = false;
    apiKey = '';
    onConnected();
    // Hand the user straight to the input so "start writing" is literal.
    document.getElementById('source-editor')?.focus();
  }

  function checkApiKey() {
    // Ollama runs locally without authentication, so onboarding is complete
    // for Ollama users even with an empty key.
    const saved = readItem('provider');
    isSaved =
      saved === OLLAMA_PROVIDER ||
      Boolean(readItem(providerStorageKey('apiKey', saved ?? OPENAI_PROVIDER)));
    if (isProvider(saved)) provider = saved;
    else provider = OPENAI_PROVIDER;
  }

  $: if (settingsClosedAt > 0) checkApiKey();

  onMount(checkApiKey);
</script>

{#if !isSaved}
  <div class="sheet quick-setup" out:slide={{ duration: motionMs('--duration-base') }}>
    <button
      class="banner"
      type="button"
      bind:this={bannerEl}
      on:click={toggleExpand}
      aria-expanded={isExpanded}
      aria-controls="setup-panel"
    >
      <span class="key-icon" aria-hidden="true"><KeyRound size={20} /></span>
      <span class="banner-copy">
        <span class="banner-title">First, connect a model</span>
        <span class="banner-text">
          Bring a key for OpenAI or Claude, or run Ollama on your own computer.
        </span>
      </span>
      <span class="chevron" class:open={isExpanded} aria-hidden="true">
        <ChevronDown size={22} />
      </span>
    </button>

    {#if isExpanded}
      <div id="setup-panel" class="panel" in:slide={{ duration: motionMs('--duration-base') }}>
        <ChoiceField
          name="quick-provider"
          label="Provider"
          value={provider}
          options={PROVIDER_CHOICES}
          onChange={(next) => (provider = next)}
        />

        {#if needsKey}
          <div class="field">
            <label class="field-label" for="quick-api-key">API key</label>
            <div class="input-shell">
              <input
                id="quick-api-key"
                class="input"
                bind:this={keyInput}
                type={showApiKey ? 'text' : 'password'}
                bind:value={apiKey}
                on:input={handleKeyInput}
                placeholder={provider === ANTHROPIC_PROVIDER ? 'sk-ant-...' : 'sk-...'}
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                aria-invalid={Boolean(saveError)}
                aria-describedby="quick-setup-hint"
                on:keydown={(event) => {
                  if (event.key === 'Enter') handleSave();
                }}
              />
              <button
                class="tool"
                type="button"
                on:click={() => (showApiKey = !showApiKey)}
                aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                title={showApiKey ? 'Hide API key' : 'Show API key'}
              >
                {#if showApiKey}
                  <EyeOff size={18} aria-hidden="true" />
                {:else}
                  <Eye size={18} aria-hidden="true" />
                {/if}
              </button>
            </div>
          </div>
        {/if}

        <div class="foot">
          <p
            class="helper"
            class:is-error={saveError}
            class:is-warning={!saveError && isMismatch}
            id="quick-setup-hint"
            role={saveError || isMismatch ? 'alert' : undefined}
          >
            {#if saveError}
              {saveError}
            {:else if isMismatch}
              That looks like a Claude key. Choose Claude so it goes to Anthropic.
            {:else if needsKey}
              Your key stays in this browser. Only the provider you pick ever sees it, or your text.
            {:else}
              No key needed. Starts with {PROVIDER_MODELS[OLLAMA_PROVIDER][0]}; pick another model in
              Settings. Ollama has to allow this page: start it with
              <code>OLLAMA_ORIGINS={window.location.origin}</code>
            {/if}
          </p>

          <div class="buttons">
            <button class="link-button" type="button" on:click={onOpenSettings}>
              Custom endpoint or model
            </button>
            <button class="block is-ink" type="button" on:click={handleSave} disabled={!canSave}>
              <Check size={18} aria-hidden="true" />
              {isSaving ? 'Connected' : needsKey ? 'Save key and start' : 'Use Ollama'}
            </button>
          </div>
        </div>
      </div>
    {/if}
  </div>
{/if}

<style>
  .quick-setup {
    flex-shrink: 0;
    margin-bottom: var(--space-4);
  }

  .banner {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: var(--space-3) var(--sheet-pad);
    border-radius: var(--radius-paper);
    text-align: start;
  }

  .banner:focus-visible {
    outline-offset: -4px;
  }

  .key-icon {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 42px;
    height: 42px;
    border-radius: var(--radius-block);
    background: var(--color-bench);
    transition: transform var(--duration-base) var(--ease-spring);
  }

  .banner:hover .key-icon {
    transform: rotate(-14deg);
  }

  .banner-copy {
    display: grid;
    flex: 1;
    min-width: 0;
  }

  .banner-title {
    font-size: 18px;
    font-stretch: 108%;
    font-weight: 800;
    line-height: 1.3;
  }

  .banner-text {
    color: var(--color-ink-muted);
    line-height: 1.4;
  }

  .chevron {
    display: flex;
    transition: transform var(--duration-base) var(--ease-spring);
  }

  .chevron.open {
    transform: rotate(180deg);
  }

  .panel {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-1) var(--sheet-pad) var(--space-4);
  }

  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3) var(--space-5);
  }

  .helper {
    flex: 1 1 320px;
    max-width: 68ch;
  }

  code {
    font-family: var(--font-ui);
    font-weight: 650;
    overflow-wrap: anywhere;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-5);
  }

  @media (width <= 480px) {
    .buttons {
      flex: 1 1 100%;
      flex-direction: column-reverse;
      align-items: stretch;
    }
  }
</style>
