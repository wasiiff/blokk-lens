import { z } from 'zod';
import type { AssistantCard } from '@/lib/assistant-cards';

const TOOL_TIMEOUT_MS = 15_000;

export interface FoundCoin {
  id: string;
  symbol: string;
  name: string;
}

/** What every group of tools shares. */
export interface Toolkit {
  findCoin: (text: string) => Promise<FoundCoin>;
  /** Says what is being looked up. */
  status: (label: string) => void;
  /** Puts a card under the answer. */
  show: (card: AssistantCard) => void;
}

/** Six significant digits: enough for any price, and short for the model. */
export const short = (value: number) => Number(value.toPrecision(6));

export function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('This took too long. Answer without it and say so.')), TOOL_TIMEOUT_MS);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

export const coinInput = z.string().min(1).max(60).describe('Coin name or ticker, like "Solana" or "SOL"');
