"use client"

import { useState, lazy, Suspense, type ReactNode } from "react"
import dynamic from "next/dynamic"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { ArrowDown, ArrowUp, ArrowUpRight, Bell, ChevronRight, Globe, Sparkles, Star } from "lucide-react"

import AlertForm from "@/components/alerts/AlertForm"
import BacktestRunner from "@/components/backtest/BacktestRunner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { CoinDetailSkeleton } from "@/components/ui/skeleton"
import { coinPrompts } from "@/lib/coin-prompts"
import { formatCompact, formatPercent, formatPrice } from "@/lib/format"
import { cn, loginHref } from "@/lib/utils"
import { fetchCoinDetails, addFavorite, removeFavorite, fetchFavorites } from "@/services/queries"
import type { CoinDetails } from "@/types/types"

const DraggableTradingAssistant = dynamic(
  () => import("@/components/coins/DraggableTradingAssistant"),
  { ssr: false }
)

const PriceChart = lazy(() => import("@/components/trading-assistant/PriceChart"))

const CARD = "border border-border bg-card p-5 sm:p-6"
const LONG_DESCRIPTION = 420

export default function CoinDetailClient({ coinId }: { coinId: string }) {
  const { data: session } = useSession()
  const router = useRouter()
  const queryClient = useQueryClient()
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [alertOpen, setAlertOpen] = useState(false)
  const [chatRequest, setChatRequest] = useState<{ id: number; text?: string }>({ id: 0 })

  const { data: coin, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["coin", coinId],
    queryFn: () => fetchCoinDetails(coinId),
    staleTime: 30000,
    gcTime: 300000,
    refetchOnWindowFocus: true,
    refetchInterval: 60000,
  })

  const { data: favorites } = useQuery({
    queryKey: ["favorites"],
    queryFn: fetchFavorites,
    enabled: !!session,
    staleTime: 60000,
    gcTime: 300000,
    refetchOnWindowFocus: false,
  })

  const favorite = useMutation({
    mutationFn: async (add: boolean) => {
      await (add ? addFavorite(coinId) : removeFavorite(coinId))
    },
    // Stays pending until the list is fresh, so the optimistic star never flickers back.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["favorites"] }),
  })
  const saved = Array.isArray(favorites) && favorites.some((fav) => fav.id === coinId)
  const isFavorite = favorite.isPending ? favorite.variables : saved

  // The assistant needs an account. A question asked while signed out waits in the full chat.
  const openChat = (text?: string) => {
    if (!session) {
      router.push(loginHref(text ? `/trading-assistant?q=${encodeURIComponent(text)}` : `/coins/${coinId}`))
      return
    }
    setChatRequest((previous) => ({ id: previous.id + 1, text }))
    setIsChatOpen(true)
  }

  if (isLoading) return <CoinDetailSkeleton />

  if (!coin) {
    return (
      <div role="alert" className="flex min-h-[70vh] flex-col items-center justify-center gap-4 pt-28 text-center">
        <div>
          <h1 className="text-xl font-semibold">This coin didn&apos;t load</h1>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            The price provider may be busy, or there is no coin called “{coinId}”.
          </p>
        </div>
        <div className="flex gap-3">
          <Button onClick={() => refetch()} disabled={isFetching}>{isFetching ? "Trying again…" : "Try again"}</Button>
          <Button variant="outline" asChild><Link href="/">Back to markets</Link></Button>
        </div>
      </div>
    )
  }

  const market = coin.market_data ?? {}
  const symbol = coin.symbol.toUpperCase()
  // The Binance fallback has no real all-time high, it sends the 24h high instead.
  const hasFullData = coin.source !== "binance"
  const updated = market.last_updated && new Date(market.last_updated)

  return (
    <>
      <DraggableTradingAssistant
        coinId={coinId}
        coinSymbol={coin.symbol}
        isOpen={isChatOpen}
        request={chatRequest}
        onClose={() => setIsChatOpen(false)}
      />

      <Dialog open={alertOpen} onOpenChange={setAlertOpen}>
        <DialogContent>
          <DialogTitle>Price alert for {coin.name}</DialogTitle>
          <DialogDescription>The bell at the top tells you when it gets there.</DialogDescription>
          <AlertForm fixedCoin={{ id: coinId, symbol: coin.symbol, name: coin.name, image: coin.image?.small ?? "" }} onDone={() => router.push("/alerts")} />
        </DialogContent>
      </Dialog>

      <div className="w-full pb-12 pt-24 sm:pt-28">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Link href="/" className="-my-2 rounded-md py-2 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">Markets</Link>
          <ChevronRight aria-hidden className="size-3.5" />
          <span aria-current="page" className="truncate text-foreground">{coin.name}</span>
        </nav>

        <header className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-4 sm:flex-nowrap sm:gap-4">
          <CoinLogo coin={coin} />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-extrabold leading-tight tracking-[-0.02em] text-balance wrap-break-word sm:text-4xl">{coin.name}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {symbol}
              {market.market_cap_rank ? <span className="tabular-nums"> · Rank #{market.market_cap_rank}</span> : null}
            </p>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-nowrap sm:gap-4">
            <Button
              variant="outline"
              onClick={() => (session ? favorite.mutate(!isFavorite) : router.push(loginHref(`/coins/${coinId}`)))}
              disabled={favorite.isPending}
              aria-pressed={isFavorite}
              aria-label={isFavorite ? "Watching, on your watchlist" : "Watch, add to your watchlist"}
              className="h-10 flex-1 sm:flex-none"
            >
              <Star className={cn("size-4", isFavorite && "fill-amber-500 text-amber-500")} />
              <span>{isFavorite ? "Watching" : "Watch"}</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => (session ? setAlertOpen(true) : router.push(loginHref(`/coins/${coinId}`)))}
              aria-label={`Set a price alert for ${coin.name}`}
              className="h-10 flex-1 sm:flex-none"
            >
              <Bell className="size-4" />
              <span>Alert</span>
            </Button>
            <Button onClick={() => openChat()} aria-label={`Ask AI about ${coin.name}`} className="h-10 flex-1 sm:flex-none sm:px-4">
              <Sparkles className="size-4" />
              <span>Ask AI</span>
            </Button>
          </div>
        </header>
        {favorite.isError && (
          <p role="alert" className="mt-3 text-sm text-destructive">Your watchlist wasn&apos;t updated. Try the star again.</p>
        )}

        <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:gap-5">
          <div className="min-w-0 space-y-4 lg:space-y-5">
            <section aria-label="Price" className={CARD}>
              <Suspense fallback={<div className="h-[480px] rounded-lg bg-muted/40 motion-safe:animate-pulse" />}>
                <PriceChart key={coinId} coinId={coinId}>
                  <div className="min-w-0">
                    <p className="font-display text-4xl font-extrabold leading-none tracking-[-0.03em] tabular-nums wrap-break-word sm:text-5xl">
                      {formatPrice(market.current_price?.usd)}
                    </p>
                    <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      <span><Delta value={market.price_change_percentage_24h} className="text-base" /> past 24 hours</span>
                      {updated && (
                        <span className="tabular-nums">
                          Updated {updated.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                        </span>
                      )}
                    </p>
                  </div>
                </PriceChart>
              </Suspense>
            </section>

            <AskBar name={coin.name} symbol={symbol} onAsk={openChat} />
          </div>

          <aside aria-label="Market data" className="space-y-4 lg:row-span-2 lg:space-y-5">
            <section className={CARD}>
              <h2 className="text-base font-semibold">Market stats</h2>
              <DayRange low={market.low_24h?.usd} high={market.high_24h?.usd} price={market.current_price?.usd} />
              <dl className="mt-5 space-y-3">
                <Stat label="Market cap">{formatCompact(market.market_cap?.usd, true)}</Stat>
                <Stat label="Fully diluted value">{formatCompact(market.fully_diluted_valuation?.usd, true)}</Stat>
                <Stat label="24h volume">{formatCompact(market.total_volume?.usd, true)}</Stat>
                <Stat label="Volume / market cap">
                  {market.total_volume?.usd && market.market_cap?.usd
                    ? `${((market.total_volume.usd / market.market_cap.usd) * 100).toFixed(2)}%`
                    : "—"}
                </Stat>
              </dl>
              {hasFullData && (
                <dl className="mt-5 space-y-3 border-t border-border/60 pt-5">
                  <Stat label="All-time high" note={market.ath_change_percentage?.usd}>{formatPrice(market.ath?.usd)}</Stat>
                  <Stat label="All-time low" note={market.atl_change_percentage?.usd}>{formatPrice(market.atl?.usd)}</Stat>
                </dl>
              )}
            </section>

            {hasFullData && (
              <section className={CARD}>
                <h2 className="text-base font-semibold">Performance</h2>
                <dl className="mt-4 space-y-3">
                  <Stat label="24 hours"><Delta value={market.price_change_percentage_24h} /></Stat>
                  <Stat label="7 days"><Delta value={market.price_change_percentage_7d} /></Stat>
                  <Stat label="30 days"><Delta value={market.price_change_percentage_30d} /></Stat>
                  <Stat label="1 year"><Delta value={market.price_change_percentage_1y} /></Stat>
                </dl>
              </section>
            )}

            {hasFullData && <Supply market={market} symbol={symbol} />}

            <BacktestRunner coinId={coinId} coinSymbol={coin.symbol} />
          </aside>

          <About coin={coin} />
        </div>
      </div>
    </>
  )
}

