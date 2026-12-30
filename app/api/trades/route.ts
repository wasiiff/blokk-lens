import { getServerSession } from "next-auth";
import { isValidObjectId } from "mongoose";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { tradeSetupSchema } from "@/lib/validators/trade";
import Trade from "@/models/Trade";
import { compareCoins } from "@/services/compare";
import { settleTrades } from "@/services/trades";

const MAX_TRADES = 200;

const reject = (status: number, error: string) => Response.json({ error }, { status });
const signedOut = () => reject(401, "Sign in to use your journal.");
const failed = (action: string, error: unknown) => {
    console.error(`Trade ${action} failed:`, error);
    return reject(500, "Your journal didn't answer. Try again in a moment.");
};

/** The signed-in user's trades, brought up to date first, with live prices for the unfinished ones. */
export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return signedOut();

        await settleTrades(session.user.id);
        const trades = await Trade.find({ userId: session.user.id }).sort({ createdAt: -1 }).lean();
        const ids = [...new Set(trades.filter(({ status }) => status === "waiting" || status === "open").map(({ coinId }) => coinId))];
        const coins = ids.length
            ? await compareCoins(ids).catch((error) => {
                console.error("Journal prices didn't load:", error);
                return [];
            })
            : [];
        return Response.json({ trades, prices: Object.fromEntries(coins.map(({ id, price }) => [id, price])) });
    } catch (error) {
        return failed("list", error);
    }
}

/** Saves a setup from the chat. Saving the same one again changes nothing. */
export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return signedOut();

        const parsed = tradeSetupSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) return reject(400, "This setup can't be saved.");
        const { id: setupId, ...setup } = parsed.data;
        const userId = session.user.id;

        await connectDB();
        if ((await Trade.countDocuments({ userId })) >= MAX_TRADES) {
            return reject(400, `A journal holds up to ${MAX_TRADES} trades. Delete some to add more.`);
        }
        await Trade.updateOne({ userId, setupId }, { $setOnInsert: setup }, { upsert: true });
        return Response.json({ success: true }, { status: 201 });
    } catch (error) {
        return failed("save", error);
    }
}

/** Closes an open trade at the current price. */
export async function PATCH(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return signedOut();

        const id = new URL(req.url).searchParams.get("id");
        if (!isValidObjectId(id)) return reject(400, "Trade id is required.");

        // The stop or target may have been hit since the page loaded, and that comes first.
        await settleTrades(session.user.id);
        const trade = await Trade.findOne({ _id: id, userId: session.user.id });
        if (!trade) return reject(404, "This trade is no longer in your journal.");
        if (trade.status !== "open") return reject(409, "Only an open trade can be closed.");

        const price = (await compareCoins([trade.coinId]))[0]?.price;
        if (!price) return reject(502, "There's no live price right now. Try again in a moment.");
        await Trade.updateOne({ _id: id, status: "open" }, { $set: { status: "closed", exitPrice: price, closedAt: new Date() } });
        return Response.json({ success: true });
    } catch (error) {
        return failed("close", error);
    }
}

export async function DELETE(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return signedOut();

        const id = new URL(req.url).searchParams.get("id");
        if (!isValidObjectId(id)) return reject(400, "Trade id is required.");

        await connectDB();
        await Trade.deleteOne({ _id: id, userId: session.user.id });
        return Response.json({ success: true });
    } catch (error) {
        return failed("delete", error);
    }
}
