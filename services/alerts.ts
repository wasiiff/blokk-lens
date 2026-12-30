import { alertReached } from "@/lib/alerts";
import { connectDB } from "@/lib/db";
import Alert from "@/models/Alert";
import { getCoinPrices } from "./crypto-service";

const COINS_PER_REQUEST = 250;

/**
 * Marks waiting alerts whose price has been reached, for one user or for everyone, and returns the prices it saw.
 * shortcut: it compares the price at each check, so a spike that comes and goes between two checks is missed.
 */
export async function checkAlerts(userId?: string): Promise<Record<string, number>> {
    await connectDB();
    const waiting = await Alert.find({ ...(userId && { userId }), triggeredAt: null }).lean();
    const ids = [...new Set(waiting.map(({ coinId }) => coinId))].sort();

    const prices: Record<string, number> = {};
    for (let i = 0; i < ids.length; i += COINS_PER_REQUEST) {
        try {
            const found = await getCoinPrices(ids.slice(i, i + COINS_PER_REQUEST));
            for (const [id, { price }] of Object.entries(found)) prices[id] = price;
        } catch (error) {
            console.error("Alert prices didn't load:", error);
        }
    }

    const reached = waiting.filter((alert) => prices[alert.coinId] && alertReached(alert, prices[alert.coinId]));
    if (reached.length > 0) {
        await Alert.bulkWrite(reached.map(({ _id, coinId }) => ({
            // The second condition keeps the first time when two checks overlap.
            updateOne: { filter: { _id, triggeredAt: null }, update: { $set: { triggeredAt: new Date(), triggeredPrice: prices[coinId] } } },
        })));
    }
    return prices;
}
