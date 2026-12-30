import type { Candle } from "./trade-outcome";

const DAY = 86_400_000;

/** Merges candles into UTC days. A candle's time is when it closes, so one closing at midnight belongs to the day before. */
export function toDaily(candles: Candle[]): Candle[] {
    const days = new Map<number, Candle>();
    for (const [time, open, high, low, close] of candles) {
        const day = Math.floor((time - 1) / DAY);
        const seen = days.get(day);
        days.set(day, seen ? [time, seen[1], Math.max(seen[2], high), Math.min(seen[3], low), close] : [time, open, high, low, close]);
    }
    return [...days.values()];
}

/** Average true range: how far the price usually travels in one candle, gaps included. Null with too few candles. */
export function averageTrueRange(candles: Candle[], period = 14): number | null {
    if (candles.length <= period) return null;
    const ranges = candles.slice(1).map(([, , high, low], i) => {
        const previousClose = candles[i][4];
        return Math.max(high, previousClose) - Math.min(low, previousClose);
    });
    // Wilder's smoothing, as charting sites use.
    const first = ranges.slice(0, period).reduce((sum, range) => sum + range, 0) / period;
    return ranges.slice(period).reduce((average, range) => (average * (period - 1) + range) / period, first);
}

/** Retracement levels of the largest swing, measured back from where it ended. */
export function fibonacci(candles: Candle[]) {
    const high = candles.reduce((best, candle) => (candle[2] >= best[2] ? candle : best));
    const low = candles.reduce((best, candle) => (candle[3] <= best[3] ? candle : best));
    const swing = high[0] >= low[0] ? ("up" as const) : ("down" as const);
    const [end, back] = swing === "up" ? [high[2], low[3] - high[2]] : [low[3], high[2] - low[3]];
    const levels = Object.fromEntries([0.236, 0.382, 0.5, 0.618, 0.786].map((ratio) => [`${(ratio * 100).toFixed(1)}%`, end + back * ratio]));
    return { swing, high: high[2], low: low[3], levels };
}

/** Well-known shapes in the last few candles, newest first. */
export function candlePatterns(candles: Candle[], recent = 5) {
    const found: { pattern: string; bias: "bullish" | "bearish" | "undecided"; candlesAgo: number }[] = [];
    for (let i = candles.length - 1; i >= Math.max(1, candles.length - recent); i--) {
        const [, open, high, low, close] = candles[i];
        const [, previousOpen, , , previousClose] = candles[i - 1];
        const range = high - low;
        if (range === 0) continue;
        const body = Math.abs(close - open);
        const above = high - Math.max(open, close);
        const below = Math.min(open, close) - low;
        const add = (pattern: string, bias: (typeof found)[number]["bias"]) => found.push({ pattern, bias, candlesAgo: candles.length - 1 - i });

        if (previousClose < previousOpen && close > open && open <= previousClose && close >= previousOpen) add("bullish engulfing", "bullish");
        else if (previousClose > previousOpen && close < open && open >= previousClose && close <= previousOpen) add("bearish engulfing", "bearish");
        else if (body <= range * 0.1) add("doji", "undecided");
        else if (below >= body * 2 && above <= body * 0.5) add("hammer", "bullish");
        else if (above >= body * 2 && below <= body * 0.5) add("shooting star", "bearish");
    }
    return found;
}
