/**
 * Provider access shared by every workspace mode: reads the saved connection
 * settings and sends one prompt to OpenAI-compatible, Anthropic, or Ollama
 * endpoints, returning the model's text.
 */

import {
  ANTHROPIC_PROVIDER,
  DEFAULT_MODEL,
  DEFAULT_REASONING_EFFORT,
  OLLAMA_PROVIDER,
  OPENAI_PROVIDER,
  PROVIDER_MODELS,
  providerStorageKey
} from './providers';
import { readItem } from './storage';
import { readJsonEvents } from './stream';

const ANTHROPIC_VERSION = '2023-06-01';
// Anthropic rejects browser requests (CORS preflight fails) unless the caller
// opts in. Translatr runs in the browser with a key the user supplies and stores
// locally, which is the case this opt-in exists for.
const ANTHROPIC_BROWSER_ACCESS_HEADER = 'anthropic-dangerous-direct-browser-access';
const DEFAULT_ENDPOINTS = {
  anthropic: 'https://api.anthropic.com/v1/messages',
  ollama: 'http://localhost:11434/api/chat',
  openAi: 'https://api.openai.com/v1/chat/completions'
} as const;

/** Output allowance for a request that does not ask for more. */
const DEFAULT_MAX_OUTPUT_TOKENS = 4096;

// The API rejects a thinking budget below 1,024 tokens.
const ANTHROPIC_THINKING_BUDGETS: Record<string, number> = {
  low: 1024,
  medium: 1024,
  high: 4096,
  xhigh: 8192
};
const ANTHROPIC_DEFAULT_THINKING_BUDGET = ANTHROPIC_THINKING_BUDGETS.medium;

// Adaptive thinking counts toward max_tokens and has no fixed budget, so each
// effort level reserves room for thinking above the answer allowance.
const ANTHROPIC_ADAPTIVE_HEADROOM_TOKENS: Record<string, number> = {
  low: 2048,
  medium: 4096,
  high: 8192,
  xhigh: 16384
};
const ANTHROPIC_DEFAULT_EFFORT = 'medium';
// Matches "claude-opus-4-8", "claude-opus-4-5-20251101", "claude-sonnet-4-20250514", and "claude-fable-5-2".
const ANTHROPIC_MODEL_PATTERN = /^claude-(?:opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d{1,2}))?(?!\d)/;

const OLLAMA_CONTEXT_SIZES: Record<string, number> = {
  low: 4096,
  medium: 16384,
  high: 32768,
  xhigh: 65536
};
const OLLAMA_DEFAULT_CONTEXT_SIZE = OLLAMA_CONTEXT_SIZES.medium;

const EMPTY_RESPONSE_MESSAGE =
  'The model returned an empty response. Try again, or switch models in Settings.';

