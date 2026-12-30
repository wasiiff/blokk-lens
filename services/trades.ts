import { connectDB } from "@/lib/db";
import { followTrade, type Candle } from "@/lib/trade-outcome";
import Trade from "@/models/Trade";
import { getCoinOHLC } from "./coingecko";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** The shortest candles cover 30 minutes, so there is nothing new to see before that. */
const RECHECK_AFTER = 30 * MINUTE;
/** Free CoinGecko plans allow about 30 calls a minute. The rest wait for the next visit. */
const COINS_PER_VISIT = 10;
const OHLC_RANGES = [1, 7, 14, 30, 90, 180, 365];

/**
 * Compares unfinished trades with the prices since the last look, and saves what happened.
 * shortcut: candles widen from 30 minutes to 4 hours after a day away, and to 4 days after 30, so the
 * first one after saving can be skipped. A scheduled check every few hours would close that gap.
 */
export async function settleTrades(userId: string) {
    await connectDB();
    const due = await Trade.find({ userId, status: { $in: ["waiting", "open"] }, checkedAt: { $lte: new Date(Date.now() - RECHECK_AFTER) } }).sort({ checkedAt: 1 });
    const coinIds = [...new Set(due.map((trade) => trade.coinId))].slice(0, COINS_PER_VISIT);

    await Promise.all(coinIds.map(async (coinId) => {
        const trades = due.filter((trade) => trade.coinId === coinId);
        const age = (Date.now() - trades[0].checkedAt.getTime()) / DAY;
        try {
            const candles: Candle[] = await getCoinOHLC(coinId, "usd", OHLC_RANGES.find((days) => days > age) ?? 365);
            const last = candles.at(-1);
            if (!last) return;
            await Promise.all(trades.map((trade) => {
                const { status, enteredAt, closedAt, exitPrice } = followTrade(
                    { direction: trade.direction, entry: trade.entry, stop: trade.stop, target: trade.target, status: trade.status, savedAt: trade.createdAt.getTime(), enteredAt: trade.enteredAt?.getTime() },
                    candles
                );
                // The status check keeps a trade someone closed meanwhile as they left it.
                return Trade.updateOne(
                    { _id: trade._id, status: trade.status },
                    { $set: { status, enteredAt, closedAt, exitPrice, checkedAt: new Date(Math.max(last[0], trade.checkedAt.getTime())) } }
                );
            }));
        } catch (error) {
            console.error(`Trades on ${coinId} not checked:`, error);
        }
    }));
}
