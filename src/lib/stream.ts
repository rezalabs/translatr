/**
 * Splits a streamed response body into JSON events. Covers both wire formats
 * the providers use: server-sent events ("data: {...}" lines, OpenAI and
 * Anthropic) and newline-delimited JSON (Ollama).
 */

function parseLine(line: string): unknown {
  const trimmed = line.trim();
  // Comments, event names, and keep-alive blanks carry no payload.
  const payload = trimmed.startsWith('data:') ? trimmed.slice('data:'.length).trim() : trimmed;
  if (!payload.startsWith('{')) return null;
  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

export async function* readJsonEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<unknown> {
  const reader = body.getReader();
  // One decoder for the whole stream: a character's bytes can straddle two chunks.
  const decoder = new TextDecoder();
  let buffered = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffered += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffered.split('\n');
      buffered = done ? '' : (lines.pop() ?? '');
      for (const line of lines) {
        const event = parseLine(line);
        if (event !== null) yield event;
      }
      if (done) return;
    }
  } finally {
    reader.releaseLock();
  }
}