export interface CompletionResult {
  text: string;
  /** True when the provider stopped because the output token limit was reached. */
  truncated: boolean;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Receives the full text so far each time more of it arrives. */
type TextListener = (textSoFar: string) => void;

export interface ConnectionSettings {
  provider: string;
  model: string;
  apiKey: string;
  /** Empty means the provider's default endpoint. */
  customEndpoint: string;
  reasoningEffort: string;
}

interface CompletionRequest {
  prompt: string;
  signal: AbortSignal;
  maxOutputTokens: number;
  endpoint: string;
  model: string;
  apiKey: string;
  reasoningEffort: string;
  /** Present when the caller wants the text while it is being written. */
  onText: TextListener | null;
}

interface AnthropicResponse {
  content?: Array<{ type?: string; text?: unknown } | null>;
  stop_reason?: string;
}

interface OllamaResponse {
  message?: { content?: unknown };
  done_reason?: string;
  error?: unknown;
}

interface OpenAiResponse {
  choices?: Array<{ message?: { content?: unknown }; finish_reason?: string }>;
}

interface StreamError {
  error?: { message?: unknown };
}

interface OpenAiStreamEvent extends StreamError {
  choices?: Array<{ delta?: { content?: unknown }; finish_reason?: string | null }>;
}

interface AnthropicStreamEvent extends StreamError {
  delta?: { type?: string; text?: unknown; stop_reason?: string | null };
}

/** What one stream event contributes to the result. */
interface StreamStep {
  text: string;
  truncated: boolean;
  /** Set when the provider reports a failure after the stream has started. */
  error: string;
}

export function getProvider(): string {
  return readItem('provider') || OPENAI_PROVIDER;
}

function readProviderItem(field: Parameters<typeof providerStorageKey>[0]): string | null {
  return readItem(providerStorageKey(field, getProvider()));
}

export function getModel(): string {
  const fallback = PROVIDER_MODELS[getProvider()]?.[0] ?? DEFAULT_MODEL;
  if (readProviderItem('useCustomModel') === 'true') {
    return readProviderItem('customModel') || fallback;
  }
  return readProviderItem('model') || fallback;
}

/** Ollama runs locally without authentication; only hosted providers need a key. */
export function hasCredentials(): boolean {
  return getProvider() === OLLAMA_PROVIDER || Boolean(readProviderItem('apiKey'));
}

function getEndpoint({ provider, customEndpoint }: ConnectionSettings): string {
  // Anthropic has no endpoint field in Settings, so a stored custom endpoint
  // never applies to it; honoring one would send the Anthropic key elsewhere.
  if (provider === ANTHROPIC_PROVIDER) {
    return DEFAULT_ENDPOINTS.anthropic;
  }
  if (provider === OLLAMA_PROVIDER) {
    return customEndpoint || DEFAULT_ENDPOINTS.ollama;
  }
  return customEndpoint || DEFAULT_ENDPOINTS.openAi;
}

export function timeoutMessage(subject: string): string {
  return `${subject} timed out. The text may be too long or the model is slow to respond. Try shorter text or a faster model.`;
}

export function truncatedMessage(subject: string): string {
  return `${subject} may be incomplete: the response reached the token limit. Try a shorter passage.`;
}

/** Chromium says "Failed to fetch", Firefox "NetworkError when attempting to fetch", Safari "Load failed". */
function isNetworkFailure(err: TypeError): boolean {
  return /fetch|load failed|network/i.test(err.message);
}

/**
 * Turns a failed request into a message the user can act on. `subject` names
 * the work in progress ("Translation", "Proofreading") for generic failures,
 * and `provider` lets a network failure name the likely local cause.
 */
export function formatApiError(err: unknown, subject: string, provider?: string): string {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return `${subject} cancelled.`;
  }
  const message = err instanceof Error ? err.message : `${subject} failed.`;
  if (err instanceof TypeError && isNetworkFailure(err)) {
    // Browsers report a stopped server and a blocked origin identically, so name both.
    if (provider === OLLAMA_PROVIDER) {
      return `Could not reach Ollama. Check that it is running, and that OLLAMA_ORIGINS allows ${window.location.origin}.`;
    }
    return 'Network error. Check your internet connection and try again.';
  }
  if (err instanceof ApiError) {
    const { status } = err;
    if (status === 401) return 'Invalid API key. Check your key in Settings.';
    if (status === 403) return 'Access denied. Your API key may lack permission for this model.';
    if (status === 404) return 'Endpoint not found. Verify your API configuration in Settings.';
    if (status === 429) return 'Rate limited. Wait a moment and try again.';
    if (status >= 500) return 'Server error. The API service may be experiencing issues. Try again.';
  }
  if (message.includes('timed out') || message.includes('timeout')) {
    return timeoutMessage(subject);
  }
  return message;
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function assertNonEmptyResponse(text: string): void {
  if (!text.trim()) {
    throw new Error(EMPTY_RESPONSE_MESSAGE);
  }
}

async function postJson(
  request: CompletionRequest,
  headers: Record<string, string>,
  body: Record<string, unknown>
): Promise<Response> {
  return fetch(request.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: request.signal
  });
}

async function readApiError(response: Response): Promise<ApiError> {
  const errorData = await response.json().catch(() => ({}));
  return new ApiError(errorData.error?.message || `API error: ${response.status}`, response.status);
}

/**
 * True when the body arrives in pieces. Some OpenAI-compatible servers ignore
 * `stream` and answer with one ordinary JSON object.
 */
function isStreaming(request: CompletionRequest, response: Response): boolean {
  const contentType = response.headers.get('content-type') ?? '';
  return request.onText !== null && response.body !== null && !contentType.includes('application/json');
}

