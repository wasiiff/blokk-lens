export type TradeStatus = "waiting" | "open" | "target" | "stopped" | "closed";

/** [closing time, open, high, low, close] */
export type Candle = [number, number, number, number, number];

interface Levels {
    entry: number;
    stop: number;
    target: number;
}

interface FollowedTrade extends Levels {
    direction: "long" | "short";
    status: TradeStatus;
    savedAt: number;
    enteredAt?: number;
}

/**
 * Plays candles against a trade: first it waits for the entry price, then for the stop or the target.
 * A candle doesn't say which price came first, so doubt always counts against the trade.
 */
export function followTrade(trade: FollowedTrade, candles: Candle[]) {
    let { status, enteredAt } = trade;
    let closedAt: number | undefined;
    let exitPrice: number | undefined;

    for (let i = 1; i < candles.length && (status === "waiting" || status === "open"); i++) {
        const [start, , , , previousClose] = candles[i - 1];
        const [end, , high, low] = candles[i];
        // A candle that began before the trade also holds older prices.
        if (start < (enteredAt ?? trade.savedAt)) continue;

        const isLong = trade.direction === "long";
        const stopHit = isLong ? low <= trade.stop : high >= trade.stop;
        const targetHit = isLong ? high >= trade.target : low <= trade.target;

        if (status === "waiting") {
            if (Math.min(low, previousClose) > trade.entry || Math.max(high, previousClose) < trade.entry) continue;
            status = "open";
            enteredAt = end;
            // The target may have been touched before the entry, so it can't count in this candle.
            if (!stopHit) continue;
        }
        if (stopHit || targetHit) {
            status = stopHit ? "stopped" : "target";
            exitPrice = stopHit ? trade.stop : trade.target;
            closedAt = end;
        }
    }
    return { status, enteredAt, closedAt, exitPrice };
}

/** Gained or lost per 1 risked: 2 means twice the risk was won, -1 means the stop was hit. */
export const resultPerRisk = ({ entry, stop }: Pick<Levels, "entry" | "stop">, price: number) => (price - entry) / (entry - stop);

export const rewardToRisk = (levels: Levels) => resultPerRisk(levels, levels.target);

/** How the finished trades went, measured per 1 risked. Null when none has finished. */
export function journalStats<T extends Levels & { exitPrice?: number }>(trades: T[]) {
    const finished = trades
        .filter((trade) => trade.exitPrice != null)
        .map((trade) => ({ trade, result: resultPerRisk(trade, trade.exitPrice!) }))
        .sort((a, b) => b.result - a.result);
    if (finished.length === 0) return null;
    const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    return {
        finished: finished.length,
        winRate: (finished.filter(({ result }) => result > 0).length / finished.length) * 100,
        averageResult: average(finished.map(({ result }) => result)),
        averagePlannedReward: average(finished.map(({ trade }) => rewardToRisk(trade))),
        best: finished[0],
        worst: finished[finished.length - 1],
    };
}
