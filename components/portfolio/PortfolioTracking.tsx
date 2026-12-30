"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { format, parseISO } from "date-fns"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { useId, useState, type FormEvent } from "react"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPercent, formatPrice } from "@/lib/format"
import { byCoin, profitLoss } from "@/lib/portfolio"
import { loginHref } from "@/lib/utils"
import { fetchTracking, saveCost } from "@/services/queries"
import { usd, type Holding } from "./types"

const heading = "border-b border-border pb-3 text-lg font-semibold"
const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${usd(Math.abs(value))}`

function History({ history }: { history: { day: string; value: number }[] }) {
  const fillId = useId()
  const first = history[0]
  const last = history.at(-1)

  return (
    <section>
      <h2 className={heading}>Value over time</h2>
      {!first || !last || history.length < 2 ? (
        <p className="mt-4 text-muted-foreground text-pretty">
          {first ? "Today is the first day on record." : "Nothing is on record yet."} The total is saved once for every day you open this page, so a line appears from
          the second day.
        </p>
      ) : (
        <>
          <p className="mt-4 text-sm text-muted-foreground tabular-nums">
            <span className="font-semibold text-foreground">{signed(last.value - first.value)}</span> since {format(parseISO(first.day), "MMM d, yyyy")}, including
            coins moved in or out
          </p>
          <figure role="img" aria-label={`Portfolio value from ${usd(first.value)} on ${first.day} to ${usd(last.value)} on ${last.day}`} className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history.map(({ day, value }) => ({ time: parseISO(day).getTime(), value }))} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} accessibilityLayer={false}>
                <defs>
                  <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--series-price)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--series-price)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
                <XAxis dataKey="time" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={(time) => format(time, "MMM d")} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} tickMargin={10} minTickGap={48} />
                <YAxis orientation="right" domain={["auto", "auto"]} tickFormatter={(value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 })} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width="auto" />
                <Tooltip
                  cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
                  isAnimationActive={false}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const { time, value } = payload[0].payload as { time: number; value: number }
                    return (
                      <div className="rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-lg">
                        <p className="text-xs text-muted-foreground">{format(time, "MMM d, yyyy")}</p>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums">{usd(value)}</p>
                      </div>
                    )
                  }}
                />
                <Area type="linear" dataKey="value" stroke="var(--series-price)" strokeWidth={2} fill={`url(#${fillId})`} activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </figure>
        </>
      )}
    </section>
  )
}

function CostRow({ coin, cost, walletAddress }: { coin: Holding; cost?: number; walletAddress: string }) {
  const queryClient = useQueryClient()
  const id = useId()
  const [text, setText] = useState(cost === undefined ? "" : String(cost))
  const save = useMutation({
    mutationFn: (price: number | null) => saveCost({ address: walletAddress, coinId: coin.coingeckoId, price }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["portfolio-tracking", walletAddress] }),
  })
  const price = text.trim() === "" ? null : Number(text)
  const isValid = price === null || (price > 0 && price <= 1e12)
  const isChanged = (price ?? undefined) !== cost
  const result = profitLoss([coin], cost === undefined ? {} : { [coin.coingeckoId]: cost })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isValid && isChanged) save.mutate(price)
  }

  return (
    <li className="border-b border-border py-3 tabular-nums">
      <form onSubmit={submit} className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label htmlFor={id} className="min-w-0 flex-1 font-semibold">
          {coin.symbol}
          <span className="block text-sm font-normal text-muted-foreground">{coin.price === null ? "No price now" : `Now ${formatPrice(coin.price)}`}</span>
        </label>
        <div className="flex items-center gap-2">
          <Input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            maxLength={16}
            placeholder="Paid, in $"
            value={text}
            onChange={(event) => {
              const next = event.target.value.replace(",", ".")
              if (/^\d*\.?\d*$/.test(next)) setText(next)
            }}
            aria-invalid={!isValid}
            aria-describedby={save.isError || !isValid ? `${id}-error` : undefined}
            className="h-10 w-28 text-right"
          />
          <Button type="submit" variant="outline" className="h-10 w-20" disabled={!isValid || !isChanged || save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
        <p className="w-full text-sm sm:w-36 sm:text-right">
          {result ? (
            <>
              <span className="font-semibold">{signed(result.profit)}</span> <span className="text-muted-foreground">{formatPercent(result.percent)}</span>
            </>
          ) : (
            <span className="text-muted-foreground">Add what you paid</span>
          )}
        </p>
      </form>
      {(save.isError || !isValid) && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-destructive">{isValid ? "The price wasn't saved. Try again." : "Enter a price above 0."}</p>
      )}
    </li>
  )
}

/** History and profit of a wallet. Both live in the account, so they need a signed-in reader. */
export default function PortfolioTracking({ balances, walletAddress, updatedAt }: { balances: Holding[]; walletAddress: string; updatedAt: string }) {
  const { data: session, status } = useSession()
  // Asked again after every balance check, because that check records today's value.
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ["portfolio-tracking", walletAddress, updatedAt],
    queryFn: () => fetchTracking(walletAddress),
    enabled: !!session,
    placeholderData: (previous, query) => (query?.queryKey[1] === walletAddress ? previous : undefined),
  })

  if (status === "loading") return null
  if (!session) {
    return (
      <section className="mt-14">
        <h2 className={heading}>History and profit</h2>
        <p className="mt-4 text-muted-foreground">Sign in to save this wallet&apos;s value each day and see what you&apos;ve gained since buying.</p>
        <Button variant="outline" className="mt-4 h-11 px-5" asChild><Link href={loginHref("/portfolio")}>Sign in</Link></Button>
      </section>
    )
  }
  if (!data) {
    if (!isError) return <Skeleton role="status" aria-label="Loading history and profit" className="mt-14 h-72" />
    return (
      <section role="alert" className="mt-14">
        <h2 className={heading}>History and profit</h2>
        <p className="mt-4 text-muted-foreground">Your saved figures didn&apos;t load.</p>
        <Button variant="outline" className="mt-4" onClick={() => refetch()} disabled={isFetching}>{isFetching ? "Loading…" : "Try again"}</Button>
      </section>
    )
  }

  const coins = byCoin(balances)
  const total = profitLoss(coins, data.costs)
  const counted = coins.filter(({ coingeckoId, price }) => price !== null && data.costs[coingeckoId] !== undefined).length

  return (
    <div className="mt-14 grid gap-14 lg:grid-cols-2 lg:gap-16">
      <History history={data.history} />
      <section>
        <h2 className={heading}>Profit since buying</h2>
        {total ? (
          <p className="mt-4 tabular-nums">
            <span className="font-display text-3xl font-extrabold leading-none tracking-[-0.03em]">{signed(total.profit)}</span>{" "}
            <span className="text-sm text-muted-foreground">{formatPercent(total.percent)} on {counted} of {coins.length} {coins.length === 1 ? "coin" : "coins"}</span>
          </p>
        ) : (
          <p className="mt-4 text-muted-foreground text-pretty">Enter the average price you paid for a coin. A wallet doesn&apos;t record that, so only you know it.</p>
        )}
        <ul className="mt-3">
          {coins.map((coin) => (
            <CostRow key={coin.coingeckoId} coin={coin} cost={data.costs[coin.coingeckoId]} walletAddress={walletAddress} />
          ))}
        </ul>
      </section>
    </div>
  )
}
