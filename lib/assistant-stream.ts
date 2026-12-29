/** Shared by /api/trading-assistant and the chat UI. Each event is one line of JSON. */

export interface WebSource {
  title: string;
  url: string;
  snippet: string;
  publishedDate?: string;
  favicon?: string;
  image?: string;
}

export type AssistantEvent =
  | { type: 'search'; query: string }
  | { type: 'sources'; sources: WebSource[] }
  | { type: 'text'; text: string }
  | { type: 'error'; message: string };

export async function* readAssistantEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<AssistantEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = done ? '' : lines.pop() ?? '';
    for (const line of lines) {
      if (line.trim()) yield JSON.parse(line) as AssistantEvent;
    }
    if (done) return;
  }
}
