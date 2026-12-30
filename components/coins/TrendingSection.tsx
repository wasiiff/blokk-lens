"use client"

import { useQuery } from "@tanstack/react-query"
import Image from "next/image"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { TrendingItemSkeleton } from "@/components/ui/skeleton"
import { formatPrice } from "@/lib/format"
import { useFavorites } from "@/lib/hooks/useFavorites"
import { fetchTrendingCoins } from "@/services/queries"
import ChangeBlock from "./ChangeBlock"
import FavoriteButton from "./FavoriteButton"

export default function TrendingSection() {
  const { favoriteIds, toggleFavorite } = useFavorites()
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["trending"],
    queryFn: fetchTrendingCoins,
    staleTime: 300000, // 5 minutes
  })
  const coins = data?.coins.slice(0, 7) ?? []

  return (
    <div>
      <h3 className="border-b border-border pb-3 text-lg font-semibold">Most searched</h3>

      {isLoading ? (
        <div role="status" aria-label="Loading most searched coins">
          {Array.from({ length: 7 }, (_, i) => (
            <TrendingItemSkeleton key={i} />
          ))}
        </div>
      ) : coins.length === 0 ? (
        <div className="py-12 text-center">
          <p role="alert" className="font-semibold">Most searched coins didn&apos;t load.</p>
          <Button variant="outline" className="mt-5 h-11 px-5" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? "Loading…" : "Try again"}
          </Button>
        </div>
      ) : (
        <ol>
          {coins.map(({ item }) => (
            <li
              key={item.id}
              className="relative flex h-17 items-center gap-3 border-b border-border transition-colors hover:bg-muted/60"
            >
              {item.thumb?.startsWith("https://") ? (
                <Image src={item.thumb} alt="" width={32} height={32} className="size-8 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="size-8 shrink-0 rounded-full bg-muted" />
              )}
              <div className="min-w-0 flex-1">
                <Link
                  href={`/coins/${item.id}`}
                  title={item.name}
                  className="block truncate font-semibold leading-tight after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
                >
                  {item.name}
                </Link>
                <p className="truncate text-sm text-muted-foreground tabular-nums">
                  {item.symbol.toUpperCase()} {item.data?.price != null && formatPrice(item.data.price)}
                </p>
              </div>
              <ChangeBlock change={item.data?.price_change_percentage_24h?.usd} />
              {toggleFavorite && (
                <FavoriteButton
                  name={item.name}
                  isFavorite={favoriteIds.has(item.id)}
                  onClick={() => toggleFavorite(item)}
                  className="relative z-10"
                />
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
