"use client"

import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query"
import { format } from "date-fns"
import { useState } from "react"
import { X } from "lucide-react"
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Button } from "@/components/ui/button"
import { compareSeries } from "@/lib/compare-series"
import { formatPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import { MAX_COMPARED } from "@/lib/validators/coin"
import { api } from "@/services/api"
import { fetchComparison } from "@/services/queries"
import CoinPicker, { type PickedCoin } from "./CoinPicker"
import ComparisonTable from "./ComparisonTable"

const COLORS = ["var(--series-price)", "var(--series-sma20)", "var(--series-sma50)", "var(--series-fourth)"]
const RANGES = [
  { label: "7D", name: "7 days", days: 7 },
  { label: "30D", name: "30 days", days: 30 },
  { label: "90D", name: "90 days", days: 90 },
  { label: "1Y", name: "1 year", days: 365 },
]
const PLOT = "h-[300px] sm:h-[380px]"

export default function CompareClient({ initialIds }: { initialIds: string[] }) {
  // A coin keeps its place, and so its colour, when another one is removed.
  const [slots, setSlots] = useState<(string | null)[]>(() => Array.from({ length: MAX_COMPARED }, (_, i) => initialIds[i] ?? null))
  const [picked, setPicked] = useState<Record<string, PickedCoin>>({})
  const [days, setDays] = useState(30)
  const range = RANGES.find((item) => item.days === days)!
  const ids = slots.filter((id): id is string => id !== null)

  const update = (next: (string | null)[]) => {
    setSlots(next)
    window.history.replaceState(null, "", `/compare?coins=${next.filter((id) => id !== null).map(encodeURIComponent).join(",")}`)
  }
  const pick = (slot: number, coin: PickedCoin) => {
    if (ids.includes(coin.id)) return
    setPicked((coins) => ({ ...coins, [coin.id]: coin }))
    update(slots.map((id, i) => (i === slot ? coin.id : id)))
  }

  const table = useQuery({
    queryKey: ["compare", ...ids],
    queryFn: () => fetchComparison(ids),
    staleTime: 60_000,
    refetchInterval: 60_000,
    placeholderData: keepPreviousData,
  })
  const charts = useQueries({
    queries: ids.map((id) => ({
      queryKey: ["coin-chart", id, days],
      queryFn: () => api<{ prices: [number, number][] }>(`/api/coins/chart?coinId=${encodeURIComponent(id)}&days=${days}`),
      staleTime: 300_000,
    })),
  })
  const coins = (table.data ?? []).filter((coin) => ids.includes(coin.id))
  const coinOf = (id: string): PickedCoin => coins.find((coin) => coin.id === id) ?? picked[id] ?? { id, symbol: id, name: id, image: "" }

  const isLoading = charts.some((chart) => chart.isLoading)
  const failed = ids.filter((_, i) => charts[i].isError)
  const points = isLoading ? [] : compareSeries(Object.fromEntries(ids.map((id, i) => [id, charts[i].data?.prices ?? []])))
  const last = points.at(-1)
  const shown = slots.flatMap((id, i) => (id && last?.[id] !== undefined ? [{ ...coinOf(id), color: COLORS[i] }] : []))
  const emptySlot = slots.indexOf(null)
  const retry = () => charts.forEach((chart) => chart.isError && chart.refetch())

  return (
    <div className="mt-10 pb-20">
      <div className="flex flex-wrap gap-2">
        {slots.map((id, i) => id && (
          <div key={id} className="flex min-w-0 items-center">
            <CoinPicker label={`Coin ${i + 1}`} coin={coinOf(id)} onPick={(coin) => pick(i, coin)} />
            {ids.length > 1 && (
              <Button variant="ghost" size="icon-lg" aria-label={`Remove ${coinOf(id).name}`} className="text-muted-foreground" onClick={() => update(slots.map((other) => (other === id ? null : other)))}>
                <X />
              </Button>
            )}
          </div>
        ))}
        {emptySlot !== -1 && <CoinPicker label="Add a coin" onPick={(coin) => pick(emptySlot, coin)} />}
      </div>

      <section aria-labelledby="chart-heading" className="mt-6 border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 id="chart-heading" className="text-base font-semibold">Price change over {range.name}</h2>
            <ul className="mt-2 flex min-h-6 flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums">
              {shown.map(({ id, symbol, color }) => (
                <li key={id} className="flex items-center gap-2">
                  <span aria-hidden className="h-0.5 w-3.5 rounded-full" style={{ background: color }} />
                  <span className="text-muted-foreground">{symbol.toUpperCase()}</span>
                  <span className="font-semibold">{formatPercent(last![id])}</span>
                </li>
              ))}
            </ul>
          </div>
          <div role="group" aria-label="Chart range" className="flex shrink-0 gap-0.5 rounded-lg bg-muted p-1">
            {RANGES.map((item) => (
              <button
                key={item.days}
                type="button"
                aria-pressed={item.days === days}
                aria-label={item.name}
                onClick={() => setDays(item.days)}
                className={cn(
                  "h-9 flex-1 rounded-md px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:h-8",
                  item.days === days ? "bg-card text-foreground shadow-xs dark:bg-accent" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          {shown.length > 0 ? (
            <figure role="img" aria-label={`Price change over ${range.name}: ${shown.map(({ id, name }) => `${name} ${formatPercent(last![id])}`).join(", ")}`} className={PLOT}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} accessibilityLayer={false}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
                  <XAxis
                    dataKey="time"
                    type="number"
                    scale="time"
                    domain={["dataMin", "dataMax"]}
                    tickFormatter={(time) => format(new Date(time), days === 365 ? "MMM yyyy" : "MMM d")}
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={10}
                    minTickGap={48}
                  />
                  <YAxis
                    orientation="right"
                    tickFormatter={(value: number) => `${value.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`}
                    tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                    width="auto"
                  />
                  <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.6} />
                  <Tooltip
                    cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
                    isAnimationActive={false}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const point = payload[0].payload as (typeof points)[number]
                      return (
                        <div className="rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-lg">
                          <p className="text-xs text-muted-foreground">{format(new Date(point.time), days > 90 ? "MMM d, yyyy" : "MMM d, h:mm a")}</p>
                          {[...shown].sort((a, b) => point[b.id] - point[a.id]).map(({ id, symbol, color }) => (
                            <p key={id} className="mt-1 flex items-center gap-2 text-sm tabular-nums">
                              <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: color }} />
                              <span className="text-muted-foreground">{symbol.toUpperCase()}</span>
                              <span className="ml-auto pl-3 font-semibold">{formatPercent(point[id])}</span>
                            </p>
                          ))}
                        </div>
                      )
                    }}
                  />
                  {shown.map(({ id, color }) => (
                    // A function, because an id with a dot in it would be read as a path.
                    <Line key={id} type="linear" dataKey={(point) => point[id]} stroke={color} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }} isAnimationActive={false} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </figure>
          ) : isLoading ? (
            <div role="status" aria-label="Loading price history" className={cn("rounded-lg bg-muted/40 motion-safe:animate-pulse", PLOT)} />
          ) : (
            <div role="alert" className={cn("flex flex-col items-center justify-center gap-3 rounded-lg bg-muted/40 px-6 text-center", PLOT)}>
              <p className="text-sm text-muted-foreground">Price history didn&apos;t load. The data provider may be busy.</p>
              <Button variant="outline" size="sm" onClick={retry}>Try again</Button>
            </div>
          )}
        </div>
        {failed.length > 0 && shown.length > 0 && (
          <p role="alert" className="mt-3 text-sm text-muted-foreground">
            {failed.map((id) => coinOf(id).name).join(" and ")} didn&apos;t load.{" "}
            <button type="button" onClick={retry} className="font-medium text-foreground underline underline-offset-4">Try again</button>
          </p>
        )}
      </section>

      <section aria-label="Figures" className="mt-5 border border-border bg-card p-5 sm:p-6">
        {coins.length > 0 ? (
          <ComparisonTable coins={coins} />
        ) : table.isLoading ? (
          <div role="status" aria-label="Loading figures" className="h-96 rounded-lg bg-muted/40 motion-safe:animate-pulse" />
        ) : (
          <div role="alert" className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm text-muted-foreground">{table.isError ? "The figures didn't load." : "No figures were found for these coins."}</p>
            <Button variant="outline" size="sm" onClick={() => table.refetch()} disabled={table.isFetching}>{table.isFetching ? "Loading…" : "Try again"}</Button>
          </div>
        )}
      </section>
    </div>
  )
}
