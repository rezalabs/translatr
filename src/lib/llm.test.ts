import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, formatApiError, hasCredentials, requestCompletion, testConnection } from './llm';
import { PROVIDER_FIELDS } from './providers';

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const OLLAMA_URL = 'http://localhost:11434/api/chat';
const BROWSER_ACCESS_HEADER = 'anthropic-dangerous-direct-browser-access';

const fetchMock = vi.fn<typeof fetch>();

// Connection fields are written flat in these tests and stored under the provider they belong to.
function stubStorage(initial: Record<string, string>): void {
  const provider = initial.provider ?? 'OpenAI Compatible';
  const isOwned = (key: string) => (PROVIDER_FIELDS as readonly string[]).includes(key);
  const store = new Map(
    Object.entries(initial).map(([key, value]) => [isOwned(key) ? `${key}:${provider}` : key, value])
  );
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    }
  });
}

function respondWith(body: unknown, status = 200): void {
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

function lastRequest(): { url: string; headers: Headers; body: Record<string, unknown> } {
  const call = fetchMock.mock.calls.at(-1);
  if (!call) throw new Error('fetch was not called');
  const [input, init] = call;
  const parsed: unknown = JSON.parse(String(init?.body));
  if (typeof parsed !== 'object' || parsed === null) throw new Error('request body is not an object');
  return {
    url: String(input),
    headers: new Headers(init?.headers),
    body: Object.fromEntries(Object.entries(parsed))
  };
}

function run(maxOutputTokens?: number) {
  return requestCompletion('Hello', new AbortController().signal, maxOutputTokens);
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe('Anthropic requests', () => {
  const anthropicSettings = { provider: 'Anthropic', apiKey: 'anthropic-key', model: 'claude-opus-4-8' };
  const anthropicReply = { content: [{ type: 'text', text: 'Bonjour' }], stop_reason: 'end_turn' };

  it('ignores a stored custom endpoint so the key only goes to api.anthropic.com', async () => {
    stubStorage({ ...anthropicSettings, apiEndpoint: 'https://other-host.example/v1/chat' });
    respondWith(anthropicReply);

    await run();

    expect(lastRequest().url).toBe(ANTHROPIC_URL);
  });

  it('sends the key, API version, and the browser access opt-in', async () => {
    stubStorage(anthropicSettings);
    respondWith(anthropicReply);

    await run();

    const { headers } = lastRequest();
    expect(headers.get('x-api-key')).toBe('anthropic-key');
    expect(headers.get('anthropic-version')).toBe('2023-06-01');
    expect(headers.get(BROWSER_ACCESS_HEADER)).toBe('true');
    expect(headers.get('authorization')).toBeNull();
  });

  it('returns the first text block and reports truncation from stop_reason', async () => {
    stubStorage({ ...anthropicSettings, reasoningEffort: 'none' });
    respondWith({
      content: [
        { type: 'thinking', thinking: 'internal' },
        { type: 'text', text: 'Bonjour' }
      ],
      stop_reason: 'max_tokens'
    });

    await expect(run()).resolves.toEqual({ text: 'Bonjour', truncated: true });
  });

  it('uses adaptive thinking with headroom for Claude 4.6 and later', async () => {
    stubStorage({ ...anthropicSettings, reasoningEffort: 'medium' });
    respondWith(anthropicReply);

    await run(1000);

    const { body } = lastRequest();
    expect(body.thinking).toEqual({ type: 'adaptive' });
    expect(body.output_config).toEqual({ effort: 'medium' });
    expect(body.max_tokens).toBe(1000 + 4096);
  });

  it('maps xhigh to max for models before Claude 4.7, and keeps xhigh from 4.7', async () => {
    stubStorage({ ...anthropicSettings, model: 'claude-sonnet-4-6', reasoningEffort: 'xhigh' });
    respondWith(anthropicReply);
    await run();
    expect(lastRequest().body.output_config).toEqual({ effort: 'max' });

    stubStorage({ ...anthropicSettings, model: 'claude-opus-4-7', reasoningEffort: 'xhigh' });
    respondWith(anthropicReply);
    await run();
    expect(lastRequest().body.output_config).toEqual({ effort: 'xhigh' });
  });

  it('uses a manual thinking budget for models before Claude 4.6 and for unrecognized names', async () => {
    for (const model of ['claude-haiku-4-5', 'my-proxied-model']) {
      stubStorage({ ...anthropicSettings, model, reasoningEffort: 'high' });
      respondWith(anthropicReply);

      await run(2000);

      const { body } = lastRequest();
      expect(body.thinking).toEqual({ type: 'enabled', budget_tokens: 4096 });
      expect(body.max_tokens).toBe(4096 + 2000);
    }
  });

  it('sends no thinking settings when reasoning is none', async () => {
    stubStorage({ ...anthropicSettings, reasoningEffort: 'none' });
    respondWith(anthropicReply);

    await run(512);

    const { body } = lastRequest();
    expect(body.thinking).toBeUndefined();
    expect(body.max_tokens).toBe(512);
  });
});

describe('OpenAI compatible requests', () => {
  const openAiReply = { choices: [{ message: { content: 'Hola' }, finish_reason: 'stop' }] };

  it('uses the default endpoint with a bearer key', async () => {
    stubStorage({ apiKey: 'openai-key' });
    respondWith(openAiReply);

    await expect(run()).resolves.toEqual({ text: 'Hola', truncated: false });

    const { url, headers, body } = lastRequest();
    expect(url).toBe(OPENAI_URL);
    expect(headers.get('authorization')).toBe('Bearer openai-key');
    expect(headers.get(BROWSER_ACCESS_HEADER)).toBeNull();
    expect(body.model).toBe('gpt-5.5');
    expect(body.reasoning_effort).toBe('medium');
    expect(body.max_tokens).toBeUndefined();
  });

  it('uses the stored custom endpoint and the custom model name', async () => {
    stubStorage({
      apiKey: 'groq-key',
      apiEndpoint: 'https://api.groq.example/v1/chat/completions',
      useCustomModel: 'true',
      customModel: 'my-model'
    });
    respondWith(openAiReply);

    await run();

    const { url, body } = lastRequest();
    expect(url).toBe('https://api.groq.example/v1/chat/completions');
    expect(body.model).toBe('my-model');
  });

  it('sends max_tokens instead of reasoning_effort when reasoning is none, and flags a length stop', async () => {
    stubStorage({ apiKey: 'openai-key', reasoningEffort: 'none' });
    respondWith({ choices: [{ message: { content: 'Hola' }, finish_reason: 'length' }] });

    await expect(run(300)).resolves.toEqual({ text: 'Hola', truncated: true });

    const { body } = lastRequest();
    expect(body.max_tokens).toBe(300);
    expect(body.reasoning_effort).toBeUndefined();
  });
});

describe('Ollama requests', () => {
  const ollamaSettings = { provider: 'Local (Ollama)', model: 'llama3.2' };

  it('needs no key and posts to the local server by default', async () => {
    stubStorage(ollamaSettings);
    respondWith({ message: { content: 'Ciao' } });

    expect(hasCredentials()).toBe(true);
    await expect(run()).resolves.toEqual({ text: 'Ciao', truncated: false });

    const { url, headers, body } = lastRequest();
    expect(url).toBe(OLLAMA_URL);
    expect(headers.get('authorization')).toBeNull();
    expect(headers.get('x-api-key')).toBeNull();
    expect(body.stream).toBe(false);
    expect(body.options).toEqual({ num_ctx: 16384 });
  });

  it('uses the stored server URL', async () => {
    stubStorage({ ...ollamaSettings, apiEndpoint: 'http://192.0.2.20:11434/api/chat' });
    respondWith({ message: { content: 'Ciao' } });

    await run();

    expect(lastRequest().url).toBe('http://192.0.2.20:11434/api/chat');
  });
});

describe('credentials and errors', () => {
  it('requires a key for hosted providers', () => {
    stubStorage({});
    expect(hasCredentials()).toBe(false);

    stubStorage({ apiKey: 'key' });
    expect(hasCredentials()).toBe(true);
  });

  it('rejects with an ApiError that carries the HTTP status and provider message', async () => {
    stubStorage({ apiKey: 'bad-key' });
    respondWith({ error: { message: 'Incorrect API key' } }, 401);

    const failure = await run().catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 401, message: 'Incorrect API key' });
    expect(formatApiError(failure, 'Translation')).toBe('Invalid API key. Check your key in Settings.');
  });

  it('rejects an empty model response', async () => {
    stubStorage({ apiKey: 'key' });
    respondWith({ choices: [{ message: { content: '   ' } }] });

    await expect(run()).rejects.toThrow('The model returned an empty response');
  });

  it('turns status codes and cancellation into actionable messages', () => {
    expect(formatApiError(new ApiError('x', 429), 'Translation')).toBe(
      'Rate limited. Wait a moment and try again.'
    );
    expect(formatApiError(new ApiError('x', 503), 'Translation')).toContain('Server error');
    expect(formatApiError(new DOMException('stopped', 'AbortError'), 'Proofreading')).toBe(
      'Proofreading cancelled.'
    );
    expect(formatApiError(new TypeError('Failed to fetch'), 'Translation')).toContain('Network error');
  });
});

