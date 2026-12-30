"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { formatCompact, formatPercent, formatPrice, roundPercent } from "@/lib/format"
import { useMarketCoins } from "@/lib/hooks/useMarketCoins"
import { treemap } from "@/lib/treemap"

const MAX_TILES = 24
const MIN_TILE_SIDE = 28

/** Deeper colour for a bigger move, full strength at 6%. Always dark enough for white text. */
function tileColor(change: number) {
  const move = roundPercent(change)
  if (move === 0) return "oklch(0.36 0 0)"
  const strength = Math.min(Math.abs(move) / 6, 1)
  return `oklch(${0.39 + strength * 0.09} ${0.085 + strength * 0.075} ${move > 0 ? 155 : 25})`
}

export default function MarketMap() {
  const { data, isLoading, isFetching, refetch } = useMarketCoins()
  const mapRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(mapRef.current!)
    return () => observer.disconnect()
  }, [])

  const coins = (data ?? [])
    .filter((coin) => coin.market_cap && coin.price_change_percentage_24h != null)
    .sort((a, b) => b.market_cap! - a.market_cap!)
    .slice(0, MAX_TILES)
  const layout = () => treemap(coins, (coin) => coin.market_cap!, size.width, size.height)
  let tiles = layout()
  // Drop the smallest coins until every block is big enough to tap.
  while (tiles.some((tile) => Math.min(tile.width, tile.height) < MIN_TILE_SIDE)) {
    coins.pop()
    tiles = layout()
  }
  const active = coins.find((coin) => coin.id === activeId) ?? coins[0]

  return (
    <div>
      <div ref={mapRef} className="relative h-105 lg:h-115" onMouseLeave={() => setActiveId(null)}>
        {tiles.map(({ item: coin, x, y, width, height }) => {
          const change = coin.price_change_percentage_24h
          const symbol = coin.symbol.toUpperCase()
          const fontSize = Math.min(width / (symbol.length * 0.95), height / 3.2, 88)
          const showSymbol = fontSize >= 9
          const showChange = width >= 64 && height >= 52
          return (
            <Link
              key={coin.id}
              href={`/coins/${coin.id}`}
              aria-label={`${coin.name}, ${formatPrice(coin.current_price)}, ${formatPercent(change)} in 24 hours`}
              onMouseEnter={() => setActiveId(coin.id)}
              onFocus={() => setActiveId(coin.id)}
              className="group absolute p-px focus-visible:z-10 focus-visible:outline-none"
              style={{ left: x, top: y, width, height }}
            >
              <span
                className="flex h-full flex-col justify-between overflow-hidden rounded-[3px] text-white transition-[filter] duration-150 group-hover:brightness-125 group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background"
                style={{ backgroundColor: tileColor(change ?? 0), padding: showChange ? Math.min(width * 0.06, 20) : 3 }}
              >
                {showSymbol && (
                  <span className="font-display font-extrabold leading-none tracking-tight" style={{ fontSize }}>
                    {symbol}
                  </span>
                )}
                {showChange && (
                  <span className="flex flex-wrap justify-between gap-x-3 text-xs font-medium tabular-nums sm:text-sm">
                    {formatPercent(change)}
                    {width >= 180 && <span>{formatPrice(coin.current_price)}</span>}
                  </span>
                )}
              </span>
            </Link>
          )
        })}

        {tiles.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-4 rounded-[3px] bg-muted px-6 text-center text-sm text-muted-foreground">
            {isLoading || coins.length > 0 ? (
              <p role="status">Loading the market…</p>
            ) : (
              <>
                <p role="alert">Market sizes didn&apos;t load, so the map can&apos;t be drawn.</p>
                <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
                  {isFetching ? "Loading..." : "Try again"}
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex min-h-12 flex-wrap items-baseline justify-between gap-x-8 gap-y-1 text-sm text-muted-foreground sm:min-h-6">
        {active && (
          <>
            <p className="tabular-nums">
              <span className="font-semibold text-foreground">{active.name}</span>{" "}
              {formatPrice(active.current_price)}, market cap {formatCompact(active.market_cap, true)}
            </p>
            <p>{coins.length} of the largest coins, 24-hour change</p>
          </>
        )}
      </div>
    </div>
  )
}
