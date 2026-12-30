import { useInfiniteQuery } from "@tanstack/react-query"
import { fetchMarketCoins } from "@/services/queries"
import type { MarketCoin } from "@/types/types"

export const COINS_PER_LOAD = 100

/** Coins by market cap, 100 at a time. The hero map and the coin grid share this one cached list. */
export function useMarketCoins() {
  return useInfiniteQuery({
    queryKey: ["market-coins"],
    queryFn: ({ pageParam }) => fetchMarketCoins(pageParam, COINS_PER_LOAD),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => (lastPage.length > 0 ? pages.length + 1 : undefined),
    // Ranks move between requests, so one coin can turn up on two pages.
    select: (data): MarketCoin[] => [...new Map(data.pages.flat().map((coin) => [coin.id, coin])).values()],
    staleTime: 5 * 60 * 1000,
  })
}
