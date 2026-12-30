import type { NextRequest } from "next/server"
import { coinIdSchema } from "@/lib/validators/coin"
import { getCoinPrices } from "@/services/crypto-service"

/** How many `to` coins one `from` coin buys, from their dollar prices. */
export async function GET(request: NextRequest) {
  const from = coinIdSchema.safeParse(request.nextUrl.searchParams.get("from"))
  const to = coinIdSchema.safeParse(request.nextUrl.searchParams.get("to"))
  if (!from.success || !to.success) {
    return Response.json({ error: "Two valid coins are required" }, { status: 400 })
  }

  try {
    // Sorted, so both directions of a pair share one cached price request.
    const prices = await getCoinPrices([...new Set([from.data, to.data])].sort())
    const fromPrice = prices[from.data]?.price
    const toPrice = prices[to.data]?.price
    if (!fromPrice || !toPrice) {
      return Response.json({ error: "No price is available for this pair right now" }, { status: 404 })
    }
    return Response.json(
      { rate: fromPrice / toPrice, fromPrice, toPrice },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" } }
    )
  } catch (error) {
    console.error("Conversion failed:", error)
    return Response.json({ error: "The rate didn't load" }, { status: 502 })
  }
}
