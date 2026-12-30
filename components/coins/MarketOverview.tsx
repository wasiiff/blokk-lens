"use client"

import { useQuery } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { CoinCardSkeleton } from "@/components/ui/skeleton"
import { useFavorites } from "@/lib/hooks/useFavorites"
import { COINS_PER_LOAD, useMarketCoins } from "@/lib/hooks/useMarketCoins"
import { fetchGlobalMarketData, searchMarketCoins } from "@/services/queries"
import type { MarketCoin } from "@/types/types"
import CoinCard from "./CoinCard"

const MAX_COINS_ACCESSIBLE = 10000 // CoinGecko API limitation
export const COIN_GRID = "grid grid-cols-1 pr-px pb-px sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"

export type CoinSort = "size" | "up" | "down" | "volume"

// Coins with no figure sort last.
const SORT_VALUE: Record<CoinSort, (coin: MarketCoin) => number> = {
  size: (coin) => coin.market_cap || -Infinity,
  up: (coin) => coin.price_change_percentage_24h ?? -Infinity,
  down: (coin) => -(coin.price_change_percentage_24h ?? Infinity),
  volume: (coin) => coin.total_volume || -Infinity,
}

function sortCoins(coins: MarketCoin[], sort: CoinSort) {
  const value = SORT_VALUE[sort]
  return coins.toSorted((a, b) => value(b) - value(a) || 0)
}

interface MarketOverviewProps {
  searchQuery: string
  sort: CoinSort
}

export default function MarketOverview({ searchQuery, sort }: MarketOverviewProps) {
  const isSearching = searchQuery.length > 0
  const { favoriteIds, toggleFavorite, toggleFailed } = useFavorites()
  const market = useMarketCoins()
  const search = useQuery({
    queryKey: ["search-coins", searchQuery],
    queryFn: () => searchMarketCoins(searchQuery),
    enabled: isSearching,
  })
  const { data: globalData } = useQuery({ queryKey: ["global-market-data"], queryFn: fetchGlobalMarketData })

  const total = Math.min(globalData?.data?.active_cryptocurrencies || MAX_COINS_ACCESSIBLE, MAX_COINS_ACCESSIBLE)
  const active = isSearching ? search : market
  const coins = sortCoins(active.data ?? [], sort)

  if (active.isLoading) {
    return (
      <div role="status" aria-label="Loading coins">
        <p className="mb-4 text-sm text-muted-foreground">{isSearching ? "Searching…" : "Loading coins…"}</p>
        <div className={COIN_GRID}>
          {Array.from({ length: 12 }, (_, i) => (
            <CoinCardSkeleton key={i} />
          ))}
        </div>
      </div>
    )
  }

  if (coins.length === 0) {
    return (
      <div className="border border-border bg-card px-6 py-16 text-center">
        <p role="status" className="font-semibold">
          {active.isError
            ? isSearching
              ? "Search didn't load."
              : "The coin list didn't load."
            : isSearching
              ? `No coin matches “${searchQuery}”.`
              : "No coins available."}
        </p>
        {isSearching && !active.isError ? (
          <p className="mt-1 text-sm text-muted-foreground">Check the spelling, or try its symbol, like BTC.</p>
        ) : (
          <Button variant="outline" className="mt-5 h-11 px-5" onClick={() => active.refetch()} disabled={active.isFetching}>
            {active.isFetching ? "Loading…" : "Try again"}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div>
      <p role="status" className="mb-4 text-sm text-muted-foreground tabular-nums">
        {isSearching
          ? `${coins.length} ${coins.length === 1 ? "match" : "matches"} for “${searchQuery}”`
          : `${coins.length.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} coins loaded${sort === "size" ? "" : ", sorted among those"}. Lines show the last 7 days.`}
      </p>

      {toggleFailed && <p role="alert" className="mb-4 text-sm">Your watchlist wasn&apos;t updated. Try the star again.</p>}

      <div className={COIN_GRID}>
        {coins.map((coin) => (
          <CoinCard
            key={coin.id}
            coin={coin}
            isFavorite={favoriteIds.has(coin.id)}
            onToggleFavorite={toggleFavorite}
          />
        ))}
      </div>

      {!isSearching && market.isFetchNextPageError && (
        <p role="alert" className="mt-5 text-center text-sm">
          More coins didn&apos;t load. Try again in a moment.
        </p>
      )}
      {!isSearching && market.hasNextPage && coins.length < total && (
        <button
          type="button"
          onClick={() => market.fetchNextPage()}
          disabled={market.isFetching}
          className="mt-5 h-14 w-full rounded-md bg-foreground font-semibold text-background transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
        >
          {market.isFetchingNextPage ? "Loading…" : `Load ${COINS_PER_LOAD} more coins`}
        </button>
      )}
    </div>
  )
}
