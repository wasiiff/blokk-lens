"use client"

import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { useSession } from "next-auth/react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { CoinCardSkeleton } from "@/components/ui/skeleton"
import { useFavorites } from "@/lib/hooks/useFavorites"
import { loginHref } from "@/lib/utils"
import { fetchFavorites } from "@/services/queries"
import CoinCard from "./CoinCard"
import { COIN_GRID } from "./MarketOverview"

export function Notice({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="border border-border bg-card px-6 py-16 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-1 text-muted-foreground">{text}</p>
      <div className="mt-6">{children}</div>
    </div>
  )
}

export default function FavoritesClient() {
  const { data: session, status } = useSession()
  const { toggleFavorite, toggleFailed } = useFavorites()
  const { data: coins, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["favorites"],
    queryFn: fetchFavorites,
    enabled: !!session,
  })

  if (status === "loading" || isLoading) {
    return (
      <div role="status" aria-label="Loading your watchlist" className={COIN_GRID}>
        {Array.from({ length: 4 }, (_, i) => (
          <CoinCardSkeleton key={i} />
        ))}
      </div>
    )
  }

  if (!session) {
    return (
      <Notice title="Sign in to keep a watchlist" text="Star any coin and it will be here on every device.">
        <Button className="h-11 bg-foreground text-background hover:bg-foreground/85 px-5" asChild><Link href={loginHref("/favorites")}>Sign in</Link></Button>
      </Notice>
    )
  }

  if (!coins) {
    return (
      <Notice title="Your watchlist didn't load" text="Your coins are safe. Try again in a moment.">
        <Button className="h-11 bg-foreground text-background hover:bg-foreground/85 px-5" onClick={() => refetch()} disabled={isFetching}>{isFetching ? "Loading…" : "Try again"}</Button>
      </Notice>
    )
  }

  if (coins.length === 0) {
    return (
      <Notice title="Nothing starred yet" text="Use the star on any coin to add it here.">
        <Button className="h-11 bg-foreground text-background hover:bg-foreground/85 px-5" asChild><Link href="/#market">Browse coins</Link></Button>
      </Notice>
    )
  }

  return (
    <>
      {toggleFailed && <p role="alert" className="mb-4 text-sm">Your watchlist wasn&apos;t updated. Try the star again.</p>}
      <div className={COIN_GRID}>
        {coins.map((coin) => (
          <CoinCard key={coin.id} coin={coin} isFavorite onToggleFavorite={toggleFavorite} />
        ))}
      </div>
    </>
  )
}
