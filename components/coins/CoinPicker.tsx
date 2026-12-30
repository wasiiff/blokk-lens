"use client"

import { useQuery } from "@tanstack/react-query"
import Image from "next/image"
import { useState } from "react"
import { ChevronDown, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import EnhancedSearchInput from "@/components/ui/enhanced-search-input"
import { TrendingItemSkeleton } from "@/components/ui/skeleton"
import { formatPrice } from "@/lib/format"
import { useDebounce } from "@/lib/hooks/useDebounce"
import { useMarketCoins } from "@/lib/hooks/useMarketCoins"
import { searchMarketCoins } from "@/services/queries"
import type { MarketCoin } from "@/types/types"

export type PickedCoin = Pick<MarketCoin, "id" | "symbol" | "name" | "image">

export function CoinLogo({ coin, size = 32 }: { coin: PickedCoin; size?: number }) {
  return (
    <span className="shrink-0 overflow-hidden rounded-full bg-muted" style={{ width: size, height: size }}>
      {/* CoinGecko sends a bare file name when a coin has no logo. */}
      {coin.image?.startsWith("https://") && (
        <Image src={coin.image} alt="" width={size} height={size} className="size-full object-cover" />
      )}
    </span>
  )
}

/** A button naming the chosen coin, or `label` when there is none. Opens a list of the largest coins, with search over all of them. */
export default function CoinPicker({ label, coin, onPick }: { label: string; coin?: PickedCoin; onPick: (coin: PickedCoin) => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const query = useDebounce(text.trim(), 350)
  const market = useMarketCoins()
  const search = useQuery({
    queryKey: ["search-coins", query],
    queryFn: () => searchMarketCoins(query),
    enabled: open && query.length > 0,
  })
  const list = query ? search : market
  // Coins with no price can't be converted.
  const coins = (list.data ?? []).filter((item) => item.current_price)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setText("")
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={coin ? `${label}: ${coin.name}. Change coin` : undefined}
          className="flex h-12 max-w-full items-center gap-3 rounded-md border border-input bg-background pr-3 pl-2 transition-colors hover:border-muted-foreground/60 focus-visible:outline-2 focus-visible:outline-ring"
        >
          {coin ? <CoinLogo coin={coin} /> : <Plus className="ml-1 size-4 shrink-0" />}
          <span className="truncate font-semibold">{coin?.name ?? label}</span>
          {coin && <ChevronDown className="size-4 shrink-0 text-muted-foreground" />}
        </button>
      </DialogTrigger>

      <DialogContent className="flex h-[min(36rem,85dvh)] flex-col gap-4 p-5">
        <DialogTitle>Choose a coin</DialogTitle>
        <DialogDescription className="sr-only">The largest coins. Search to find any other.</DialogDescription>
        <EnhancedSearchInput value={text} onChange={setText} label="Search coins" />

        <div data-lenis-prevent className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
          {list.isLoading ? (
            <div role="status" aria-label="Loading coins">
              {Array.from({ length: 6 }, (_, i) => (
                <TrendingItemSkeleton key={i} />
              ))}
            </div>
          ) : coins.length === 0 ? (
            <div className="py-16 text-center">
              <p role="status" className="font-semibold">{list.isError ? "Coins didn't load." : `No coin with a price matches “${query}”.`}</p>
              {list.isError && (
                <Button variant="outline" className="mt-4" onClick={() => list.refetch()} disabled={list.isFetching}>
                  {list.isFetching ? "Loading…" : "Try again"}
                </Button>
              )}
            </div>
          ) : (
            <ul>
              {coins.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={item.id === coin?.id || undefined}
                    onClick={() => {
                      onPick(item)
                      setOpen(false)
                      setText("")
                    }}
                    className="flex h-15 w-full items-center gap-3 rounded-md px-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=true]:bg-muted"
                  >
                    <CoinLogo coin={item} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold leading-tight">{item.name}</span>
                      <span className="block text-sm text-muted-foreground">{item.symbol.toUpperCase()}</span>
                    </span>
                    <span className="text-sm font-medium tabular-nums">{formatPrice(item.current_price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
