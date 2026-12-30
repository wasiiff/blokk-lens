"use client"

import BlockMap from "@/components/coins/BlockMap"
import { formatPercent } from "@/lib/format"
import { usd, type Holding } from "./types"

/** Every coin in the wallet drawn to scale, added up across networks. */
export default function PortfolioChart({ balances, totalValue }: { balances: Holding[]; totalValue: number }) {
  const coins = new Map<string, Holding>()
  for (const holding of balances) {
    const seen = coins.get(holding.coingeckoId)
    coins.set(holding.coingeckoId, seen ? { ...seen, value: seen.value + holding.value } : holding)
  }

  return (
    <BlockMap
      className="h-90 lg:h-105"
      blocks={[...coins.values()].map((coin) => ({
        id: coin.coingeckoId,
        href: `/coins/${coin.coingeckoId}`,
        symbol: coin.symbol,
        label: `${coin.symbol}, ${usd(coin.value)}, ${formatPercent(coin.change24h)} in 24 hours`,
        size: coin.value,
        change: coin.change24h,
        detail: usd(coin.value),
      }))}
      empty={<p>None of these holdings has a price yet, so there&apos;s nothing to draw.</p>}
    >
      {(activeId) => {
        const coin = coins.get(activeId)!
        return (
          <>
            <p>
              <span className="font-semibold text-foreground">{coin.symbol}</span> {usd(coin.value)}, {((coin.value / totalValue) * 100).toFixed(1)}% of
              your portfolio
            </p>
            <p>Sized by value, coloured by 24-hour change</p>
          </>
        )
      }}
    </BlockMap>
  )
}
