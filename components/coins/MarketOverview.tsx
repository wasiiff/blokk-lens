"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { searchMarketCoins, fetchFavorites, addFavorite, removeFavorite, fetchGlobalMarketData } from "@/services/queries"
import { useSession } from "next-auth/react"
import { useMarketCoins, COINS_PER_LOAD } from "@/lib/hooks/useMarketCoins"
import CoinCard from "./CoinCard"
import { CoinCardSkeleton } from "@/components/ui/skeleton"
import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Loader2, ChevronDown } from "lucide-react"

const MAX_COINS_ACCESSIBLE = 10000 // CoinGecko API limitation

interface MarketOverviewProps {
  searchQuery?: string
}

export default function MarketOverview({ searchQuery = "" }: MarketOverviewProps) {
  const { data: session } = useSession()
  const queryClient = useQueryClient()
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set())

  const isSearching = searchQuery.trim().length > 0

  // Fetch global data to get total coin count
  const { data: globalData } = useQuery({
    queryKey: ["global-market-data"],
    queryFn: fetchGlobalMarketData,
  })

  // Calculate total available coins
  const totalAvailableCoins = Math.min(
    globalData?.data?.active_cryptocurrencies || MAX_COINS_ACCESSIBLE,
    MAX_COINS_ACCESSIBLE
  )

  const {
    data: allCoins = [],
    isLoading: isLoadingMarket,
    isError: marketFailed,
    isFetchNextPageError,
    isFetchingNextPage,
    isFetching,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useMarketCoins()

  // Fetch search results
  const { data: searchResults, isLoading: searchLoading, isError: searchFailed } = useQuery({
    queryKey: ["search-coins", searchQuery],
    queryFn: () => searchMarketCoins(searchQuery),
    enabled: isSearching,
  })

  const coins = isSearching ? (searchResults || []) : allCoins
  const isLoading = isSearching ? searchLoading : isLoadingMarket
  
  // Calculate if more coins can be loaded
  const canLoadMore = hasNextPage && allCoins.length < totalAvailableCoins
  const totalCoinsLoaded = allCoins.length

  const { data: favorites } = useQuery({
    queryKey: ["favorites"],
    queryFn: fetchFavorites,
    enabled: !!session,
  })

  useEffect(() => {
    if (favorites && Array.isArray(favorites)) {
      setFavoriteIds(new Set(favorites.map((coin) => coin.id)))
    } else {
      setFavoriteIds(new Set())
    }
  }, [favorites])

  const addMutation = useMutation({
    mutationFn: addFavorite,
    onSuccess: (_, coinId) => {
      setFavoriteIds((prev) => new Set(prev).add(coinId))
      queryClient.invalidateQueries({ queryKey: ["favorites"] })
    },
  })

  const removeMutation = useMutation({
    mutationFn: removeFavorite,
    onSuccess: (_, coinId) => {
      setFavoriteIds((prev) => {
        const next = new Set(prev)
        next.delete(coinId)
        return next
      })
      queryClient.invalidateQueries({ queryKey: ["favorites"] })
    },
  })

  const handleToggleFavorite = useCallback((coinId: string) => {
    if (favoriteIds.has(coinId)) {
      removeMutation.mutate(coinId)
    } else {
      addMutation.mutate(coinId)
    }
  }, [favoriteIds, addMutation, removeMutation])

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {Array.from({ length: 12 }).map((_, i) => (
          <CoinCardSkeleton key={i} />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Coins Grid */}
      {!coins || coins.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">
            {searchFailed ? "Search didn't load. Try again in a moment." : isSearching ? `No coins found matching "${searchQuery}"` : marketFailed ? "The coin list didn't load." : "No coins available"}
          </p>
          {!isSearching && (
            <Button variant="outline" className="mt-4" onClick={() => refetch()} disabled={isFetching}>
              {isFetching ? "Loading..." : "Try again"}
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Show search results count or loaded coins count */}
          {isSearching ? (
            <div className="mb-4">
              <p className="text-sm text-muted-foreground">
                Found {coins.length} coin{coins.length !== 1 ? 's' : ''} matching "{searchQuery}"
              </p>
            </div>
          ) : (
            <div className="mb-4 flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-muted/40 backdrop-blur-md border-2 border-border/30 shadow-lg w-fit">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-lg shadow-primary/50" />
              <p className="text-sm font-semibold text-muted-foreground">
                Showing <span className="text-foreground font-bold text-base">{totalCoinsLoaded.toLocaleString()}</span> of <span className="text-foreground font-bold text-base">{totalAvailableCoins.toLocaleString()}</span> coins
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {coins.map((coin) => (
              <CoinCard
                key={coin.id}
                coin={coin}
                isFavorite={favoriteIds.has(coin.id)}
                onToggleFavorite={session ? handleToggleFavorite : undefined}
              />
            ))}
          </div>

          {/* Load More Button - Only show when not searching */}
          {!isSearching && (
            <div className="flex flex-col justify-center items-center gap-3 py-8">
              {isFetchNextPageError && (
                <p role="alert" className="text-sm text-muted-foreground">More coins didn&apos;t load. Try again in a moment.</p>
              )}
              {canLoadMore ? (
                <Button
                  onClick={() => fetchNextPage()}
                  disabled={isFetching}
                  size="lg"
                  className="h-12 px-8 rounded-xl bg-gradient-to-br from-primary via-primary to-primary/80 text-primary-foreground font-bold border-0 transition-all duration-200 hover:scale-105 shadow-lg hover:shadow-xl"
                >
                  {isFetchingNextPage ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Loading...
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-5 h-5 mr-2" />
                      Load More Coins ({COINS_PER_LOAD})
                    </>
                  )}
                </Button>
              ) : (
                <div className="flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-muted/40 backdrop-blur-md border-2 border-border/30 shadow-lg">
                  <div className="w-2 h-2 rounded-full bg-green-500" />
                  <p className="text-sm font-semibold text-muted-foreground">
                    All coins loaded ({totalCoinsLoaded.toLocaleString()} total)
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