describe('streaming', () => {
  function streamWith(contentType: string, wire: string): void {
    fetchMock.mockResolvedValue(new Response(wire, { headers: { 'content-type': contentType } }));
  }

  function runStreamed(onText: (text: string) => void) {
    return requestCompletion('Hello', new AbortController().signal, 100, onText);
  }

  it('reports OpenAI text as it grows and flags a length stop', async () => {
    stubStorage({ apiKey: 'key' });
    streamWith(
      'text/event-stream',
      'data: {"choices":[{"delta":{"content":"Ho"}}]}\n\ndata: {"choices":[{"delta":{"content":"la"}}]}\n\ndata: {"choices":[{"delta":{},"finish_reason":"length"}]}\n\ndata: [DONE]\n\n'
    );
    const onText = vi.fn();

    await expect(runStreamed(onText)).resolves.toEqual({ text: 'Hola', truncated: true });

    expect(onText.mock.calls).toEqual([['Ho'], ['Hola']]);
    expect(lastRequest().body.stream).toBe(true);
  });

  it('reads Anthropic text deltas and leaves thinking out', async () => {
    stubStorage({ provider: 'Anthropic', apiKey: 'key', model: 'claude-opus-4-8' });
    streamWith(
      'text/event-stream',
      'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"thinking_delta","thinking":"hm"}}\n\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Bonjour"}}\n\ndata: {"type":"message_delta","delta":{"stop_reason":"max_tokens"}}\n\n'
    );

    await expect(runStreamed(vi.fn())).resolves.toEqual({ text: 'Bonjour', truncated: true });
  });

  it('reads Ollama lines', async () => {
    stubStorage({ provider: 'Local (Ollama)', model: 'llama3.2' });
    streamWith(
      'application/x-ndjson',
      '{"message":{"content":"Ci"}}\n{"message":{"content":"ao"},"done":true,"done_reason":"stop"}\n'
    );

    await expect(runStreamed(vi.fn())).resolves.toEqual({ text: 'Ciao', truncated: false });
    expect(lastRequest().body.stream).toBe(true);
  });

  it('accepts a whole JSON answer from a server that ignores stream', async () => {
    stubStorage({ apiKey: 'key' });
    streamWith('application/json; charset=utf-8', '{"choices":[{"message":{"content":"Hola"}}]}');

    await expect(runStreamed(vi.fn())).resolves.toEqual({ text: 'Hola', truncated: false });
  });

  it('asks again without streaming when the provider refuses to stream', async () => {
    stubStorage({ apiKey: 'key' });
    fetchMock
      .mockResolvedValueOnce(
        new Response('{"error":{"message":"Verify your organization to stream this model."}}', { status: 400 })
      )
      .mockResolvedValueOnce(new Response('{"choices":[{"message":{"content":"Hola"}}]}'));

    await expect(runStreamed(vi.fn())).resolves.toEqual({ text: 'Hola', truncated: false });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(lastRequest().body.stream).toBeUndefined();
  });

  it('fails when the provider reports an error mid-stream or sends no text', async () => {
    stubStorage({ apiKey: 'key' });
    streamWith('text/event-stream', 'data: {"error":{"message":"Overloaded"}}\n\n');
    await expect(runStreamed(vi.fn())).rejects.toThrow('Overloaded');

    streamWith('text/event-stream', 'data: [DONE]\n\n');
    await expect(runStreamed(vi.fn())).rejects.toThrow('empty response');
  });
});

