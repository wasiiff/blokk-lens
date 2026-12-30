"use client"

import { MarketCoin } from "@/types/types"
import { TrendingUp, TrendingDown, Star } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { useSession } from "next-auth/react"
import { memo, useCallback } from "react"
import Image from "next/image"
import { formatCompact, formatPrice } from "@/lib/format"

interface CoinCardProps {
  coin: MarketCoin
  isFavorite?: boolean
  onToggleFavorite?: (coinId: string) => void
}

const CoinCard = memo(function CoinCard({ coin, isFavorite, onToggleFavorite }: CoinCardProps) {
  const { data: session } = useSession()
  const isPositive = (coin.price_change_percentage_24h ?? 0) >= 0

  const handleFavoriteClick = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (onToggleFavorite) {
      onToggleFavorite(coin.id)
    }
  }, [coin.id, onToggleFavorite])

  const formattedMarketCap = coin.market_cap ? formatCompact(coin.market_cap, true) : null

  const formattedPriceChange = Math.abs(coin.price_change_percentage_24h ?? 0).toFixed(2)

  return (
    <div className="glass-card-light rounded-xl p-5 border border-border transition-all duration-300 group">
      <div className="flex items-start justify-between mb-4">
        <Link href={`/coins/${coin.id}`} className="flex items-center gap-3 flex-1">
          <div className="relative w-12 h-12">
            {/* CoinGecko sends a bare file name when a coin has no logo. */}
            {coin.image?.startsWith("https://") && (
              <Image
                src={coin.image}
                alt={coin.name}
                width={48}
                height={48}
                className="rounded-full ring-2 ring-border group-hover:ring-primary/40 transition-all duration-300"
                loading="lazy"
              />
            )}
          </div>
          <div>
            <h3 className="font-semibold card-text group-hover:text-primary transition-all duration-300">
              {coin.name}
            </h3>
            <p className="text-sm card-text-muted uppercase tracking-wider">{coin.symbol}</p>
          </div>
        </Link>
        
        {session && onToggleFavorite && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleFavoriteClick}
            className="h-9 w-9 p-0 rounded-lg"
            aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          >
            <Star
              className={`w-4 h-4 transition-all duration-300 ${
                isFavorite 
                  ? "fill-yellow-500 text-yellow-500" 
                  : "text-muted-foreground hover:text-foreground"
              }`}
            />
          </Button>
        )}
      </div>

      <Link href={`/coins/${coin.id}`} className="block">
        <div className="space-y-3">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold card-text">
              {formatPrice(coin.current_price)}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-sm font-medium border ${
                isPositive 
                  ? "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20" 
                  : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20"
              }`}
            >
              {isPositive ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
              {formattedPriceChange}%
            </div>

            {coin.market_cap_rank && (
              <span className="text-xs card-text-muted px-2 py-1 rounded-md bg-muted border border-border">
                #{coin.market_cap_rank}
              </span>
            )}
          </div>

          {formattedMarketCap && (
            <div className="pt-3 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-xs card-text-muted">Market Cap</span>
                <span className="text-sm font-medium card-text">
                  {formattedMarketCap}
                </span>
              </div>
            </div>
          )}
        </div>
      </Link>
    </div>
  )
})

export default CoinCard
