import { getServerSession } from "next-auth";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { alertDirection } from "@/lib/alerts";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { newAlertSchema } from "@/lib/validators/alert";
import Alert from "@/models/Alert";
import Trade from "@/models/Trade";
import { checkAlerts } from "@/services/alerts";
import { compareCoins } from "@/services/compare";
import { settleTrades } from "@/services/trades";

const MAX_ALERTS = 100;
/** Results of older trades are no longer news. */
const NEWS_DAYS = 7;

const seenSchema = z.object({ ids: z.array(z.string().refine(isValidObjectId)).min(1).max(300) });

const reject = (status: number, error: string) => Response.json({ error }, { status });
const signedOut = () => reject(401, "Sign in to use alerts.");
const failed = (action: string, error: unknown) => {
    console.error(`Alert ${action} failed:`, error);
    return reject(500, "Your alerts didn't answer. Try again in a moment.");
};

/** The signed-in user's alerts and recently finished trades, checked against live prices first. */
export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return signedOut();
        const userId = session.user.id;

        const [prices] = await Promise.all([checkAlerts(userId), settleTrades(userId)]);
        const [alerts, trades, running] = await Promise.all([
            Alert.find({ userId }).sort({ createdAt: -1 }).lean(),
            Trade.find({ userId, status: { $in: ["target", "stopped"] }, closedAt: { $gte: new Date(Date.now() - NEWS_DAYS * 86_400_000) } }).sort({ closedAt: -1 }).lean(),
            Trade.countDocuments({ userId, status: { $in: ["waiting", "open"] } }),
        ]);
        return Response.json({ alerts, prices, trades, watching: running > 0 || alerts.some(({ triggeredAt }) => !triggeredAt) });
    } catch (error) {
        return failed("list", error);
    }
}

/** Watches for a price. The live price decides whether that means rising or falling to it. */
export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return signedOut();
        const userId = session.user.id;

        const parsed = newAlertSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) return reject(400, "Enter a price above 0.");
        const { id: requestId, coinId, price } = parsed.data;

        await connectDB();
        if (await Alert.exists({ userId, requestId })) return Response.json({ success: true });
        if ((await Alert.countDocuments({ userId })) >= MAX_ALERTS) return reject(400, `You can keep up to ${MAX_ALERTS} alerts. Delete some to add more.`);

        const coin = (await compareCoins([coinId]))[0];
        if (!coin?.price) return reject(502, "There's no live price for this coin right now. Try again in a moment.");
        const direction = alertDirection(price, coin.price);
        if (!direction) return reject(400, "That is the price right now. Pick a higher or lower one.");

        await Alert.updateOne({ userId, requestId }, { $setOnInsert: { coinId, symbol: coin.symbol, name: coin.name, direction, price } }, { upsert: true });
        return Response.json({ success: true }, { status: 201 });
    } catch (error) {
        return failed("save", error);
    }
}

/** Marks notifications as read. */
export async function PATCH(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return signedOut();

        const parsed = seenSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) return reject(400, "Nothing to mark as read.");

        await connectDB();
        const unread = { _id: { $in: parsed.data.ids }, userId: session.user.id, seenAt: null };
        const update = { $set: { seenAt: new Date() } };
        await Promise.all([Alert.updateMany(unread, update), Trade.updateMany(unread, update)]);
        return Response.json({ success: true });
    } catch (error) {
        return failed("update", error);
    }
}

export async function DELETE(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return signedOut();

        const id = new URL(req.url).searchParams.get("id");
        if (!isValidObjectId(id)) return reject(400, "Alert id is required.");

        await connectDB();
        await Alert.deleteOne({ _id: id, userId: session.user.id });
        return Response.json({ success: true });
    } catch (error) {
        return failed("delete", error);
    }
}
