import { randomUUID } from 'node:crypto';
import { tool } from 'ai';
import { z } from 'zod';
import { alertDirection } from '@/lib/alerts';
import { LINK_PAGES } from '@/lib/assistant-cards';
import { connectDB } from '@/lib/db';
import { dollarCostAverage } from '@/lib/dca';
import { positionSize } from '@/lib/position-size';
import { journalStats } from '@/lib/trade-outcome';
import { MAX_COMPARED } from '@/lib/validators/coin';
import { preferencesSchema, type Preferences } from '@/lib/validators/preferences';
import Alert from '@/models/Alert';
import { PortfolioSnapshot } from '@/models/PortfolioTracking';
import Trade from '@/models/Trade';
import User from '@/models/User';
import { checkAlerts } from '@/services/alerts';
import { getCoinMarketChart } from '@/services/coingecko';
import { compareCoins } from '@/services/compare';
import { settleTrades } from '@/services/trades';
import { coinInput, short, withTimeout, type Toolkit } from './toolkit';

const DAY = 86_400_000;
/** Models like to report a button as a finished job. */
const NOT_YET = { buttonShown: true, done: false, tell: 'Nothing has changed yet. Tell the reader to press the button. Never write that it was created, added, removed or set.' };
const PREFERENCE_KEYS = preferencesSchema.keyof().options;

interface AccountContext extends Toolkit {
  userId: string;
  walletAddress?: string;
  preferences: Preferences;
}

