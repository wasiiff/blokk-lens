"use client"

import BlockMap from "@/components/coins/BlockMap"
import { Button } from "@/components/ui/button"
import { formatCompact, formatPercent, formatPrice } from "@/lib/format"
import { useMarketCoins } from "@/lib/hooks/useMarketCoins"

export default function MarketMap({ className }: { className?: string }) {
  const { data = [], isLoading, isFetching, refetch } = useMarketCoins()
  const coins = data.filter((coin) => coin.market_cap && coin.price_change_percentage_24h != null)

  return (
    <BlockMap
      className={className}
      loading={isLoading}
      blocks={coins.map((coin) => ({
        id: coin.id,
        href: `/coins/${coin.id}`,
        symbol: coin.symbol.toUpperCase(),
        label: `${coin.name}, ${formatPrice(coin.current_price)}, ${formatPercent(coin.price_change_percentage_24h)} in 24 hours`,
        size: coin.market_cap!,
        change: coin.price_change_percentage_24h,
        detail: formatPrice(coin.current_price),
      }))}
      empty={
        <>
          <p role="alert">Market sizes didn&apos;t load, so the map can&apos;t be drawn.</p>
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? "Loading…" : "Try again"}
          </Button>
        </>
      }
    >
      {(activeId, count) => {
        const coin = coins.find(({ id }) => id === activeId)!
        return (
          <>
            <p>
              <span className="font-semibold text-foreground">{coin.name}</span> {formatPrice(coin.current_price)}, market cap{" "}
              {formatCompact(coin.market_cap, true)}
            </p>
            <p>{count} of the largest coins, 24-hour change</p>
          </>
        )
      }}
    </BlockMap>
  )
}
