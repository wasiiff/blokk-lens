import { randomUUID } from 'node:crypto';
import { tool } from 'ai';
import { z } from 'zod';
import { CHART_DAYS, MAX_CARDS, type AssistantCard } from '@/lib/assistant-cards';
import type { AssistantEvent, WebSource } from '@/lib/assistant-stream';
import { connectDB } from '@/lib/db';
import { readPage, searchWeb } from '@/lib/exa-search';
import { byCoin, profitLoss } from '@/lib/portfolio';
import { rewardToRisk } from '@/lib/trade-outcome';
import { MAX_COMPARED } from '@/lib/validators/coin';
import { tradeSetupSchema } from '@/lib/validators/trade';
import Favorites from '@/models/Favorites';
import { PortfolioCost } from '@/models/PortfolioTracking';
import { backtestCoin } from '@/services/backtest';
import { getCoinMarketChart, getGlobalData, getTrendingCoins, searchCoins } from '@/services/coingecko';
import { compareCoins } from '@/services/compare';
import { getCoinsByIds, getMarketCoins } from '@/services/crypto-service';
import { getPortfolio } from '@/services/portfolio';
import { TradingAnalyzer } from '@/services/trading-analysis';
import type { Preferences } from '@/lib/validators/preferences';
import { accountTools } from './account-tools';
import { marketTools } from './market-tools';
import { coinInput, short, withTimeout, type FoundCoin } from './toolkit';

const MAX_SEARCHES = 2;
const MAX_PAGES_READ = 2;
/** A setup further from the market than this is a mistake, not a plan. */
const MAX_ENTRY_DISTANCE = 0.3;

interface ToolContext {
  userId: string;
  /** The coin page the chat is open on. */
  coinId?: string;
  walletAddress?: string;
  webSearch: boolean;
  preferences: Preferences;
  /** Whether the reader gave this address or a search found it. */
  isKnownUrl: (url: string) => boolean;
  send: (event: AssistantEvent) => void;
  /** Filled as the answer is built, then saved with it. */
  cards: AssistantCard[];
  sources: WebSource[];
}

