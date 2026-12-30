import { z } from 'zod';
import { formatPercent, formatPrice } from './format';
import { coinIdSchema, comparedCoinSchema, MAX_COMPARED } from './validators/coin';
import { tradeSetupSchema } from './validators/trade';

export const CHART_DAYS = [7, 30, 90, 365] as const;

/** Live blocks shown under an answer. Checked on the way in too, because the browser sends saved chats back. */
export const assistantCardSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('chart'),
    coinId: coinIdSchema,
    symbol: z.string().max(40),
    name: z.string().max(100),
    days: z.literal(CHART_DAYS),
  }),
  z.object({ type: z.literal('comparison'), coins: z.array(comparedCoinSchema).min(2).max(MAX_COMPARED) }),
  z.object({ type: z.literal('setup'), setup: tradeSetupSchema }),
]);
export type AssistantCard = z.infer<typeof assistantCardSchema>;

/** What a card said, so the model can answer follow-up questions about it. */
export function describeCard(card: AssistantCard): string {
  if (card.type === 'chart') return `Price chart of ${card.name}, ${card.days} days`;
  if (card.type === 'comparison') {
    return `Comparison of ${card.coins.map((c) => `${c.name} (${formatPrice(c.price)}, 30d ${formatPercent(c.change30d)})`).join(', ')}`;
  }
  const { name, direction, entry, stop, target } = card.setup;
  return `Trade setup: ${direction} ${name}, entry ${formatPrice(entry)}, stop ${formatPrice(stop)}, target ${formatPrice(target)}`;
}
