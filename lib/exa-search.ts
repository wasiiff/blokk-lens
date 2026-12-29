/**
 * Server-side Exa web search used to ground the trading assistant in current events.
 * Exa credentials stay on the server — never import this module from a client component.
 */

import type { WebSource } from '@/lib/assistant-stream';

const EXA_SEARCH_URL = 'https://api.exa.ai/search';
const DEFAULT_RESULTS = 8;
const SNIPPET_LENGTH = 320;
const SEARCH_TIMEOUT_MS = 6000;

// Queries that genuinely benefit from up-to-the-minute context. Generic words like
// "current" are intentionally excluded so ordinary chart requests don't spend credits.
const FRESHNESS_KEYWORDS = [
  'latest', 'news', 'recent', 'today', 'yesterday', 'this week', 'these days',
  'happening', 'update', 'why is', 'why did', 'what happened', 'regulation',
  'regulator', 'sec', 'etf', 'earnings', 'halving', 'upgrade', 'hack', 'exploit',
  'whale', 'liquidation', 'announcement', 'announced', 'roadmap', 'airdrop',
  'listing', 'delisting', 'partnership', 'lawsuit', 'approval', '2026',
  'current price', 'price trend', 'right now', 'current market',
];

export function needsWebSearch(message: string): boolean {
  const normalized = message.toLowerCase();
  return FRESHNESS_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

export function buildSearchQuery(message: string, coinName?: string): string {
  const base = message.trim().slice(0, 240);
  return coinName && !base.toLowerCase().includes(coinName.toLowerCase())
    ? `${base} ${coinName}`
    : base;
}

export function formatWebContext(sources: WebSource[]): string {
  return sources
    .map((source, index) => {
      const date = source.publishedDate ? ` (published ${source.publishedDate})` : '';
      return `[${index + 1}] **${source.title}**${date}\n    ${source.url}\n    ${source.snippet}`;
    })
    .join('\n');
}

function truncate(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  const clean = value.replace(/\s+/g, ' ').trim();
  return clean.length > maxLength ? `${clean.slice(0, maxLength).trimEnd()}…` : clean;
}

function httpUrl(value: unknown): string | undefined {
  return typeof value === 'string' && /^https?:\/\//i.test(value) ? value : undefined;
}

interface ExaResult {
  title?: string;
  url?: string;
  text?: string;
  highlights?: string[];
  publishedDate?: string;
  favicon?: string;
  image?: string;
}

/**
 * Returns [] on any failure so a search outage never breaks the assistant.
 * `freshness` accepts Exa values such as 'pd', 'pw', 'pm', 'py'.
 */
export async function searchWeb(
  query: string,
  options: { numResults?: number; freshness?: string } = {}
): Promise<WebSource[]> {
  const apiKey = process.env.EXA_API_KEY;
  if (!apiKey || !query.trim()) return [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);

  try {
    const response = await fetch(EXA_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        query: query.trim(),
        numResults: options.numResults ?? DEFAULT_RESULTS,
        type: 'auto',
        ...(options.freshness ? { freshness: options.freshness } : {}),
        contents: { text: true },
      }),
      signal: controller.signal,
      cache: 'no-store',
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.error(`Exa search failed (${response.status}):`, detail.slice(0, 300));
      return [];
    }

    const data = (await response.json()) as { results?: ExaResult[] };
    return (data.results ?? []).slice(0, DEFAULT_RESULTS).map((result) => ({
      title: truncate(result.title, 140) || 'Untitled source',
      url: httpUrl(result.url) ?? '',
      snippet: truncate(result.text ?? result.highlights?.join(' '), SNIPPET_LENGTH),
      publishedDate: result.publishedDate,
      favicon: httpUrl(result.favicon),
      image: httpUrl(result.image),
    })).filter((source) => source.url && source.snippet);
  } catch (error) {
    console.error('Exa search error:', error);
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
