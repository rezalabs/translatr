<script lang="ts">
  import {
    Brain,
    Check,
    ChevronDown,
    Code,
    ExternalLink,
    Eye,
    EyeOff,
    Globe,
    Heart,
    Keyboard,
    Lock,
    PlugZap,
    Server,
    Trash2,
    X
  } from '@lucide/svelte';
  import ChoiceField from './ChoiceField.svelte';
  import ConfirmModal from './ConfirmModal.svelte';
  import { display, resetDisplay, setDisplay } from './display';
  import { formatApiError, testConnection } from './llm';
  import Overlay from './Overlay.svelte';
  import {
    ANTHROPIC_PROVIDER,
    DEFAULT_MODEL,
    DEFAULT_REASONING_EFFORT,
    isProvider,
    PROVIDER_FIELDS,
    OLLAMA_PROVIDER,
    OPENAI_PROVIDER,
    PROVIDER_MODELS,
    providerStorageKey
  } from './providers';
  import { readItem } from './storage';
  import SwitchField from './SwitchField.svelte';

  export let isOpen: boolean;
  export let onClose: () => void;
  export let onOpenShortcuts: () => void;

  const REASONING_LEVELS: readonly string[] = ['none', 'low', 'medium', 'high', 'xhigh'];
  /** A connection that cannot say one word in this long is not usable. */
  const TEST_TIMEOUT_MS = 30_000;

  const THEME_OPTIONS = [
    { value: 'system', label: 'Match system' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' }
  ] as const;
  const TEXT_SIZE_OPTIONS = [
    { value: 'small', label: 'Small' },
    { value: 'medium', label: 'Medium' },
    { value: 'large', label: 'Large' },
    { value: 'huge', label: 'Huge' }
  ] as const;
  const MOTION_OPTIONS = [
    { value: 'system', label: 'Match system' },
    { value: 'reduced', label: 'Keep it still' }
  ] as const;

  let showApiKey = false;
  let apiKey = '';
  let provider = OPENAI_PROVIDER;
  let model = DEFAULT_MODEL;
  let customModel = '';
  let useCustomModel = false;
  let apiEndpoint = '';
  let reasoningEffort = DEFAULT_REASONING_EFFORT;

  let autoDetect = true;
  let autoCopy = false;
  let preserveFormatting = true;
  let streamResults = true;

  let showClearConfirm = false;
  let saveError = '';
  let statusMessage = '';

  type TestState = { kind: 'idle' | 'running' | 'passed' } | { kind: 'failed'; message: string };
  let test: TestState = { kind: 'idle' };
  let testController: AbortController | null = null;

  // Validate at the boundary where values are saved, with actionable messages,
  // so a mis-typed endpoint fails here instead of as a cryptic network error.
  $: trimmedEndpoint = apiEndpoint.trim();
  $: endpointFormatError =
    trimmedEndpoint && !/^https?:\/\//i.test(trimmedEndpoint)
      ? 'Endpoint must start with http:// or https://.'
      : '';
  $: endpointMixedContentWarning =
    trimmedEndpoint &&
    /^http:\/\//i.test(trimmedEndpoint) &&
    !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(trimmedEndpoint) &&
    window.location.protocol === 'https:'
      ? 'Browsers block http:// requests from a secure page. Use https:// or a localhost URL.'
      : '';
  $: customModelError =
    useCustomModel && !customModel.trim() ? 'Enter a model name, or switch back to Preset.' : '';
  $: hasValidationErrors = Boolean(endpointFormatError || customModelError);
  $: availableModels = PROVIDER_MODELS[provider];
  $: canTest =
    !hasValidationErrors &&
    test.kind !== 'running' &&
    (provider === OLLAMA_PROVIDER || Boolean(apiKey.trim()));
  // A verdict only holds for the values it was reached with.
  $: resetTest(apiKey, provider, model, customModel, useCustomModel, apiEndpoint, reasoningEffort);

  /** One provider's connection, as the fields show it. */
  interface Profile {
    apiKey: string;
    apiEndpoint: string;
    model: string;
    customModel: string;
    useCustomModel: boolean;
  }

  /** Edits to providers switched away from, kept until the drawer is saved or closed. */
  let drafts: Record<string, Profile> = {};

  function readProfile(name: string): Profile {
    const read = (field: keyof Profile) => readItem(providerStorageKey(field, name)) ?? '';
    const isCustom = read('useCustomModel') === 'true';
    const saved = read('model');
    const models = PROVIDER_MODELS[name];
    return {
      apiKey: read('apiKey'),
      apiEndpoint: read('apiEndpoint'),
      model: saved && (isCustom || models.includes(saved)) ? saved : models[0],
      customModel: read('customModel'),
      useCustomModel: isCustom
    };
  }

  function showProfile(profile: Profile) {
    ({ apiKey, apiEndpoint, model, customModel, useCustomModel } = profile);
  }

  function currentProfile(): Profile {
    return { apiKey, apiEndpoint, model, customModel, useCustomModel };
  }

  function writeProfile(name: string, profile: Profile) {
    for (const field of PROVIDER_FIELDS) {
      const value = String(profile[field]).trim();
      if (value) localStorage.setItem(providerStorageKey(field, name), value);
      else localStorage.removeItem(providerStorageKey(field, name));
    }
  }

  function loadSettings() {
    const savedProvider = readItem('provider');
    provider = isProvider(savedProvider) ? savedProvider : OPENAI_PROVIDER;
    drafts = {};
    showProfile(readProfile(provider));
    reasoningEffort = readItem('reasoningEffort') || DEFAULT_REASONING_EFFORT;
    autoDetect = readItem('autoDetect') !== 'false';
    autoCopy = readItem('autoCopy') === 'true';
    preserveFormatting = readItem('preserveFormatting') !== 'false';
    streamResults = readItem('streamResults') !== 'false';

    if (!REASONING_LEVELS.includes(reasoningEffort)) {
      reasoningEffort = DEFAULT_REASONING_EFFORT;
    }
  }

  function saveSettings() {
    localStorage.setItem('provider', provider);
    for (const [name, profile] of Object.entries({ ...drafts, [provider]: currentProfile() })) {
      writeProfile(name, profile);
    }
    localStorage.setItem('reasoningEffort', reasoningEffort);
    localStorage.setItem('autoDetect', String(autoDetect));
    localStorage.setItem('autoCopy', String(autoCopy));
    localStorage.setItem('preserveFormatting', String(preserveFormatting));
    localStorage.setItem('streamResults', String(streamResults));
  }

  function handleSave() {
    if (hasValidationErrors) return;
    saveError = '';
    try {
      saveSettings();
    } catch {
      saveError = 'Could not save settings because browser storage is unavailable.';
      return;
    }
    onClose();
  }

  function handleClearSettings() {
    try {
      localStorage.removeItem('provider');
      for (const name of Object.keys(PROVIDER_MODELS)) {
        for (const field of PROVIDER_FIELDS) localStorage.removeItem(providerStorageKey(field, name));
      }
      localStorage.removeItem('reasoningEffort');
      localStorage.removeItem('autoDetect');
      localStorage.removeItem('autoCopy');
      localStorage.removeItem('preserveFormatting');
      localStorage.removeItem('streamResults');
    } catch {
      saveError = 'Could not clear settings because browser storage is unavailable.';
      return;
    }

    apiKey = '';
    provider = OPENAI_PROVIDER;
    model = DEFAULT_MODEL;
    customModel = '';
    useCustomModel = false;
    apiEndpoint = '';
    drafts = {};
    reasoningEffort = DEFAULT_REASONING_EFFORT;
    autoDetect = true;
    autoCopy = false;
    preserveFormatting = true;
    streamResults = true;
    resetDisplay();
    saveError = '';
    statusMessage = 'All settings cleared.';
  }

  function resetTest(..._values: unknown[]) {
    testController?.abort();
    testController = null;
    test = { kind: 'idle' };
  }

  // Tries the values on screen, saved or not, with one real request.
  async function handleTest() {
    const controller = new AbortController();
    testController = controller;
    test = { kind: 'running' };
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, TEST_TIMEOUT_MS);

    try {
      await testConnection(
        {
          provider,
          model: useCustomModel ? customModel.trim() : model,
          apiKey: apiKey.trim(),
          customEndpoint: trimmedEndpoint,
          reasoningEffort
        },
        controller.signal
      );
      if (testController === controller) test = { kind: 'passed' };
    } catch (err) {
      if (testController !== controller) return;
      test = {
        kind: 'failed',
        message: timedOut
          ? 'No answer within 30 seconds. The model may be loading or overloaded. Try again.'
          : formatApiError(err, 'Connection test', provider)
      };
    } finally {
      clearTimeout(timer);
    }
  }

  // Each provider brings its own key, endpoint, and model, so nothing typed for
  // one can be sent to another.
  function handleProviderSelectChange(event: Event) {
    const next = (event.target as HTMLSelectElement).value;
    if (next === provider) return;
    drafts = { ...drafts, [provider]: currentProfile() };
    showProfile(drafts[next] ?? readProfile(next));
    provider = next;
    showApiKey = false;
  }

  let wasOpen = false;

  function syncOpen(open: boolean) {
    if (open === wasOpen) return;
    wasOpen = open;
    saveError = '';
    statusMessage = '';
    if (open) {
      // Reload saved values on every open so edits abandoned last time are
      // never shown as if they had been saved.
      loadSettings();
    } else {
      showApiKey = false;
      showClearConfirm = false;
      resetTest();
    }
  }
  $: syncOpen(isOpen);
