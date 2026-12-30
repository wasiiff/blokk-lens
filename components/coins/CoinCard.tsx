"use client"

import { memo } from "react"
import Image from "next/image"
import Link from "next/link"
import type { MarketCoin } from "@/types/types"
import { formatCompact, formatPrice } from "@/lib/format"
import ChangeBlock from "./ChangeBlock"
import FavoriteButton from "./FavoriteButton"
import Sparkline from "./Sparkline"

interface CoinCardProps {
  coin: MarketCoin
  isFavorite?: boolean
  onToggleFavorite?: (coin: MarketCoin) => void
}

/** One cell of the coin sheet. Cells overlap their borders by a pixel, so neighbours share one line. */
const CoinCard = memo(function CoinCard({ coin, isFavorite, onToggleFavorite }: CoinCardProps) {
  return (
    <article className="group relative -mr-px -mb-px flex min-w-0 flex-col border border-border bg-card transition-colors hover:bg-muted/60">
      <div className="flex items-center gap-3 px-5 pt-5">
        <div className="size-9 shrink-0 overflow-hidden rounded-full bg-muted">
          {/* CoinGecko sends a bare file name when a coin has no logo. */}
          {coin.image?.startsWith("https://") && (
            <Image src={coin.image} alt="" width={36} height={36} className="size-9 object-cover" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold leading-tight" title={coin.name}>
            {/* The link covers the whole card. */}
            <Link
              href={`/coins/${coin.id}`}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:z-10 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
            >
              {coin.name}
            </Link>
          </h3>
          <p className="truncate text-sm text-muted-foreground">
            {coin.symbol.toUpperCase()}
            {coin.market_cap_rank ? `, rank ${coin.market_cap_rank}` : ""}
          </p>
        </div>
        {onToggleFavorite && (
          <FavoriteButton
            name={coin.name}
            isFavorite={isFavorite}
            onClick={() => onToggleFavorite(coin)}
            className="relative z-10 -mr-2"
          />
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-5">
        <p className="font-display text-2xl font-bold leading-none tracking-tight tabular-nums">
          {formatPrice(coin.current_price)}
        </p>
        <ChangeBlock change={coin.price_change_percentage_24h} />
      </div>

      <div className="mx-5 mt-5 h-16 text-foreground/45 transition-colors group-hover:text-foreground">
        {coin.sparkline && coin.sparkline.length > 1 && <Sparkline prices={coin.sparkline} className="size-full" />}
      </div>

      <dl className="mt-auto grid grid-cols-2 gap-3 px-5 pt-4 pb-5 text-sm tabular-nums">
        <div>
          <dt className="text-muted-foreground">Market cap</dt>
          <dd className="font-medium">{formatCompact(coin.market_cap, true)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-muted-foreground">24h volume</dt>
          <dd className="font-medium">{formatCompact(coin.total_volume, true)}</dd>
        </div>
      </dl>
    </article>
  )
})

export default CoinCard
