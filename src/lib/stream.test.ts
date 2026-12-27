import { describe, expect, it } from 'vitest';
import { readJsonEvents } from './stream';

function bodyOf(...chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    }
  });
}

async function collect(body: ReadableStream<Uint8Array>): Promise<unknown[]> {
  const events: unknown[] = [];
  for await (const event of readJsonEvents(body)) events.push(event);
  return events;
}

const encode = (text: string) => new TextEncoder().encode(text);

describe('readJsonEvents', () => {
  it('reads server-sent events and skips names, comments, and the end marker', async () => {
    const wire = 'event: x\ndata: {"a":1}\n\n: keep-alive\n\ndata: {"a":2}\n\ndata: [DONE]\n\n';
    expect(await collect(bodyOf(encode(wire)))).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it('reads newline-delimited JSON, including a last line without a newline', async () => {
    expect(await collect(bodyOf(encode('{"a":1}\n{"a":2}')))).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it('joins events and characters split across chunks', async () => {
    const bytes = encode('data: {"t":"翻訳"}\n\n');
    const chunks = Array.from(bytes, (byte) => new Uint8Array([byte]));
    expect(await collect(bodyOf(...chunks))).toEqual([{ t: '翻訳' }]);
  });
});