describe('testConnection', () => {
  it('uses the values it is given, not the saved ones', async () => {
    stubStorage({ apiKey: 'saved', provider: 'OpenAI Compatible' });
    respondWith({ content: [{ type: 'text', text: 'OK' }] });

    await testConnection(
      {
        provider: 'Anthropic',
        model: 'claude-haiku-4-5',
        apiKey: 'typed',
        customEndpoint: 'https://other-host.example',
        reasoningEffort: 'none'
      },
      new AbortController().signal
    );

    expect(lastRequest().url).toBe(ANTHROPIC_URL);
    expect(lastRequest().headers.get('x-api-key')).toBe('typed');
  });
});

describe('keys for different providers', () => {
  it('never reads the key or endpoint saved for another provider', async () => {
    stubStorage({ apiKey: 'openai-key', apiEndpoint: 'https://api.groq.example/v1/chat' });
    localStorage.setItem('provider', 'Anthropic');

    expect(hasCredentials()).toBe(false);
    localStorage.setItem('apiKey:Anthropic', 'anthropic-key');
    respondWith({ content: [{ type: 'text', text: 'Bonjour' }], stop_reason: 'end_turn' });
    await run();

    const { url, headers } = lastRequest();
    expect(url).toBe(ANTHROPIC_URL);
    expect(headers.get('x-api-key')).toBe('anthropic-key');
    expect(headers.get('authorization')).toBeNull();
  });
});
