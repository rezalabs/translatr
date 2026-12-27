/**
 * The providers Translatr can talk to and the model presets offered for each.
 * Shared by the request code, Quick Setup, and the Settings drawer.
 */

export const OPENAI_PROVIDER = 'OpenAI Compatible';
export const ANTHROPIC_PROVIDER = 'Anthropic';
export const OLLAMA_PROVIDER = 'Local (Ollama)';

export const PROVIDER_MODELS: Readonly<Record<string, readonly string[]>> = {
  [OPENAI_PROVIDER]: ['gpt-5.5', 'gpt-5.4', 'gpt-5.4-mini'],
  [ANTHROPIC_PROVIDER]: ['claude-opus-4-8', 'claude-sonnet-4-6', 'claude-haiku-4-5'],
  [OLLAMA_PROVIDER]: ['llama3.2', 'llama3.1', 'mistral', 'qwen2.5', 'deepseek-r1']
};

export const DEFAULT_MODEL = PROVIDER_MODELS[OPENAI_PROVIDER][0];

export const DEFAULT_REASONING_EFFORT = 'medium';

/** Connection settings that belong to one provider and are never shared with another. */
export const PROVIDER_FIELDS = ['apiKey', 'apiEndpoint', 'model', 'customModel', 'useCustomModel'] as const;

/** Where one provider's setting is stored, so a key can only ever be read for its own provider. */
export function providerStorageKey(field: (typeof PROVIDER_FIELDS)[number], provider: string): string {
  return `${field}:${provider}`;
}

export function isProvider(value: string | null): value is string {
  return value !== null && Object.hasOwn(PROVIDER_MODELS, value);
}

/** Anthropic issues keys with their own prefix, so a pasted key can name its provider. */
export function providerForKey(key: string): string | null {
  return key.trim().startsWith('sk-ant-') ? ANTHROPIC_PROVIDER : null;
}