</script>

<Overlay {isOpen} {onClose} labelledBy="settings-title" placement="drawer">
  <div class="top">
    <h2 id="settings-title">Settings</h2>
    <button class="tool" type="button" on:click={onClose} aria-label="Close settings">
      <X size={20} aria-hidden="true" />
    </button>
  </div>

  <div class="content">
    <section aria-labelledby="settings-connection">
      <h3 id="settings-connection">Connection</h3>

      <div class="field">
        <label class="field-label" for="provider-select">Provider</label>
        <div class="input-shell">
          <select
            id="provider-select"
            class="input"
            value={provider}
            on:change={handleProviderSelectChange}
          >
            <option>{OPENAI_PROVIDER}</option>
            <option>{ANTHROPIC_PROVIDER}</option>
            <option>{OLLAMA_PROVIDER}</option>
          </select>
          <span class="chevron" aria-hidden="true"><ChevronDown size={18} /></span>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="settings-api-key">API key</label>
        <div class="input-shell">
          <input
            id="settings-api-key"
            class="input"
            type={showApiKey ? 'text' : 'password'}
            bind:value={apiKey}
            placeholder={provider === ANTHROPIC_PROVIDER ? 'sk-ant-...' : 'sk-...'}
            autocomplete="off"
            spellcheck="false"
            aria-describedby="settings-key-help"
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
        <p class="helper" id="settings-key-help">
          {provider === OLLAMA_PROVIDER
            ? 'Ollama does not need one.'
            : 'Stays in this browser. Only the provider you choose ever sees it.'}
        </p>
      </div>

      <div class="field">
        <ChoiceField
          name="model-source"
          label="Model"
          value={useCustomModel ? 'custom' : 'preset'}
          options={[
            { value: 'preset', label: 'From the list' },
            { value: 'custom', label: 'By name' }
          ]}
          onChange={(next) => (useCustomModel = next === 'custom')}
        />
        {#if useCustomModel}
          <input
            id="custom-model"
            class="input"
            type="text"
            bind:value={customModel}
            placeholder="e.g., gpt-4.1-nano, llama3.3"
            autocomplete="off"
            spellcheck="false"
            aria-label="Model name"
            aria-invalid={Boolean(customModelError)}
            aria-describedby="custom-model-help"
          />
          <p
            id="custom-model-help"
            class="helper"
            class:is-error={customModelError}
            role={customModelError ? 'alert' : undefined}
          >
            {customModelError || 'Any model name your provider supports.'}
          </p>
        {:else}
          <div class="input-shell">
            <select class="input" bind:value={model} aria-label="Model">
              {#each availableModels as modelName}
                <option value={modelName}>{modelName}</option>
              {/each}
            </select>
            <span class="chevron" aria-hidden="true"><ChevronDown size={18} /></span>
          </div>
        {/if}
      </div>

      <div class="field">
        <label class="field-label with-icon" for="reasoning">
          <Brain size={16} aria-hidden="true" />
          Reasoning
        </label>
        <div class="input-shell">
          <select id="reasoning" class="input" bind:value={reasoningEffort} aria-describedby="reasoning-help">
            <option value="none">None: fastest</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High: most thorough</option>
            <option value="xhigh">Extra high: maximum depth</option>
          </select>
          <span class="chevron" aria-hidden="true"><ChevronDown size={18} /></span>
        </div>
        <p class="helper" id="reasoning-help">
          How long the model thinks first, for models that support it.
        </p>
      </div>

      {#if provider !== ANTHROPIC_PROVIDER}
        <div class="field">
          <label class="field-label" for="api-endpoint">Custom API endpoint</label>
          <input
            id="api-endpoint"
            class="input"
            type="url"
            inputmode="url"
            bind:value={apiEndpoint}
            placeholder={provider === OLLAMA_PROVIDER
              ? 'http://localhost:11434/api/chat'
              : 'https://api.openai.com/v1/chat/completions'}
            autocomplete="off"
            spellcheck="false"
            aria-invalid={Boolean(endpointFormatError)}
            aria-describedby={endpointFormatError ? 'endpoint-error' : 'endpoint-help'}
          />
          {#if endpointFormatError}
            <p class="helper is-error" id="endpoint-error" role="alert">{endpointFormatError}</p>
          {:else if endpointMixedContentWarning}
            <p class="helper is-warning" id="endpoint-help" role="alert">{endpointMixedContentWarning}</p>
          {:else}
            <p class="helper" id="endpoint-help">
              {provider === OLLAMA_PROVIDER
                ? 'Only if Ollama runs on another host or port.'
                : 'Only for services like LM Studio, Together AI, or Groq.'}
            </p>
          {/if}
        </div>
      {/if}

      <div class="test">
        <button
          class="block"
          class:is-done={test.kind === 'passed'}
          type="button"
          on:click={handleTest}
          disabled={!canTest}
        >
          {#if test.kind === 'passed'}
            <Check size={18} aria-hidden="true" />
            It works
          {:else}
            <PlugZap size={18} aria-hidden="true" />
            {test.kind === 'running' ? 'Testing…' : 'Test connection'}
          {/if}
        </button>
        <p class="helper" class:is-error={test.kind === 'failed'} role="status">
          {#if test.kind === 'failed'}
            {test.message}
          {:else if test.kind === 'passed'}
            The model answered. Save to start using it.
          {:else}
            Sends one tiny request, which your provider may bill.
          {/if}
        </p>
      </div>
    </section>

    <section aria-labelledby="settings-preferences">
      <h3 id="settings-preferences">Results</h3>
      <SwitchField
        label="Auto-detect source language"
        helper="Let the model work out what you pasted."
        bind:checked={autoDetect}
      />
      <SwitchField
        label="Show results as they are written"
        helper="Words appear as soon as the model sends them."
        bind:checked={streamResults}
      />
      <SwitchField
        label="Auto-copy results"
        helper="Put each finished result on your clipboard."
        bind:checked={autoCopy}
      />
      <SwitchField
        label="Preserve formatting"
        helper="Keep line breaks, spacing, and structure in the translation."
        bind:checked={preserveFormatting}
      />
    </section>

    <section aria-labelledby="settings-display">
      <h3 id="settings-display">Display</h3>
      <p class="helper lead">These change right away.</p>
      <div class="display-fields">
        <ChoiceField
          name="theme"
          label="Theme"
          value={$display.theme}
          options={THEME_OPTIONS}
          onChange={(theme) => setDisplay({ theme })}
        />
        <ChoiceField
          name="text-size"
          label="Text size on the sheets"
          value={$display.textSize}
          options={TEXT_SIZE_OPTIONS}
          onChange={(textSize) => setDisplay({ textSize })}
        />
        <ChoiceField
          name="motion"
          label="Movement"
          value={$display.motion}
          options={MOTION_OPTIONS}
          onChange={(motion) => setDisplay({ motion })}
        />
      </div>
    </section>

    <section aria-labelledby="settings-about">
      <h3 id="settings-about">About</h3>

      <button class="about" type="button" on:click={onOpenShortcuts}>
        <span class="about-icon" aria-hidden="true"><Keyboard size={18} /></span>
        <span class="about-copy">
          <span class="about-title">Keyboard shortcuts</span>
          <span class="helper">Everything you can do without the mouse.</span>
        </span>
      </button>

      <a
        class="about"
        href="https://github.com/rezalabs/translatr"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span class="about-icon" aria-hidden="true"><Code size={18} /></span>
        <span class="about-copy">
          <span class="about-title">View on GitHub</span>
          <span class="helper">Source code and documentation.</span>
        </span>
        <span class="external" aria-hidden="true"><ExternalLink size={15} /></span>
      </a>

      <div class="about">
        <span class="about-icon" aria-hidden="true"><Server size={18} /></span>
        <span class="about-copy">
          <span class="about-title">Self-hostable</span>
          <span class="helper">Run it on your own server, or fully offline with a local model.</span>
        </span>
      </div>

      <div class="about">
        <span class="about-icon" aria-hidden="true"><Globe size={18} /></span>
        <span class="about-copy">
          <span class="about-title">Client-side only</span>
          <span class="helper">The interface runs entirely in your browser. No backend.</span>
        </span>
      </div>

      <div class="about">
        <span class="about-icon" aria-hidden="true"><Lock size={18} /></span>
        <span class="about-copy">
          <span class="about-title">Privacy first</span>
          <span class="helper">
            Your text and key go only to the provider you choose. No analytics or third-party sharing.
          </span>
        </span>
      </div>
    </section>

    <section aria-labelledby="settings-support">
      <h3 id="settings-support">Support</h3>

      <a class="about" href="https://ko-fi.com/rezalabs" target="_blank" rel="noopener noreferrer">
        <span class="about-icon" aria-hidden="true"><Heart size={18} /></span>
        <span class="about-copy">
          <span class="about-title">Ko-fi</span>
          <span class="helper">Buy us a coffee on Ko-fi.</span>
        </span>
        <span class="external" aria-hidden="true"><ExternalLink size={15} /></span>
      </a>

      <p class="imprint">
        <span>&copy; RezaLabs</span>
        <a href="https://rezalabs.com" target="_blank" rel="noopener noreferrer">rezalabs.com</a>
      </p>
    </section>
  </div>

  <div class="foot">
    <p class="helper" class:is-error={saveError} role="status">{saveError || statusMessage}</p>
    <div class="foot-actions">
      <button class="block is-danger" type="button" on:click={() => (showClearConfirm = true)}>
        <Trash2 size={18} aria-hidden="true" />
        Clear settings
      </button>
      <button class="block is-ink" type="button" on:click={handleSave} disabled={hasValidationErrors}>
        <Check size={18} aria-hidden="true" />
        Save changes
      </button>
    </div>
  </div>
</Overlay>

<ConfirmModal
  bind:isOpen={showClearConfirm}
  title="Clear all settings?"
  message="This removes your API keys, provider, models, and preferences from this browser. Your current text, language pair, mode, writing options, notes, and history stay. You cannot undo this."
  confirmText="Clear all settings"
  cancelText="Keep settings"
  onConfirm={handleClearSettings}
  type="danger"
/>

<style>
  .top {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-4) var(--space-4) var(--space-2) var(--space-6);
  }

  h2 {
    font-size: 25px;
    font-stretch: 112%;
    font-weight: 800;
  }

  .content {
    flex: 1;
    min-height: 0;
    padding: 0 var(--space-6);
    overflow-y: auto;
  }

  section {
    padding-block: var(--space-4) var(--space-6);
  }

  section + section {
    border-top: var(--rule) solid var(--color-line);
  }

  h3 {
    margin-bottom: var(--space-3);
    font-size: 18px;
    font-weight: 800;
  }

  .field {
    margin-bottom: var(--space-4);
  }

  .with-icon {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .test {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }

  .lead {
    margin: calc(-1 * var(--space-2)) 0 var(--space-3);
  }

  .display-fields {
    display: grid;
    gap: var(--space-4);
  }

  .about {
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    width: calc(100% + 2 * var(--space-2));
    margin-inline: calc(-1 * var(--space-2));
    padding: var(--space-2);
    border-radius: var(--radius-block);
    color: inherit;
    text-align: start;
    text-decoration: none;
  }

  a.about,
  button.about {
    transition: background-color var(--duration-fast) var(--ease-out);
  }

  a.about:hover,
  button.about:hover {
    background: var(--color-paper-hover);
  }

  .about-icon {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: var(--radius-block);
    background: var(--color-stock);
    color: var(--color-mode-strong);
  }

  .about-copy {
    display: grid;
    flex: 1;
    min-width: 0;
  }

  .about-title {
    font-weight: 650;
  }

  .external {
    display: flex;
    margin-top: 5px;
    color: var(--color-ink-muted);
  }

  .imprint {
    display: flex;
    justify-content: space-between;
    margin-top: var(--space-4);
    color: var(--color-ink-muted);
  }

  .foot {
    flex-shrink: 0;
    padding: var(--space-3) var(--space-6) calc(var(--space-3) + env(safe-area-inset-bottom));
    border-top: var(--rule) solid var(--color-line);
  }

  .foot > .helper:not(:empty) {
    margin-bottom: var(--space-2);
  }

  .foot-actions {
    display: flex;
    gap: var(--space-3);
  }

  .foot-actions .block {
    flex: 1;
  }

  @media (width <= 480px) {
    .content,
    .foot {
      padding-inline: var(--space-4);
    }

    .top {
      padding-left: var(--space-4);
    }

    .foot-actions .block {
      padding-inline: var(--space-2);
      font-stretch: 90%;
    }
  }
</style>
