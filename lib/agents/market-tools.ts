import { tool } from 'ai';
import { z } from 'zod';
import { averageTrueRange, candlePatterns, fibonacci, toDaily } from '@/lib/candles';
import { getCoinMarketChart, getExchangeRates, getMarketCoins } from '@/services/coingecko';
import { getCoinDetails, getCoinOHLC, getCoinPrices } from '@/services/crypto-service';
import { getDerivatives, getMacroSentiment } from '@/services/market-intel';
import { getGas, getTokenActivity } from '@/services/onchain';
import { EVM_CHAINS } from '@/services/portfolio';
import { TradingAnalyzer } from '@/services/trading-analysis';
import type { Candle } from '@/lib/trade-outcome';
import { coinInput, short, withTimeout, type Toolkit } from './toolkit';

const SCREENED = 250;

/** A dollar stablecoin barely moves, so every indicator on it is noise. */
const isStable = (price: number, change7d: number | null) => Math.abs(price - 1) < 0.02 && Math.abs(change7d ?? 0) < 1;

export const marketTools = ({ findCoin, status }: Toolkit) => ({
  get_coin_details: tool({
    description: 'Background facts on one coin: what it is, supply, all-time high and low with dates, 24h high and low, volume and dilution. For price trend and indicators use get_coin.',
    inputSchema: z.object({ coin: coinInput }),
    execute: ({ coin: text }) => withTimeout((async () => {
      const coin = await findCoin(text);
      status(`Reading up on ${coin.name}…`);
      const { market_data, description, links, source } = await getCoinDetails(coin.id);
      const market = market_data as unknown as Record<string, Record<string, number | string> & number>;
      const base = { name: coin.name, symbol: coin.symbol, price: market.current_price?.usd, high24h: market.high_24h?.usd, low24h: market.low_24h?.usd, volume24h: market.total_volume?.usd };
      // The backup source has no real supply or all-time figures.
      if (source === 'binance') return { ...base, note: 'Supply and all-time figures are not available right now.' };
      return {
        ...base,
        about: description?.en?.replace(/<[^>]*>/g, '').slice(0, 900),
        website: links?.homepage?.[0],
        rank: market.market_cap_rank,
        marketCap: market.market_cap?.usd,
        fullyDilutedValue: market.fully_diluted_valuation?.usd,
        circulatingSupply: market.circulating_supply,
        totalSupply: market.total_supply,
        maxSupply: market.max_supply ?? 'no limit',
        allTimeHigh: { price: market.ath?.usd, changeSince: market.ath_change_percentage?.usd, date: market.ath_date?.usd },
        allTimeLow: { price: market.atl?.usd, changeSince: market.atl_change_percentage?.usd, date: market.atl_date?.usd },
      };
    })()),
  }),

  convert_amount: tool({
    description: 'Converts an amount between coins and everyday currencies at the live rate, like 2 ETH in SOL and EUR.',
    inputSchema: z.object({
      amount: z.number().positive(),
      from: z.string().min(1).max(60).describe('Coin name or ticker, or a currency code like USD or EUR'),
      to: z.array(z.string().min(1).max(60)).min(1).max(5).describe('Coins or currency codes'),
    }),
    execute: ({ amount, from, to }) => withTimeout((async () => {
      status('Converting…');
      const { rates } = await getExchangeRates();
      const units = await Promise.all([from, ...to].map(async (text) => {
        const currency = rates[text.trim().toLowerCase()];
        if (currency?.type === 'fiat') return { name: currency.name, usd: rates.usd.value / currency.value };
        const coin = await findCoin(text);
        return { name: `${coin.name} (${coin.symbol.toUpperCase()})`, id: coin.id };
      }));
      const ids = units.flatMap(({ id }) => id ?? []);
      const prices = ids.length ? await getCoinPrices([...new Set(ids)].sort()) : {};
      const usd = units.map((unit) => {
        const price = unit.usd ?? prices[unit.id!]?.price;
        if (!price) throw new Error(`${unit.name} has no live price right now.`);
        return price;
      });
      return {
        amount,
        from: units[0].name,
        valueUsd: short(amount * usd[0]),
        results: units.slice(1).map(({ name }, i) => ({ to: name, amount: short((amount * usd[0]) / usd[i + 1]) })),
      };
    })()),
  }),

  screen_coins: tool({
    description: `Finds coins among the ${SCREENED} largest that match conditions, like RSI under 30 with volume over $50M. The RSI is for hourly prices. Show the matches as a short table.`,
    inputSchema: z.object({
      rsiBelow: z.number().min(1).max(100).optional(),
      rsiAbove: z.number().min(0).max(99).optional(),
      minVolume: z.number().min(0).optional().describe('24h volume in dollars'),
      minMarketCap: z.number().min(0).optional(),
      maxMarketCap: z.number().positive().optional(),
      minChange24h: z.number().optional().describe('Percent'),
      maxChange24h: z.number().optional().describe('Percent, -5 for coins down 5% or more'),
      minChange7d: z.number().optional(),
      maxChange7d: z.number().optional(),
      sortBy: z.enum(['marketCap', 'volume24h', 'change24h', 'change7d', 'rsi14']).default('marketCap'),
      ascending: z.boolean().default(false),
      limit: z.number().int().min(1).max(20).default(10),
    }),
    execute: ({ sortBy, ascending, limit, ...want }) => withTimeout((async () => {
      status(`Scanning ${SCREENED} coins…`);
      const market = await getMarketCoins({ per_page: SCREENED, sparkline: true, changes: '7d' });
      const within = (value: number | null, min = -Infinity, max = Infinity) => (min === -Infinity && max === Infinity) || (value !== null && value >= min && value <= max);
      const matches = (market as Record<string, never>[])
        .map((coin) => {
          const week = ((coin.sparkline_in_7d as { price?: number[] } | undefined)?.price ?? []) as number[];
          return {
            name: coin.name as string,
            symbol: coin.symbol as string,
            price: coin.current_price as number,
            marketCap: coin.market_cap as number | null,
            volume24h: coin.total_volume as number | null,
            change24h: (coin.price_change_percentage_24h ?? null) as number | null,
            change7d: (coin.price_change_percentage_7d_in_currency ?? null) as number | null,
            rsi14: week.length > 15 ? short(TradingAnalyzer.calculateRSI(week)) : null,
          };
        })
        .filter((coin) =>
          coin.price && !isStable(coin.price, coin.change7d) &&
          within(coin.rsi14, want.rsiAbove, want.rsiBelow) &&
          within(coin.volume24h, want.minVolume) &&
          within(coin.marketCap, want.minMarketCap, want.maxMarketCap) &&
          within(coin.change24h, want.minChange24h, want.maxChange24h) &&
          within(coin.change7d, want.minChange7d, want.maxChange7d)
        )
        .sort((a, b) => ((a[sortBy] ?? 0) - (b[sortBy] ?? 0)) * (ascending ? 1 : -1));
      return { matched: matches.length, coins: matches.slice(0, limit) };
    })()),
  }),

  get_technical_levels: tool({
    description: 'Deeper technicals for one coin: average true range (for stop distance), exponential moving averages, Fibonacci levels and candlestick patterns. Use it with get_coin when planning a trade or asked for any of these.',
    inputSchema: z.object({ coin: coinInput, candles: z.enum(['4h', 'daily']).default('daily') }),
    execute: ({ coin: text, candles: size }) => withTimeout((async () => {
      const coin = await findCoin(text);
      status(`Measuring ${coin.name}…`);
      // 30 days is the longest range that still comes in 4-hour candles.
      const [ohlc, chart] = await Promise.all([
        getCoinOHLC(coin.id, 'usd', 30) as Promise<Candle[]>,
        size === 'daily' ? getCoinMarketChart(coin.id, 'usd', 365) : null,
      ]);
      const candles = size === 'daily' ? toDaily(ohlc) : ohlc;
      if (candles.length < 2) throw new Error(`${coin.name} has too little price history for this.`);
      const closes = chart ? (chart.prices as [number, number][]).map(([, price]) => price) : candles.map(([, , , , close]) => close);
      const price = closes[closes.length - 1];
      const atr = averageTrueRange(candles);
      const { levels, ...swing } = fibonacci(candles);
      return {
        coin: coin.name,
        candles: size,
        price: short(price),
        atr14: atr && { usd: short(atr), percentOfPrice: short((atr / price) * 100) },
        // An average over more prices than there are would be a made-up number.
        ema: Object.fromEntries([20, 50, 200].filter((period) => closes.length >= period).map((period) => [period, short(TradingAnalyzer.calculateEMA(closes, period))])),
        fibonacciOfLast30Days: { ...swing, levels: Object.fromEntries(Object.entries(levels).map(([ratio, level]) => [ratio, short(level)])) },
        patterns: candlePatterns(candles),
        note: 'The newest candle is still forming, so a pattern with candlesAgo 0 can change.',
      };
    })()),
  }),

  get_derivatives: tool({
    description: 'Perpetual futures data for one coin: funding rate, open interest and how many accounts are long. Liquidation totals are not available.',
    inputSchema: z.object({ coin: coinInput }),
    execute: ({ coin: text }) => withTimeout((async () => {
      const coin = await findCoin(text);
      status(`Checking ${coin.name} futures…`);
      const price = (await getCoinPrices([coin.id]))[coin.id]?.price;
      if (!price) throw new Error(`${coin.name} has no live price right now.`);
      const futures = await getDerivatives(coin.symbol, price);
      if (!futures) throw new Error(`No futures market was found for ${coin.name}.`);
      return { coin: coin.name, ...futures, reading: 'Positive funding means longs pay shorts.' };
    })()),
  }),

  get_onchain: tool({
    description: 'On-chain data. With a coin: holders and how concentrated they are, the largest trading pools with their liquidity, and recent large transfers for tokens on Ethereum. Without a coin: network fees (gas).',
    inputSchema: z.object({ coin: coinInput.optional() }),
    execute: ({ coin: text }) => withTimeout((async () => {
      if (!text) {
        status('Checking network fees…');
        const prices = await getCoinPrices([...new Set(EVM_CHAINS.map(({ coingeckoId }) => coingeckoId))].sort());
        return { gas: await getGas(prices) };
      }
      const coin = await findCoin(text);
      status(`Looking at ${coin.name} on-chain…`);
      const activity = await getTokenActivity(coin.id);
      if (!activity) return { coin: coin.name, available: false, tip: 'This coin runs on its own network or one not covered here, so there is no token contract to read.' };
      return { coin: coin.name, ...activity, tip: 'A null part did not load. Holders can be exchanges or contracts, so a high share is not always one person.' };
    })()),
  }),

  get_macro_sentiment: tool({
    description: 'The mood of the whole market: the Fear & Greed index, Bitcoin\'s share of the market now and before, and money moving in or out of dollar stablecoins. Token unlock dates are not in here, search the web for those.',
    inputSchema: z.object({}),
    execute: () => withTimeout((async () => {
      status('Reading the market mood…');
      return getMacroSentiment();
    })()),
  }),
});
