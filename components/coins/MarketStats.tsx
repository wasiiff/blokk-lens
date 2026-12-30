"use client"

import { useQuery } from "@tanstack/react-query"
import Image from "next/image"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCompact, formatPercent } from "@/lib/format"
import { fetchMarketStats } from "@/services/queries"
import ChangeBlock, { moveColor } from "./ChangeBlock"

type Mover = NonNullable<Awaited<ReturnType<typeof fetchMarketStats>>["calculated"]["topGainer"]>

function MoverBlock({ label, coin }: { label: string; coin: Mover }) {
  return (
    <Link
      href={`/coins/${coin.id}`}
      className="flex min-h-44 min-w-0 flex-col justify-between gap-6 rounded-[3px] p-5 text-white transition-[filter] hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      style={{ backgroundColor: moveColor(coin.priceChange) }}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-sm">{label}</span>
          <span className="block font-semibold wrap-anywhere">{coin.name}</span>
        </span>
        {coin.image?.startsWith("https://") && (
          <Image src={coin.image} alt="" width={36} height={36} className="size-9 shrink-0 rounded-full object-cover" />
        )}
      </span>
      <span className="font-display text-4xl font-extrabold leading-none tracking-tight tabular-nums">
        {formatPercent(coin.priceChange)}
      </span>
    </Link>
  )
}

export default function MarketStats() {
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["market-stats"],
    queryFn: fetchMarketStats,
    staleTime: 180000, // 3 minutes
    refetchInterval: 180000,
  })

  if (isLoading) {
    return (
      <div role="status" aria-label="Loading market figures">
        <Skeleton className="h-24 w-72 max-w-full" />
        <Skeleton className="mt-8 h-12 w-80 max-w-full" />
        <Skeleton className="mt-8 h-16 w-full" />
        <div className="mt-8 grid gap-1 sm:grid-cols-2">
          <Skeleton className="h-44 rounded-[3px]" />
          <Skeleton className="h-44 rounded-[3px]" />
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="border border-border bg-card px-6 py-16 text-center">
        <p role="alert" className="font-semibold">Market figures didn&apos;t load.</p>
        <Button variant="outline" className="mt-5 h-11 px-5" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? "Loading…" : "Try again"}
        </Button>
      </div>
    )
  }

  const { global, calculated } = data
  const up = Math.round(calculated.marketSentiment)

  return (
    <div>
      <dl>
        <dt className="text-muted-foreground">Total market cap</dt>
        <dd className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="font-display text-5xl font-extrabold leading-none tracking-[-0.03em] tabular-nums sm:text-6xl">
            {formatCompact(global.totalMarketCap, true)}
          </span>
          <ChangeBlock change={global.marketCapChange} className="text-base" />
        </dd>
      </dl>

      <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-4 tabular-nums">
        <div>
          <dt className="text-sm text-muted-foreground">Traded in 24 hours</dt>
          <dd className="text-xl font-semibold">{formatCompact(global.totalVolume, true)}</dd>
        </div>
        {calculated.coinsAnalyzed > 0 && (
          <div>
            <dt className="text-sm text-muted-foreground">Average coin&apos;s move</dt>
            <dd className="text-xl font-semibold">{formatPercent(calculated.avgChange)}</dd>
          </div>
        )}
      </dl>

      {calculated.coinsAnalyzed > 0 && (
        <div className="mt-8">
          <div className="flex h-9 gap-0.5" aria-hidden="true">
            <div className="rounded-[3px]" style={{ width: `${up}%`, backgroundColor: moveColor(6) }} />
            <div className="flex-1 rounded-[3px]" style={{ backgroundColor: moveColor(-6) }} />
          </div>
          <p className="mt-2 flex flex-wrap justify-between gap-x-6 text-sm tabular-nums">
            <span>
              <span className="font-semibold">{up}% up</span>{" "}
              <span className="text-muted-foreground">of {calculated.coinsAnalyzed.toLocaleString("en-US")} coins</span>
            </span>
            <span className="font-semibold">{100 - up}% down or flat</span>
          </p>
        </div>
      )}

      <div className="mt-8 grid gap-1 sm:grid-cols-2">
        {calculated.topGainer && <MoverBlock label="Biggest rise" coin={calculated.topGainer} />}
        {calculated.topLoser && <MoverBlock label="Biggest fall" coin={calculated.topLoser} />}
      </div>
    </div>
  )
}
