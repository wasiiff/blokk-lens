import { NextRequest, NextResponse } from "next/server"
import { coinIdSchema } from "@/lib/validators/coin"

const BASE_URL = process.env.COINGECKO_BASE_URL || "https://api.coingecko.com/api/v3"

// Shared global price cache (same as prices API)
const globalPriceCache = new Map<string, { price: number; timestamp: number }>()
const CACHE_DURATION = 180000 // 3 minutes
const STALE_CACHE_DURATION = 1800000 // 30 minutes

// Rate limiting
const lastFetchTime = { timestamp: 0 }
const MIN_FETCH_INTERVAL = 5000 // 5 seconds between CoinGecko calls

async function fetchPricesFromCoinGecko(coinIds: string[]): Promise<Record<string, number>> {
  const now = Date.now()
  
  // Check if we need to wait
  const timeSinceLastFetch = now - lastFetchTime.timestamp
  if (timeSinceLastFetch < MIN_FETCH_INTERVAL) {
    const waitTime = MIN_FETCH_INTERVAL - timeSinceLastFetch
    console.log(`[Convert API] Waiting ${waitTime}ms before next fetch`)
    await new Promise(resolve => setTimeout(resolve, waitTime))
  }
  
  const uniqueIds = [...new Set(coinIds)]
  const idsParam = uniqueIds.join(',')
  
  const url = `${BASE_URL}/simple/price?ids=${idsParam}&vs_currencies=usd`
  console.log(`[Convert API] Fetching: ${url}`)
  
  lastFetchTime.timestamp = Date.now()
  
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  })
  
  if (!response.ok) {
    throw new Error(`CoinGecko API error: ${response.status}`)
  }
  
  const data = await response.json()
  const prices: Record<string, number> = {}
  
  // Update global cache
  for (const [coinId, priceData] of Object.entries(data)) {
    const price = (priceData as any).usd
    if (price !== undefined) {
      prices[coinId] = price
      globalPriceCache.set(coinId, { price, timestamp: Date.now() })
    }
  }
  
  return prices
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const fromId = searchParams.get("from")
    const toId = searchParams.get("to")

    console.log(`[Convert API] Request: from=${fromId}, to=${toId}`)

    if (!fromId || !toId) {
      return NextResponse.json(
        { error: "Missing from or to parameter" },
        { status: 400 }
      )
    }

    if (!coinIdSchema.safeParse(fromId).success || !coinIdSchema.safeParse(toId).success) {
      return NextResponse.json({ error: "Invalid coin id" }, { status: 400 })
    }

    // Same coin conversion
    if (fromId === toId) {
      return NextResponse.json({
        rate: 1,
        fromPrice: 1,
        toPrice: 1,
        from: fromId,
        to: toId,
        cached: false,
      }, {
        headers: {
          'Cache-Control': 'public, s-maxage=300',
        }
      })
    }

    const now = Date.now()
    const coinIds = [fromId, toId]
    const prices: Record<string, number> = {}
    const missingIds: string[] = []
    
    // Check cache for each coin
    for (const coinId of coinIds) {
      const cached = globalPriceCache.get(coinId)
      
      if (cached) {
        const age = now - cached.timestamp
        
        if (age < CACHE_DURATION) {
          // Fresh cache
          prices[coinId] = cached.price
          console.log(`[Convert API] Fresh cache hit for ${coinId}`)
        } else if (age < STALE_CACHE_DURATION) {
          // Stale but usable
          prices[coinId] = cached.price
          console.log(`[Convert API] Stale cache hit for ${coinId}`)
        } else {
          // Too old
          missingIds.push(coinId)
        }
      } else {
        missingIds.push(coinId)
      }
    }
    
    // If we have all prices from cache, return immediately
    if (missingIds.length === 0) {
      const fromPrice = prices[fromId]
      const toPrice = prices[toId]
      const rate = fromPrice / toPrice
      
      console.log(`[Convert API] All prices from cache, rate=${rate}`)
      
      return NextResponse.json({
        rate,
        fromPrice,
        toPrice,
        from: fromId,
        to: toId,
        cached: true,
      }, {
        headers: {
          'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=1800',
        }
      })
    }
    
    // Fetch missing prices
    try {
      const freshPrices = await fetchPricesFromCoinGecko(missingIds)
      
      // Merge with cached prices
      Object.assign(prices, freshPrices)
      
      const fromPrice = prices[fromId]
      const toPrice = prices[toId]

      if (!fromPrice || !toPrice) {
        console.error(`[Convert API] Missing prices - fromPrice: ${fromPrice}, toPrice: ${toPrice}`)
        return NextResponse.json(
          { 
            error: "Could not fetch prices for one or both coins",
            details: `Missing: ${!fromPrice ? fromId : ''} ${!toPrice ? toId : ''}`,
            availableCoins: Object.keys(prices)
          },
          { status: 404 }
        )
      }

      const rate = fromPrice / toPrice

      console.log(`[Convert API] Success: rate=${rate}`)

      return NextResponse.json({
        rate,
        fromPrice,
        toPrice,
        from: fromId,
        to: toId,
        cached: false,
      }, {
        headers: {
          'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=1800',
        }
      })
    } catch (error) {
      console.error("[Convert API] Fetch error:", error)
      
      // If we have stale cache for missing IDs, use it
      const hasStaleForMissing = missingIds.every(id => {
        const cached = globalPriceCache.get(id)
        if (cached && now - cached.timestamp < STALE_CACHE_DURATION) {
          prices[id] = cached.price
          return true
        }
        return false
      })
      
      if (hasStaleForMissing && prices[fromId] && prices[toId]) {
        const rate = prices[fromId] / prices[toId]
        console.log(`[Convert API] Using stale cache after error, rate=${rate}`)
        
        return NextResponse.json({
          rate,
          fromPrice: prices[fromId],
          toPrice: prices[toId],
          from: fromId,
          to: toId,
          cached: true,
          stale: true,
        }, {
          headers: {
            'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=1800',
          }
        })
      }
      
      return NextResponse.json(
        { error: "Rate limit exceeded. Please try again in a moment." },
        { status: 429 }
      )
    }
  } catch (error) {
    console.error("[Convert API] Unexpected error:", error)
    return NextResponse.json(
      { error: "Failed to fetch conversion rate" },
      { status: 500 }
    )
  }
}
