import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { coinIdSchema } from "@/lib/validators/coin";
import Favorites from "@/models/Favorites";

const MAX_FAVORITES = 250; // One CoinGecko price request covers this many.

const unauthorized = () => Response.json({ error: "Unauthorized" }, { status: 401 });
const failed = (action: string, error: unknown) => {
    console.error(`Watchlist ${action} failed:`, error);
    return Response.json({ error: "Your watchlist wasn't updated. Try again." }, { status: 500 });
};

export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return unauthorized();

        await connectDB();
        return Response.json(await Favorites.find({ userId: session.user.id }));
    } catch (error) {
        return failed("read", error);
    }
}

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return unauthorized();

        const coinId = coinIdSchema.safeParse((await req.json().catch(() => null))?.coinId);
        if (!coinId.success) return Response.json({ error: "coinId is required" }, { status: 400 });

        await connectDB();
        if ((await Favorites.countDocuments({ userId: session.user.id })) >= MAX_FAVORITES) {
            return Response.json({ error: `A watchlist holds up to ${MAX_FAVORITES} coins.` }, { status: 400 });
        }

        const key = { userId: session.user.id, coinId: coinId.data };
        const favorite = await Favorites.findOneAndUpdate(
            key,
            { $setOnInsert: { chainId: "ethereum", address: "0x0" } },
            { upsert: true, returnDocument: "after" }
        );
        return Response.json(favorite);
    } catch (error) {
        return failed("add", error);
    }
}

export async function DELETE(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) return unauthorized();

        const coinId = new URL(req.url).searchParams.get("coinId");
        if (!coinId) return Response.json({ error: "coinId is required" }, { status: 400 });

        await connectDB();
        await Favorites.deleteOne({ coinId, userId: session.user.id });
        return Response.json({ success: true });
    } catch (error) {
        return failed("remove", error);
    }
}
