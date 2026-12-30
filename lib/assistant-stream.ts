/** Shared by /api/trading-assistant and the chat UI. Each event is one line of JSON. */

import type { AssistantCard } from './assistant-cards';

export interface WebSource {
  title: string;
  url: string;
  snippet: string;
  publishedDate?: string;
  favicon?: string;
  image?: string;
}

export type AssistantEvent =
  /** What the assistant is looking up right now. */
  | { type: 'status'; label: string }
  | { type: 'search'; query: string }
  | { type: 'sources'; sources: WebSource[] }
  | { type: 'text'; text: string }
  | { type: 'card'; card: AssistantCard }
  /** The answer is complete and saved. Only suggestions can follow. */
  | { type: 'done' }
  | { type: 'suggestions'; questions: string[] }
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