async function readStream<Event>(
  request: CompletionRequest,
  response: Response,
  toStep: (event: Event) => StreamStep
): Promise<CompletionResult> {
  let text = '';
  let truncated = false;
  if (response.body) {
    for await (const event of readJsonEvents(response.body)) {
      const step = toStep(event as Event);
      if (step.error) throw new Error(step.error);
      truncated ||= step.truncated;
      if (step.text) {
        text += step.text;
        request.onText?.(text);
      }
    }
  }
  assertNonEmptyResponse(text);
  return { text, truncated };
}

interface AnthropicModelTraits {
  /** Claude 4.6 and later take adaptive thinking; 4.7 and later reject a manual budget. */
  adaptiveThinking: boolean;
  /** The `xhigh` effort level exists from Claude 4.7 on. */
  supportsXhigh: boolean;
}

/**
 * Derives thinking support from the model name. Names that do not follow the
 * Claude naming scheme (custom or proxied models) keep the manual budget.
 */
function getAnthropicModelTraits(model: string): AnthropicModelTraits {
  const match = ANTHROPIC_MODEL_PATTERN.exec(model);
  if (!match) return { adaptiveThinking: false, supportsXhigh: false };

  const major = Number(match[1]);
  const minor = Number(match[2] ?? 0);
  const isAtLeast = (wantedMajor: number, wantedMinor: number) =>
    major > wantedMajor || (major === wantedMajor && minor >= wantedMinor);
  return { adaptiveThinking: isAtLeast(4, 6), supportsXhigh: isAtLeast(4, 7) };
}

async function requestAnthropic(request: CompletionRequest): Promise<CompletionResult> {
  const body: Record<string, unknown> = {
    model: request.model,
    messages: [{ role: 'user', content: request.prompt }]
  };
  const traits = getAnthropicModelTraits(request.model);

  if (request.reasoningEffort === 'none') {
    body.max_tokens = request.maxOutputTokens;
  } else if (traits.adaptiveThinking) {
    const level =
      ANTHROPIC_ADAPTIVE_HEADROOM_TOKENS[request.reasoningEffort] === undefined
        ? ANTHROPIC_DEFAULT_EFFORT
        : request.reasoningEffort;
    body.thinking = { type: 'adaptive' };
    // Models before 4.7 have no xhigh level; max is the nearest one above high.
    body.output_config = { effort: level === 'xhigh' && !traits.supportsXhigh ? 'max' : level };
    body.max_tokens = request.maxOutputTokens + ANTHROPIC_ADAPTIVE_HEADROOM_TOKENS[level];
  } else {
    const budgetTokens =
      ANTHROPIC_THINKING_BUDGETS[request.reasoningEffort] ?? ANTHROPIC_DEFAULT_THINKING_BUDGET;
    body.thinking = { type: 'enabled', budget_tokens: budgetTokens };
    // The API rejects max_tokens <= budget_tokens; size the response
    // allowance above the thinking budget so extended thinking succeeds.
    body.max_tokens = budgetTokens + request.maxOutputTokens;
  }

  if (request.onText) body.stream = true;

  const response = await postJson(
    request,
    {
      'x-api-key': request.apiKey,
      'anthropic-version': ANTHROPIC_VERSION,
      [ANTHROPIC_BROWSER_ACCESS_HEADER]: 'true'
    },
    body
  );
  if (!response.ok) throw await readApiError(response);

  if (isStreaming(request, response)) {
    return readStream<AnthropicStreamEvent>(request, response, ({ delta, error }) => ({
      text: delta?.type === 'text_delta' ? asText(delta.text) : '',
      truncated: delta?.stop_reason === 'max_tokens',
      error: asText(error?.message)
    }));
  }

  const data: AnthropicResponse = await response.json();
  // With extended thinking the content array leads with a thinking block;
  // extract the first text block rather than assuming index 0.
  const blocks = Array.isArray(data.content) ? data.content : [];
  const text = asText(blocks.find((block) => block?.type === 'text')?.text);
  assertNonEmptyResponse(text);
  return { text, truncated: data.stop_reason === 'max_tokens' };
}