export const accountTools = ({ findCoin, status, show, userId, walletAddress, preferences }: AccountContext) => ({
  get_portfolio_history: tool({
    description: 'How the total value of this reader\'s connected wallet changed over the past days. For what it holds now, use get_portfolio.',
    inputSchema: z.object({ days: z.number().int().min(1).max(365).default(30) }),
    execute: ({ days }) => withTimeout((async () => {
      if (!walletAddress) return { connected: false, tip: 'They can connect a wallet on the Portfolio page.' };
      status('Reading your portfolio history…');
      await connectDB();
      const since = new Date(Date.now() - days * DAY).toISOString().slice(0, 10);
      const history = await PortfolioSnapshot.find({ userId, walletAddress: walletAddress.toLowerCase(), day: { $gte: since } }).sort({ day: 1 }).lean();
      if (history.length < 2) return { daysOnRecord: history.length, tip: 'The value is saved once on each day they open the Portfolio page, and a change needs two days. Say so.' };
      const values = history.map(({ value }) => value);
      const [first, last] = [history[0], history[history.length - 1]];
      return {
        from: first.day,
        to: last.day,
        startValue: first.value,
        endValue: last.value,
        change: last.value - first.value,
        changePercent: first.value > 0 ? short((last.value / first.value - 1) * 100) : null,
        highest: Math.max(...values),
        lowest: Math.min(...values),
        daysOnRecord: history.length,
        note: 'Coins moved in or out count as change too, so this is not the same as profit.',
      };
    })()),
  }),

  get_journal_stats: tool({
    description: 'How this reader\'s saved trades turned out: win rate, average result, best and worst trade, and what is still running.',
    inputSchema: z.object({}),
    execute: () => withTimeout((async () => {
      status('Reading your journal…');
      await settleTrades(userId);
      const trades = await Trade.find({ userId }).lean();
      if (trades.length === 0) return { empty: true, tip: 'They can save a trade setup from this chat to start one.' };
      const summary = ({ name, direction, entry, stop, target, status, exitPrice }: (typeof trades)[number]) => ({ name, direction, entry, stop, target, status, exitPrice });
      const stats = journalStats(trades);
      return {
        results: stats && {
          ...stats,
          best: { ...summary(stats.best.trade), result: short(stats.best.result) },
          worst: { ...summary(stats.worst.trade), result: short(stats.worst.result) },
        },
        unit: 'Results are dollars gained or lost per $1 risked, before fees. -1 is a full stop loss.',
        running: trades.filter((trade) => trade.status === 'waiting' || trade.status === 'open').slice(0, 10).map(summary),
      };
    })()),
  }),

  get_alerts: tool({
    description: 'The price alerts this reader has set, and which have been reached.',
    inputSchema: z.object({}),
    execute: () => withTimeout((async () => {
      status('Reading your alerts…');
      const prices = await checkAlerts(userId);
      const alerts = await Alert.find({ userId }).sort({ createdAt: -1 }).limit(40).lean();
      return alerts.map(({ coinId, name, direction, price, triggeredAt }) => ({ coin: name, when: `price goes ${direction} ${price}`, priceNow: prices[coinId], reachedAt: triggeredAt }));
    })()),
  }),

  create_price_alert: tool({
    description: 'Shows the reader a price alert they can turn on, at a price or a percentage away from the price now. It is not on until they press the button on it, so never say it was set.',
    inputSchema: z.object({
      coin: coinInput,
      price: z.number().positive().optional(),
      percent: z.number().min(-99).max(1000).optional().describe('Instead of price: -10 for a 10% drop from now'),
    }),
    execute: ({ coin: text, price: asked, percent }) => withTimeout((async () => {
      if ((asked === undefined) === (percent === undefined)) throw new Error('Give either a price or a percent.');
      const coin = await findCoin(text);
      const priceNow = (await compareCoins([coin.id]))[0]?.price;
      if (!priceNow) throw new Error(`${coin.name} has no live price, so no alert can be set.`);
      const price = asked ?? short(priceNow * (1 + percent! / 100));
      if (!alertDirection(price, priceNow)) throw new Error('That is the price right now. Ask for a higher or lower one.');
      show({ type: 'alert', alert: { id: randomUUID(), coinId: coin.id, price }, symbol: coin.symbol, name: coin.name, priceNow });
      return { ...NOT_YET, price, priceNow };
    })()),
  }),

  manage_watchlist: tool({
    description: 'Shows the reader a button that adds coins to their watchlist or removes them. Nothing changes until they press it, so never say it was done.',
    inputSchema: z.object({ action: z.enum(['add', 'remove']), coins: z.array(coinInput).min(1).max(10) }),
    execute: ({ action, coins: names }) => withTimeout((async () => {
      const found = await Promise.all(names.map(findCoin));
      const coins = [...new Map(found.map(({ id, symbol, name }) => [id, { id, symbol, name }])).values()];
      show({ type: 'watchlist', action, coins });
      return { ...NOT_YET, coins: coins.map(({ name }) => name) };
    })()),
  }),

  open_page: tool({
    description: 'Shows the reader a button that opens a page of this app, for when the page does more than an answer can. compare takes 2 to 4 coins, coin takes 1, the others take none.',
    inputSchema: z.object({ page: z.enum(LINK_PAGES), coins: z.array(coinInput).max(MAX_COMPARED).default([]) }),
    execute: ({ page, coins: names }) => withTimeout((async () => {
      const coins = (await Promise.all(names.map(findCoin))).map(({ id, name }) => ({ id, name }));
      if (page === 'coin' && coins.length !== 1) throw new Error('Name one coin.');
      show({ type: 'link', page, coins });
      return { shown: true };
    })()),
  }),

  save_preference: tool({
    description: 'Remembers something about this reader for every later chat. Only when they state it about themselves or ask you to remember or forget it.',
    inputSchema: z.object({ save: preferencesSchema.optional(), forget: z.array(z.enum(PREFERENCE_KEYS)).optional() }),
    execute: ({ save = {}, forget = [] }) => withTimeout((async () => {
      const path = (key: string) => `preferences.${key}`;
      const set = Object.fromEntries(Object.entries(save).filter(([, value]) => value !== undefined).map(([key, value]) => [path(key), value]));
      const unset = Object.fromEntries(forget.filter((key) => !(path(key) in set)).map((key) => [path(key), 1]));
      if (Object.keys(set).length + Object.keys(unset).length === 0) throw new Error('Nothing to remember or forget was given.');
      status('Updating what I remember…');
      await connectDB();
      await User.updateOne({ _id: userId }, { ...(Object.keys(set).length && { $set: set }), ...(Object.keys(unset).length && { $unset: unset }) });
      return { saved: save, forgotten: forget };
    })()),
  }),

  position_sizing: tool({
    description: 'Works out how much to buy so a stop loss costs only a set share of the account. Always use it for position size, never work it out yourself.',
    inputSchema: z.object({
      entry: z.number().positive(),
      stop: z.number().positive(),
      accountSize: z.number().positive().optional().describe('In dollars. Leave out to use the saved one'),
      riskPercent: z.number().positive().max(100).optional().describe('Leave out to use the saved one, or 1'),
    }),
    execute: async ({ entry, stop, accountSize = preferences.accountSize, riskPercent = preferences.riskPercent ?? 1 }) => {
      if (!accountSize) throw new Error('Ask how large their trading account is, in dollars.');
      if (entry === stop) throw new Error('The stop must differ from the entry.');
      return { accountSize, riskPercent, direction: stop < entry ? 'long' : 'short', ...positionSize({ accountSize, riskPercent, entry, stop }), note: 'Before fees and slippage.' };
    },
  }),

  dca_calculator: tool({
    description: 'What buying a fixed dollar amount of a coin on a schedule would have made over past days, next to buying it all at once. It replays the past and is no forecast, so say so.',
    inputSchema: z.object({
      coin: coinInput,
      amount: z.number().positive().max(1e9).describe('Dollars per purchase'),
      every: z.enum(['day', 'week', 'month']).default('week'),
      days: z.number().int().min(30).max(365).default(365),
    }),
    execute: ({ coin: text, amount, every, days }) => withTimeout((async () => {
      const coin = await findCoin(text);
      status(`Replaying ${coin.name} purchases…`);
      // Shorter ranges come as hourly prices, so ask for daily ones and keep the end.
      const chart = await getCoinMarketChart(coin.id, 'usd', Math.max(91, days));
      const prices = (chart.prices as [number, number][]).map(([, price]) => price).slice(-days);
      if (prices.length < 30) throw new Error(`${coin.name} has too little price history for this.`);
      return { coin: coin.name, amount, every, days: prices.length, ...dollarCostAverage(prices, amount, { day: 1, week: 7, month: 30 }[every]), note: 'Before fees. Explain it with these figures only, you know nothing else about this period.' };
    })()),
  }),
});
