import { getCoinDetails } from "@/services/crypto-service";
import { NextResponse } from "next/server";
import { coinIdSchema } from "@/lib/validators/coin";

// Cache for coin details
const coinDetailsCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_DURATION = 60000; // 1 minute
const STALE_CACHE_DURATION = 300000; // 5 minutes
const MAX_CACHED = 300;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!coinIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid coin id" }, { status: 400 });
  }
  const now = Date.now();

  // Check fresh cache
  const cached = coinDetailsCache.get(id);
  if (cached && now - cached.timestamp < CACHE_DURATION) {
    return NextResponse.json(cached.data, {
      headers: {
        "X-Cache": "HIT",
        "X-Data-Source": cached.data.source || "cached",
      },
    });
  }

  try {
    const data = await getCoinDetails(id);

    // Update cache
    coinDetailsCache.delete(id);
    coinDetailsCache.set(id, { data, timestamp: now });
    if (coinDetailsCache.size > MAX_CACHED) coinDetailsCache.delete(coinDetailsCache.keys().next().value!);

    return NextResponse.json(data, {
      headers: {
        "X-Cache": "MISS",
        "X-Data-Source": data.source || "unknown",
      },
    });
  } catch (error) {
    console.error(`[Coin API] Error fetching ${id}:`, error);

    // Try stale cache
    if (cached && now - cached.timestamp < STALE_CACHE_DURATION) {
      return NextResponse.json(cached.data, {
        headers: {
          "X-Cache": "STALE",
          "X-Data-Source": "cached",
        },
      });
    }

    return NextResponse.json(
      { error: "Failed to fetch coin details" },
      { status: 500 }
    );
  }
}
