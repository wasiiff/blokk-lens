import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import Favorite from "@/models/Favorites";
import { getCoinsByIds } from "@/services/crypto-service";

/** The signed-in user's watchlist with live prices. */
export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session) {
            return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        await connectDB();
        const favorites = await Favorite.find({ userId: session.user.id });
        return Response.json(await getCoinsByIds(favorites.map((f) => f.coinId)));
    } catch (error) {
        // An error, not an empty list, so the page never claims the watchlist is empty.
        console.error("Error fetching favorites:", error);
        return Response.json({ error: "Watchlist prices didn't load" }, { status: 502 });
    }
}