async function requestOllama(request: CompletionRequest): Promise<CompletionResult> {
  const body: Record<string, unknown> = {
    model: request.model,
    messages: [{ role: 'user', content: request.prompt }],
    stream: request.onText !== null
  };

  if (request.reasoningEffort !== 'none') {
    body.options = {
      num_ctx: OLLAMA_CONTEXT_SIZES[request.reasoningEffort] ?? OLLAMA_DEFAULT_CONTEXT_SIZE
    };
  }

  const response = await postJson(request, {}, body);
  if (!response.ok) {
    throw new ApiError(`Ollama error: ${response.status}`, response.status);
  }

  if (isStreaming(request, response)) {
    return readStream<OllamaResponse>(request, response, ({ message, done_reason, error }) => ({
      text: asText(message?.content),
      truncated: done_reason === 'length',
      error: asText(error)
    }));
  }

  const data: OllamaResponse = await response.json();
  const text = asText(data.message?.content);
  assertNonEmptyResponse(text);
  return { text, truncated: data.done_reason === 'length' };
}

async function requestOpenAi(request: CompletionRequest): Promise<CompletionResult> {
  const body: Record<string, unknown> = {
    model: request.model,
    messages: [{ role: 'user', content: request.prompt }]
  };

  if (request.reasoningEffort === 'none') {
    body.max_tokens = request.maxOutputTokens;
  } else {
    // Reasoning models reject max_tokens and budget their own output.
    body.reasoning_effort = request.reasoningEffort;
  }

  if (request.onText) body.stream = true;

  const response = await postJson(request, { Authorization: `Bearer ${request.apiKey}` }, body);
  if (!response.ok) throw await readApiError(response);

  if (isStreaming(request, response)) {
    return readStream<OpenAiStreamEvent>(request, response, ({ choices, error }) => ({
      text: asText(choices?.[0]?.delta?.content),
      truncated: choices?.[0]?.finish_reason === 'length',
      error: asText(error?.message)
    }));
  }

  const data: OpenAiResponse = await response.json();
  const choice = data.choices?.[0];
  const text = asText(choice?.message?.content);
  assertNonEmptyResponse(text);
  return { text, truncated: choice?.finish_reason === 'length' };
}

/** The connection saved in this browser. */
function readConnection(): ConnectionSettings {
  return {
    provider: getProvider(),
    model: getModel(),
    apiKey: readProviderItem('apiKey') ?? '',
    customEndpoint: readProviderItem('apiEndpoint') ?? '',
    reasoningEffort: readItem('reasoningEffort') || DEFAULT_REASONING_EFFORT
  };
}

function send(provider: string, request: CompletionRequest): Promise<CompletionResult> {
  if (provider === ANTHROPIC_PROVIDER) return requestAnthropic(request);
  if (provider === OLLAMA_PROVIDER) return requestOllama(request);
  return requestOpenAi(request);
}

/** Some accounts and servers refuse streaming for a model but answer the same request whole. */
function isStreamingRefusal(err: unknown): boolean {
  return err instanceof ApiError && err.status === 400 && /stream/i.test(err.message);
}

/**
 * Sends one prompt to the configured provider. Rejects with `ApiError` for
 * HTTP failures, with a plain `Error` for an empty response, and with the
 * platform's `AbortError` when `signal` aborts. With `onText`, the text is
 * reported while the model writes it.
 */
export async function requestCompletion(
  prompt: string,
  signal: AbortSignal,
  maxOutputTokens: number = DEFAULT_MAX_OUTPUT_TOKENS,
  onText: TextListener | null = null,
  connection: ConnectionSettings = readConnection()
): Promise<CompletionResult> {
  const request: CompletionRequest = {
    prompt,
    signal,
    maxOutputTokens,
    endpoint: getEndpoint(connection),
    model: connection.model,
    apiKey: connection.apiKey,
    reasoningEffort: connection.reasoningEffort,
    onText
  };

  try {
    return await send(connection.provider, request);
  } catch (err) {
    if (onText && isStreamingRefusal(err)) {
      return send(connection.provider, { ...request, onText: null });
    }
    throw err;
  }
}

/** Proves a connection works by asking for one word. Rejects exactly as a real request would. */
export async function testConnection(
  connection: ConnectionSettings,
  signal: AbortSignal
): Promise<void> {
  await requestCompletion(
    'Reply with the single word OK.',
    signal,
    DEFAULT_MAX_OUTPUT_TOKENS,
    null,
    connection
  );
}
