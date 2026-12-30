import { getCoinMarketChart } from "./crypto-service";
import { TradingAnalyzer } from "./trading-analysis";

/** Days of prices the slowest indicator (SMA 50) needs before a signal means anything. */
export const WARM_UP = 50;

interface Trade {
  type: "buy" | "sell";
  price: number;
  /** Position in the price list. */
  index: number;
  confidence: number;
  /** Sells only: dollars gained or lost since the matching buy. */
  profit?: number;
}

/**
 * Trades daily closes on the technical signals, all in or all out, with no fees or slippage.
 * A trade is one buy and the sell that closes it. A position still open at the end is closed at the last price.
 */
export function runBacktest(
  prices: number[],
  { initialCapital, minConfidence, start = WARM_UP }: { initialCapital: number; minConfidence: number; start?: number }
) {
  let cash = initialCapital;
  let units = 0;
  let cost = 0;
  let peak = initialCapital;
  let maxDrawdown = 0;
  const trades: Trade[] = [];
  const returns: number[] = [];

  const sell = (index: number, confidence: number) => {
    cash = units * prices[index];
    units = 0;
    const profit = cash - cost;
    returns.push((profit / cost) * 100);
    trades.push({ type: "sell", price: prices[index], index, confidence, profit });
  };

  const last = prices.length - 1;
  for (let i = Math.max(start, WARM_UP); i <= last; i++) {
    const { signal, confidence } = TradingAnalyzer.generateSignals(
      TradingAnalyzer.analyzePriceData(prices.slice(0, i + 1)),
      prices[i]
    );

    if (i === last) {
      if (units > 0) sell(i, confidence);
    } else if (signal === "buy" && units === 0 && confidence >= minConfidence) {
      cost = cash;
      units = cash / prices[i];
      cash = 0;
      trades.push({ type: "buy", price: prices[i], index: i, confidence });
    } else if (signal === "sell" && units > 0 && confidence >= minConfidence) {
      sell(i, confidence);
    }

    const equity = cash + units * prices[i];
    peak = Math.max(peak, equity);
    maxDrawdown = Math.max(maxDrawdown, ((peak - equity) / peak) * 100);
  }

  const winningTrades = returns.filter((r) => r > 0).length;
  const average = returns.reduce((sum, r) => sum + r, 0) / (returns.length || 1);
  const deviation = Math.sqrt(returns.reduce((sum, r) => sum + (r - average) ** 2, 0) / (returns.length || 1));

  return {
    finalCapital: cash,
    totalReturn: ((cash - initialCapital) / initialCapital) * 100,
    totalTrades: returns.length,
    winningTrades,
    losingTrades: returns.length - winningTrades,
    winRate: returns.length ? (winningTrades / returns.length) * 100 : 0,
    maxDrawdown,
    /** Average trade return over its spread. One trade has no spread, so it has no ratio. */
    sharpeRatio: deviation > 0 ? average / deviation : undefined,
    trades,
  };
}

/** Backtests the last `days` days of a coin. Null when it has too little price history. */
export async function backtestCoin(coinId: string, days: number, options: { initialCapital: number; minConfidence: number }) {
  // Over 90 days both providers send daily prices. The extra days warm the indicators up,
  // except on the 1-year range, where 365 days is all the free data plan allows.
  const chart = await getCoinMarketChart(coinId, "usd", Math.min(365, Math.max(91, days + WARM_UP)));
  const points = (chart?.prices ?? []) as [number, number][];
  if (points.length <= WARM_UP) return null;

  const start = Math.max(WARM_UP, points.length - days);
  const result = runBacktest(points.map(([, price]) => price), { ...options, start });
  return { ...result, points, start };
}
