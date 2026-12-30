"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { useState, type ReactNode } from "react"
import { Trash2 } from "lucide-react"
import { Notice } from "@/components/coins/FavoritesClient"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPrice } from "@/lib/format"
import { resultPerRisk } from "@/lib/trade-outcome"
import { loginHref } from "@/lib/utils"
import { closeTrade, deleteTrade, fetchTrades, type JournalTrade } from "@/services/queries"
import TradeLevels from "./TradeLevels"

const primary = "h-11 bg-foreground text-background hover:bg-foreground/85 px-5"
const STATUS = {
  waiting: "Waiting for the entry price",
  open: "Open",
  target: "Reached its target",
  stopped: "Hit its stop",
  closed: "Closed by you",
} as const

/** "+$1.80", for every $1 risked. */
const perDollar = (value: number) => {
  const rounded = Math.round(value * 100) / 100 || 0
  return `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}$${Math.abs(rounded).toFixed(2)}`
}
const day = (date: string) => new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

function Summary({ finished }: { finished: JournalTrade[] }) {
  const results = finished.map((trade) => resultPerRisk(trade, trade.exitPrice!))
  const wins = results.filter((result) => result > 0).length
  const average = results.reduce((sum, result) => sum + result, 0) / results.length

  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-6 border-y border-border py-6 tabular-nums sm:grid-cols-3">
      {[
        { label: "Finished trades", value: String(finished.length) },
        { label: "Made money", value: `${Math.round((wins / results.length) * 100)}%` },
        { label: "Average result per $1 risked", value: perDollar(average) },
      ].map(({ label, value }) => (
        <div key={label}>
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1 font-display text-3xl font-extrabold leading-none tracking-[-0.03em] sm:text-4xl">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function TradeCard({ trade, price }: { trade: JournalTrade; price?: number | null }) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["trades"] })
  const close = useMutation({ mutationFn: () => closeTrade(trade._id), onSettled: refresh })
  const remove = useMutation({ mutationFn: () => deleteTrade(trade._id), onSuccess: refresh })
  const { status, exitPrice, closedAt, createdAt } = trade
  const priceToShow = exitPrice ?? price

  return (
    <li className="flex flex-col rounded-[3px] border border-border bg-card p-4 sm:p-5">
      <TradeLevels trade={trade} />
      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-border pt-4 text-sm tabular-nums">
          <p className="font-semibold">
            {STATUS[status]}
            {status !== "waiting" && priceToShow != null && `, ${perDollar(resultPerRisk(trade, priceToShow))} per $1 risked`}
          </p>
          <p className="text-muted-foreground">
            {exitPrice != null ? `Out at ${formatPrice(exitPrice)}` : price != null ? `Now ${formatPrice(price)}` : "No live price"}
          </p>
        </div>
        <div className="mt-3 flex min-h-9 items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{closedAt ? `Ended ${day(closedAt)}` : `Saved ${day(createdAt)}`}</p>
          <div className="flex items-center gap-1">
            {status === "open" && !confirming && (
              <Button variant="outline" size="sm" onClick={() => close.mutate()} disabled={close.isPending}>
                {close.isPending ? "Closing…" : "Close now"}
              </Button>
            )}
            {confirming ? (
              <Button variant="destructive" size="sm" autoFocus onBlur={() => setConfirming(false)} onClick={() => remove.mutate()} disabled={remove.isPending}>
                {remove.isPending ? "Deleting…" : "Delete trade"}
              </Button>
            ) : (
              <Button variant="ghost" size="icon" aria-label={`Delete the ${trade.name} trade`} className="-mr-2 text-muted-foreground" onClick={() => setConfirming(true)}>
                <Trash2 />
              </Button>
            )}
          </div>
        </div>
        {(close.isError || remove.isError) && (
          <p role="alert" className="mt-2 text-sm">{close.isError ? "The trade wasn't closed. It may have just ended, or there's no live price." : "The trade wasn't deleted. Try again."}</p>
        )}
      </div>
    </li>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{children}</ul>
    </section>
  )
}

export default function JournalClient() {
  const { data: session, status } = useSession()
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["trades"],
    queryFn: fetchTrades,
    enabled: !!session,
    refetchInterval: 120_000,
  })

  if (status === "loading" || isLoading) {
    return (
      <div role="status" aria-label="Loading your journal" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-72 rounded-[3px]" />)}
      </div>
    )
  }
  if (!session) {
    return (
      <Notice title="Sign in to keep a journal" text="Trades you save from the assistant are followed here.">
        <Button className={primary} asChild><Link href={loginHref("/journal")}>Sign in</Link></Button>
      </Notice>
    )
  }
  if (!data) {
    return (
      <Notice title="Your journal didn't load" text="Your trades are safe. Try again in a moment.">
        <Button className={primary} onClick={() => refetch()} disabled={isFetching}>{isFetching ? "Loading…" : "Try again"}</Button>
      </Notice>
    )
  }

  const { trades, prices } = data
  if (trades.length === 0) {
    return (
      <Notice title="No trades yet" text="Ask the assistant for a trade setup, then save it here to see how it turns out.">
        <Button className={primary} asChild>
          <Link href={`/trading-assistant?q=${encodeURIComponent("Give me a Bitcoin trade setup with an entry, a stop and a target")}`}>Ask for a setup</Link>
        </Button>
      </Notice>
    )
  }

  const running = trades.filter(({ status }) => status === "waiting" || status === "open")
  const finished = trades.filter(({ exitPrice }) => exitPrice != null)

  return (
    <>
      {finished.length > 0 && <Summary finished={finished} />}
      {running.length > 0 && (
        <Section title="Running">
          {running.map((trade) => <TradeCard key={trade._id} trade={trade} price={prices[trade.coinId]} />)}
        </Section>
      )}
      {finished.length > 0 && (
        <Section title="Finished">
          {finished.map((trade) => <TradeCard key={trade._id} trade={trade} />)}
        </Section>
      )}
      <p className="mt-10 max-w-2xl text-sm text-muted-foreground text-pretty">
        Trades are checked against past prices when you open this page. When the stop and the target were both touched in the same few hours, it counts as a
        stop. Fees are not included.
      </p>
    </>
  )
}
