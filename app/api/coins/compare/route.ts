import { z } from "zod";
import { coinIdSchema, MAX_COMPARED } from "@/lib/validators/coin";
import { compareCoins } from "@/services/compare";

const idsSchema = z.array(coinIdSchema).min(1).max(MAX_COMPARED);

export async function GET(req: Request) {
    const ids = idsSchema.safeParse(new URL(req.url).searchParams.get("ids")?.split(","));
    if (!ids.success) return Response.json({ error: `Choose 1 to ${MAX_COMPARED} coins.` }, { status: 400 });
    try {
        return Response.json(await compareCoins(ids.data), { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
    } catch (error) {
        console.error("Comparison failed:", error);
        return Response.json({ error: "The figures didn't load." }, { status: 502 });
    }
}