function CoinLogo({ coin }: { coin: CoinDetails }) {
  const src = coin.image?.large
  if (!src) {
    return (
      <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-lg font-semibold sm:size-14">
        {coin.name.charAt(0)}
      </span>
    )
  }
  return <Image src={src} alt="" width={56} height={56} className="size-12 shrink-0 rounded-full sm:size-14" />
}

/** A signed change: arrow, sign and colour together, so it never relies on colour alone. */
function Delta({ value, className }: { value?: number | null; className?: string }) {
  if (value == null) return <span className={className}>—</span>
  const Arrow = value > 0 ? ArrowUp : ArrowDown
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-0.5 font-medium tabular-nums",
        value > 0 && "text-emerald-700 dark:text-emerald-400",
        value < 0 && "text-red-700 dark:text-red-400",
        className
      )}
    >
      {value !== 0 && <Arrow aria-hidden className="size-3.5 self-center" strokeWidth={2.5} />}
      {formatPercent(value)}
    </span>
  )
}

function Stat({ label, note, children }: { label: string; note?: number; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium tabular-nums">
        {children}
        {note != null && <span className="block text-xs font-normal text-muted-foreground">{formatPercent(note)} since</span>}
      </dd>
    </div>
  )
}

function DayRange({ low, high, price }: { low?: number; high?: number; price?: number }) {
  if (!low || !high || !price) return null
  const position = high > low ? Math.min(100, Math.max(0, ((price - low) / (high - low)) * 100)) : 50

  return (
    <div className="mt-4">
      <p className="text-sm text-muted-foreground">24h range</p>
      <div aria-hidden className="relative mt-3 h-1.5 rounded-full bg-muted">
        <span
          className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-foreground"
          style={{ left: `clamp(7px, ${position}%, calc(100% - 7px))` }}
        />
      </div>
      <p className="mt-2.5 flex justify-between gap-3 text-sm font-medium tabular-nums">
        <span><span className="sr-only">Low </span>{formatPrice(low)}</span>
        <span><span className="sr-only">High </span>{formatPrice(high)}</span>
      </p>
    </div>
  )
}