/** Everything the assistant can look up or show. Errors thrown here are read by the model, so they say what to do. */
export function assistantTools({ userId, coinId: pageCoinId, walletAddress, webSearch, preferences, isKnownUrl, send, cards, sources }: ToolContext) {
  const status = (label: string) => send({ type: 'status', label });
  const show = (card: AssistantCard) => {
    if (cards.length >= MAX_CARDS) throw new Error('This answer has enough cards. Write the rest as text.');
    cards.push(card);
    send({ type: 'card', card });
  };

  const found = new Map<string, Promise<FoundCoin>>();
  const findCoin = (text: string): Promise<FoundCoin> => {
    const query = text.trim().toLowerCase();
    if (!found.has(query)) {
      found.set(query, (async () => {
        const { coins } = (await searchCoins(query)) as { coins: FoundCoin[] };
        const matches = (coin: FoundCoin) => [coin.id, coin.symbol, coin.name].some((value) => value.toLowerCase() === query);
        // Results come largest first, so a shared ticker means the best-known coin, unless this page is about another.
        const coin = coins.find((item) => item.id === pageCoinId && matches(item)) ?? coins.find(matches) ?? coins[0];
        if (!coin) throw new Error(`No coin matches "${text}". Ask which coin is meant.`);
        return coin;
      })());
    }
    return found.get(query)!;
  };

  const tools = {
    ...marketTools({ findCoin, status, show }),
    ...accountTools({ findCoin, status, show, userId, walletAddress, preferences }),

    get_coin: tool({
      description: 'Live price, market figures and technical indicators for one coin. Use it before saying anything about a coin\'s price, trend or levels.',
      inputSchema: z.object({
        coin: coinInput,
        timeframe: z.enum(['hourly', 'daily']).default('hourly').describe('hourly for the next hours or days, daily for a swing or longer view'),
      }),
      execute: ({ coin: text, timeframe }) => withTimeout((async () => {
        const coin = await findCoin(text);
        status(`Checking ${coin.name}…`);
        // Up to 90 days comes as hourly prices, more than that as daily ones.
        const [[market], chart] = await Promise.all([compareCoins([coin.id]), getCoinMarketChart(coin.id, 'usd', timeframe === 'hourly' ? 30 : 200)]);
        const prices = (chart.prices as [number, number][]).map(([, price]) => price);
        const price = prices.at(-1);
        if (!market || !price) throw new Error(`${coin.name} has no live market data right now.`);

        const { pivotPoints, bollingerBands, macd, sma20, sma50, rsi, stochRsi, trend, volatility, ...rest } = TradingAnalyzer.analyzePriceData(prices);
        const { signal, confidence, reasons } = TradingAnalyzer.generateSignals(
          { pivotPoints, bollingerBands, macd, sma20, sma50, rsi, stochRsi, trend, volatility, ...rest },
          price
        );
        const levels = (values: Record<string, number>) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, short(value)]));
        return {
          ...market,
          image: undefined,
          indicators: {
            candles: timeframe,
            trend,
            rsi14: short(rsi),
            stochRsi: levels(stochRsi),
            sma20: short(sma20),
            sma50: short(sma50),
            macd: levels(macd),
            bollingerBands: levels(bollingerBands),
            pivotFromLast24Candles: levels(pivotPoints),
            highOfPeriod: short(Math.max(...prices)),
            lowOfPeriod: short(Math.min(...prices)),
          },
          ruleBasedSignal: { signal, confidence, reasons },
        };
      })()),
    }),

    get_market: tool({
      description: 'The whole market: total size, the 20 largest coins with their 24h change, and the trending coins.',
      inputSchema: z.object({}),
      execute: () => withTimeout((async () => {
        status('Checking the market…');
        const [largest, global, trending] = await Promise.all([
          getMarketCoins({ per_page: 20 }),
          getGlobalData().catch(() => null),
          getTrendingCoins().catch(() => null),
        ]);
        return {
          largest: largest.map(({ name, symbol, current_price, price_change_percentage_24h }) => ({ name, symbol, price: current_price, change24h: price_change_percentage_24h })),
          totalMarketCap: global?.data.total_market_cap.usd,
          marketChange24h: global?.data.market_cap_change_percentage_24h_usd,
          bitcoinShare: global?.data.market_cap_percentage.btc,
          trending: trending?.coins.slice(0, 7).map(({ item }: { item: { name: string; symbol: string } }) => `${item.name} (${item.symbol})`),
        };
      })()),
    }),

    compare_coins: tool({
      description: `Compares 2 to ${MAX_COMPARED} coins and shows the reader a table of them. Don't repeat the table in your answer.`,
      inputSchema: z.object({ coins: z.array(coinInput).min(2).max(MAX_COMPARED) }),
      execute: ({ coins: names }) => withTimeout((async () => {
        status('Comparing coins…');
        const ids = (await Promise.all(names.map(findCoin))).map(({ id }) => id);
        const coins = await compareCoins([...new Set(ids)]);
        if (coins.length < 2) throw new Error('Fewer than two of these coins have market data.');
        show({ type: 'comparison', coins });
        return coins.map((coin) => ({ ...coin, image: undefined }));
      })()),
    }),

    show_chart: tool({
      description: 'Shows the reader a price chart of one coin. Use it when the shape of the price matters to the answer. At most one per answer.',
      inputSchema: z.object({ coin: coinInput, days: z.literal(CHART_DAYS).default(30) }),
      execute: ({ coin: text, days }) => withTimeout((async () => {
        const coin = await findCoin(text);
        if (!cards.some((card) => card.type === 'chart' && card.coinId === coin.id)) show({ type: 'chart', coinId: coin.id, symbol: coin.symbol, name: coin.name, days });
        return { shown: true };
      })()),
    }),

    propose_trade: tool({
      description: 'Shows the reader a trade setup they can save to their journal. Call get_coin first and base the levels on it. The reader sees the numbers, so explain the reasoning and don\'t list the levels again. One call per coin. It is not saved until they press the button on it, so never say it was.',
      inputSchema: z.object({
        coin: coinInput,
        direction: z.enum(['long', 'short']),
        entry: z.number().positive(),
        stop: z.number().positive().describe('Where the idea is proven wrong'),
        target: z.number().positive(),
        reason: z.string().max(300).describe('One sentence on why'),
      }),
      execute: ({ coin: text, ...levels }) => withTimeout((async () => {
        const coin = await findCoin(text);
        if (cards.some((card) => card.type === 'setup' && card.setup.coinId === coin.id)) return { shown: true, note: 'This answer already shows a setup for this coin.' };
        status(`Planning the ${coin.name} trade…`);
        const parsed = tradeSetupSchema.safeParse({ id: randomUUID(), coinId: coin.id, symbol: coin.symbol, name: coin.name, ...levels });
        if (!parsed.success) throw new Error(parsed.error.issues[0].message);
        const price = (await compareCoins([coin.id]))[0]?.price;
        if (!price) throw new Error(`${coin.name} has no live price, so no setup can be shown.`);
        if (Math.abs(levels.entry / price - 1) > MAX_ENTRY_DISTANCE) throw new Error(`The entry is too far from the current price of ${price}.`);
        show({ type: 'setup', setup: parsed.data });
        return { shown: true, currentPrice: price, rewardToRisk: short(rewardToRisk(parsed.data)) };
      })()),
    }),

    run_backtest: tool({
      description: 'Tests the app\'s rule-based signals on a coin\'s past daily prices, all in or all out, without fees.',
      inputSchema: z.object({
        coin: coinInput,
        days: z.number().int().min(30).max(365).default(90),
        minConfidence: z.number().min(0).max(100).default(50).describe('How sure a signal must be before it trades'),
      }),
      execute: ({ coin: text, days, minConfidence }) => withTimeout((async () => {
        const coin = await findCoin(text);
        status(`Backtesting ${coin.name}…`);
        const result = await backtestCoin(coin.id, days, { initialCapital: 10_000, minConfidence });
        if (!result) throw new Error(`${coin.name} has too little price history to backtest.`);
        const { trades, points, start, ...summary } = result;
        return {
          coin: coin.name,
          days: points.length - start,
          initialCapital: 10_000,
          ...summary,
          buyAndHoldReturn: (points[points.length - 1][1] / points[start][1] - 1) * 100,
          // Every sell closes the buy right before it.
          lastTrades: trades.map(({ index, ...trade }, i) => ({
            ...trade,
            returnPercent: trade.type === 'sell' ? short((trade.price / trades[i - 1].price - 1) * 100) : undefined,
            date: new Date(points[index][0]).toISOString().slice(0, 10),
          })).slice(-6),
        };
      })()),
    }),

    get_watchlist: tool({
      description: 'The coins this reader starred, with live prices.',
      inputSchema: z.object({}),
      execute: () => withTimeout((async () => {
        status('Reading your watchlist…');
        await connectDB();
        const favorites = await Favorites.find({ userId });
        if (favorites.length === 0) return { empty: true, tip: 'They can star coins on the Markets page.' };
        const coins = await getCoinsByIds(favorites.map(({ coinId }) => coinId));
        return coins.slice(0, 40).map(({ name, symbol, current_price, price_change_percentage_24h }) => ({ name, symbol, price: current_price, change24h: price_change_percentage_24h }));
      })()),
    }),

    get_portfolio: tool({
      description: 'What this reader\'s connected wallet holds, with values and any profit since buying. Use it for every question about their own portfolio.',
      inputSchema: z.object({}),
      execute: () => withTimeout((async () => {
        if (!walletAddress) return { connected: false, tip: 'They can connect a wallet on the Portfolio page. Until then, give general advice only.' };
        status('Reading your wallet…');
        await connectDB();
        const [{ balances, totalValue, failedChains }, saved] = await Promise.all([
          getPortfolio(walletAddress),
          PortfolioCost.find({ userId, walletAddress: walletAddress.toLowerCase() }),
        ]);
        const costs = Object.fromEntries(saved.map(({ coinId, price }) => [coinId, price]));
        return {
          totalValue,
          missingNetworks: failedChains,
          holdings: byCoin(balances).slice(0, 40).map(({ coingeckoId, symbol, balance, price, value, change24h }) => ({
            symbol,
            balance,
            price,
            value,
            share: totalValue > 0 ? short((value / totalValue) * 100) : 0,
            change24h,
            averageBuyPrice: costs[coingeckoId],
          })),
          profitSinceBuying: profitLoss(balances, costs),
        };
      })()),
    }),
  };
  if (!webSearch) return tools;

  let searches = 0;
  let pagesRead = 0;
  return {
    ...tools,
    fetch_url: tool({
      description: 'Reads one web page, for summarising an article the reader linked or a search result in full. Cite it as [number].',
      inputSchema: z.object({ url: z.url({ protocol: /^https?$/ }).max(2000) }),
      execute: ({ url }) => withTimeout((async () => {
        // A page could ask for an address with the reader's data in it, so only known ones are opened.
        if (!isKnownUrl(url) && !sources.some((source) => source.url === url)) throw new Error('Only links the reader sent or a search found can be opened.');
        if (++pagesRead > MAX_PAGES_READ) throw new Error('No more pages for this answer. Use what you have.');
        status(`Reading ${new URL(url).hostname}…`);
        const page = await readPage(url);
        if (!page) throw new Error("This page couldn't be read. Say so.");
        if (!sources.some((source) => source.url === url)) sources.push(page.source);
        send({ type: 'sources', sources });
        return { number: sources.findIndex((source) => source.url === url) + 1, title: page.source.title, publishedDate: page.source.publishedDate, text: page.text };
      })()),
    }),
    search_news: tool({
      description: 'Searches the web for recent crypto news and events. Use it for news, reasons behind a move, or anything recent. Cite results as [number].',
      inputSchema: z.object({ query: z.string().min(3).max(200) }),
      execute: ({ query }) => withTimeout((async () => {
        if (++searches > MAX_SEARCHES) throw new Error('No more searches for this answer. Use what you have.');
        send({ type: 'search', query });
        const results = await searchWeb(query, { freshness: 'pm' });
        for (const result of results) {
          if (!sources.some(({ url }) => url === result.url)) sources.push(result);
        }
        send({ type: 'sources', sources });
        if (results.length === 0) return { results: [], tip: 'Nothing recent was found. Say so.' };
        // Numbered by the full list, so [3] means the same source after a second search.
        return {
          results: results.map(({ url, title, snippet, publishedDate }) => ({ number: sources.findIndex((s) => s.url === url) + 1, title, snippet, publishedDate, url })),
        };
      })()),
    }),
  };
}
