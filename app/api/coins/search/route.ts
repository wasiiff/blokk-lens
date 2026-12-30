import { getCoinsByIds, searchCoins } from "@/services/crypto-service";

const MAX_RESULTS = 25;

/** Coins matching `query`, largest market cap first, in the same shape as /api/coins/market. */
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams.get("query")?.trim().slice(0, 60);
  if (!query) return Response.json([]);

  try {
    const { coins = [] } = await searchCoins(query);
    const ids = (coins as { id: string }[]).slice(0, MAX_RESULTS).map((coin) => coin.id);
    return Response.json(await getCoinsByIds(ids), {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch (error) {
    console.error("Coin search failed:", error);
    return Response.json({ error: "Search is unavailable right now" }, { status: 502 });
  }
}
