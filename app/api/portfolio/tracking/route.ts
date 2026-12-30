import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { coinIdSchema } from "@/lib/validators/coin";
import { PortfolioCost, PortfolioSnapshot } from "@/models/PortfolioTracking";

const addressSchema = z.string().regex(/^0x[a-fA-F0-9]{40}$/).toLowerCase();
const costSchema = z.object({
    address: addressSchema,
    coinId: coinIdSchema,
    /** Null forgets the price. */
    price: z.number().positive().max(1e12).nullable(),
});

const reject = (status: number, error: string) => Response.json({ error }, { status });
const signedOut = () => reject(401, "Sign in to keep a history.");
const failed = (action: string, error: unknown) => {
    console.error(`Portfolio tracking ${action} failed:`, error);
    return reject(500, "Your saved figures didn't answer. Try again in a moment.");
};

/** Daily values and buy prices the signed-in user keeps for one wallet. */
export async function GET(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return signedOut();

        const address = addressSchema.safeParse(new URL(req.url).searchParams.get("address"));
        if (!address.success) return reject(400, "A valid wallet address is required.");

        await connectDB();
        const key = { userId: session.user.id, walletAddress: address.data };
        const [history, costs] = await Promise.all([
            PortfolioSnapshot.find(key).sort({ day: -1 }).limit(365).lean(),
            PortfolioCost.find(key).lean(),
        ]);
        return Response.json({
            history: history.reverse().map(({ day, value }) => ({ day, value })),
            costs: Object.fromEntries(costs.map(({ coinId, price }) => [coinId, price])),
        });
    } catch (error) {
        return failed("read", error);
    }
}

export async function PUT(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return signedOut();

        const parsed = costSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) return reject(400, "Enter a price above 0.");
        const { address, coinId, price } = parsed.data;

        await connectDB();
        const key = { userId: session.user.id, walletAddress: address, coinId };
        if (price === null) await PortfolioCost.deleteOne(key);
        else await PortfolioCost.updateOne(key, { $set: { price } }, { upsert: true });
        return Response.json({ success: true });
    } catch (error) {
        return failed("save", error);
    }
}