function Supply({ market, symbol }: { market: NonNullable<CoinDetails["market_data"]>; symbol: string }) {
  const { circulating_supply: circulating, total_supply: total, max_supply: max } = market
  const minted = circulating && max ? Math.min(100, (circulating / max) * 100) : null

  return (
    <section className={CARD}>
      <h2 className="text-base font-semibold">Supply</h2>
      {minted !== null && (
        <div className="mt-4">
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${minted}%` }} />
          </div>
          <p className="mt-2.5 text-sm text-muted-foreground">
            <span className="font-medium tabular-nums text-foreground">{minted.toFixed(1)}%</span> of the maximum is in circulation
          </p>
        </div>
      )}
      <dl className="mt-4 space-y-3">
        <Stat label="Circulating">{formatCompact(circulating)} {symbol}</Stat>
        <Stat label="Total">{formatCompact(total)}</Stat>
        <Stat label="Maximum">{max ? formatCompact(max) : "No limit"}</Stat>
      </dl>
    </section>
  )
}

function AskBar({ name, symbol, onAsk }: { name: string; symbol: string; onAsk: (question: string) => void }) {
  const [question, setQuestion] = useState("")

  return (
    <section aria-labelledby="ask-heading" className={CARD}>
      <h2 id="ask-heading" className="text-base font-semibold">Ask about {name}</h2>
      <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
        <Globe aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        Searches the web for recent news and links every source.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!question.trim()) return
          onAsk(question.trim())
          setQuestion("")
        }}
        className="mt-4 flex items-center gap-2 rounded-md border bg-background p-1.5 pl-4 transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/25"
      >
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          aria-label={`Ask a question about ${name}`}
          placeholder={`What's driving ${symbol} right now?`}
          className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
        />
        <Button type="submit" size="icon-lg" disabled={!question.trim()} aria-label="Ask">
          <ArrowUp />
        </Button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {coinPrompts(symbol).map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onAsk(prompt)}
            className="min-h-9 rounded-md border border-border bg-muted/50 px-3.5 py-1.5 text-left text-sm text-foreground/85 outline-none transition-colors hover:border-border hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {prompt}
          </button>
        ))}
      </div>
    </section>
  )
}

function About({ coin }: { coin: CoinDetails }) {
  const [expanded, setExpanded] = useState(false)
  const text = coin.description?.en?.replace(/<[^>]*>/g, "").trim()
  const isLong = !!text && text.length > LONG_DESCRIPTION
  const links = [
    { label: "Website", url: coin.links?.homepage?.[0] },
    { label: "Explorer", url: coin.links?.blockchain_site?.[0] },
    { label: "X", url: coin.links?.twitter_screen_name && `https://x.com/${coin.links.twitter_screen_name}` },
    { label: "Reddit", url: coin.links?.subreddit_url },
    { label: "GitHub", url: coin.links?.repos_url?.github?.[0] },
  ].filter((link) => link.url)

  if (!text && links.length === 0) return null

  return (
    <section className={cn(CARD, "min-w-0 self-start")}>
      <h2 className="text-base font-semibold">About {coin.name}</h2>
      {text && (
        <p className={cn("mt-3 max-w-[68ch] text-[15px] leading-relaxed text-foreground/85 text-pretty", isLong && !expanded ? "line-clamp-5" : "whitespace-pre-line")}>
          {text}
        </p>
      )}
      {isLong && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
          className="mt-1 rounded-md py-2 text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}
      {links.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {links.map(({ label, url }) => (
            <li key={label}>
              <Button variant="outline" asChild>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {label}
                  <ArrowUpRight aria-hidden className="text-muted-foreground" />
                </a>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
