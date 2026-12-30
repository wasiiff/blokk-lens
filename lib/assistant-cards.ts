import { z } from 'zod';
import { formatPercent, formatPrice } from './format';
import { coinIdSchema, comparedCoinSchema, MAX_COMPARED } from './validators/coin';
import { newAlertSchema } from './validators/alert';
import { tradeSetupSchema } from './validators/trade';

export const CHART_DAYS = [7, 30, 90, 365] as const;
/** Most cards one answer can have. */
export const MAX_CARDS = 10;

export const LINK_PAGES = ['markets', 'coin', 'compare', 'convert', 'portfolio', 'watchlist', 'journal', 'alerts'] as const;

const symbol = z.string().max(40);
const name = z.string().max(100);

/** Live blocks shown under an answer. Checked on the way in too, because the browser sends saved chats back. */
export const assistantCardSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('chart'),
    coinId: coinIdSchema,
    symbol,
    name,
    days: z.literal(CHART_DAYS),
  }),
  z.object({ type: z.literal('comparison'), coins: z.array(comparedCoinSchema).min(2).max(MAX_COMPARED) }),
  z.object({ type: z.literal('setup'), setup: tradeSetupSchema }),
  z.object({ type: z.literal('alert'), alert: newAlertSchema, symbol, name, priceNow: z.number().positive() }),
  z.object({ type: z.literal('watchlist'), action: z.enum(['add', 'remove']), coins: z.array(z.object({ id: coinIdSchema, symbol, name })).min(1).max(10) }),
  z.object({ type: z.literal('link'), page: z.enum(LINK_PAGES), coins: z.array(z.object({ id: coinIdSchema, name })).max(MAX_COMPARED) }),
]);
export type AssistantCard = z.infer<typeof assistantCardSchema>;

/** Where a link card goes. Built here from checked parts, so a saved chat can't point anywhere else. */
export function linkTarget({ page, coins }: Extract<AssistantCard, { type: 'link' }>): { href: string; label: string } {
  const ids = coins.map(({ id }) => encodeURIComponent(id));
  const names = coins.map((coin) => coin.name).join(', ');
  switch (page) {
    case 'coin': return ids[0] ? { href: `/coins/${ids[0]}`, label: `Open ${names}` } : { href: '/', label: 'Open markets' };
    case 'compare': return { href: ids.length ? `/compare?coins=${ids.join(',')}` : '/compare', label: names ? `Compare ${names}` : 'Compare coins' };
    case 'convert': return { href: '/convert', label: 'Open the converter' };
    case 'portfolio': return { href: '/portfolio', label: 'Open your portfolio' };
    case 'watchlist': return { href: '/favorites', label: 'Open your watchlist' };
    case 'journal': return { href: '/journal', label: 'Open your journal' };
    case 'alerts': return { href: '/alerts', label: 'Open your alerts' };
    default: return { href: '/', label: 'Open markets' };
  }
}

/** What a card said, so the model can answer follow-up questions about it. */
export function describeCard(card: AssistantCard): string {
  if (card.type === 'chart') return `Price chart of ${card.name}, ${card.days} days`;
  if (card.type === 'comparison') {
    return `Comparison of ${card.coins.map((c) => `${c.name} (${formatPrice(c.price)}, 30d ${formatPercent(c.change30d)})`).join(', ')}`;
  }
  if (card.type === 'alert') return `Button to set an alert for ${card.name} at ${formatPrice(card.alert.price)}`;
  if (card.type === 'watchlist') return `Button to ${card.action} on the watchlist: ${card.coins.map((coin) => coin.name).join(', ')}`;
  if (card.type === 'link') return `Button: ${linkTarget(card).label}`;
  const { name, direction, entry, stop, target } = card.setup;
  return `Trade setup: ${direction} ${name}, entry ${formatPrice(entry)}, stop ${formatPrice(stop)}, target ${formatPrice(target)}`;
}
