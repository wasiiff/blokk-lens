"use client"

import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { ArrowLeftRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatAmount, formatPrice } from "@/lib/format"
import { useMarketCoins } from "@/lib/hooks/useMarketCoins"
import { fetchRate } from "@/services/queries"
import CoinPicker, { type PickedCoin } from "./CoinPicker"
import ConversionDisplay from "./ConversionDisplay"
import PopularPairs from "./PopularPairs"

const BITCOIN = { id: "bitcoin", symbol: "btc", name: "Bitcoin", image: "https://coin-images.coingecko.com/coins/images/1/small/bitcoin.png" }
const ETHEREUM = { id: "ethereum", symbol: "eth", name: "Ethereum", image: "https://coin-images.coingecko.com/coins/images/279/small/ethereum.png" }

const amountClass = "font-display text-4xl font-extrabold leading-none tracking-[-0.03em] tabular-nums sm:text-5xl"

export default function ConversionClient() {
  const [from, setFrom] = useState<PickedCoin>(BITCOIN)
  const [to, setTo] = useState<PickedCoin>(ETHEREUM)
  const [amount, setAmount] = useState("1")
  const { data: coins = [] } = useMarketCoins()

  // Keyed by the pair, so a slow answer for the last pair never shows up under this one.
  const rate = useQuery({
    queryKey: ["rate", from.id, to.id],
    queryFn: () => fetchRate(from.id, to.id),
    staleTime: 60_000,
    refetchInterval: 60_000,
  })

  const setPair = (nextFrom: PickedCoin, nextTo: PickedCoin) => {
    setFrom(nextFrom)
    setTo(nextTo)
  }
  const swap = () => setPair(to, from)

  const value = Number(amount) || 0
  const result = rate.data && value * rate.data.rate
  const resultText = result === undefined ? "" : formatAmount(result)

  return (
    <>
      <div className="relative mt-10 grid gap-1 lg:grid-cols-2">
        <section aria-label="From" className="flex min-h-64 min-w-0 flex-col justify-between gap-8 rounded-[3px] border border-border bg-card p-5 sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="amount" className="shrink-0 font-semibold">You have</label>
            <CoinPicker label="From" coin={from} onPick={(coin) => (coin.id === to.id ? swap() : setFrom(coin))} />
          </div>
          <div>
            <input
              id="amount"
              inputMode="decimal"
              autoComplete="off"
              maxLength={16}
              value={amount}
              onChange={(event) => {
                const next = event.target.value.replace(",", ".")
                if (/^\d*\.?\d*$/.test(next)) setAmount(next)
              }}
              placeholder="0"
              className={`${amountClass} -mx-2 w-[calc(100%+1rem)] rounded-md bg-transparent px-2 py-1 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring`}
            />
            <p className="mt-2 min-h-6 text-muted-foreground tabular-nums">
              {rate.data && `Worth ${formatPrice(value * rate.data.fromPrice)}`}
            </p>
          </div>
        </section>

        <button
          type="button"
          onClick={swap}
          aria-label={`Swap, convert ${to.name} to ${from.name}`}
          className="absolute top-1/2 left-1/2 z-10 grid size-11 -translate-1/2 rotate-90 place-items-center rounded-md bg-foreground text-background ring-4 ring-background transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:rotate-0"
        >
          <ArrowLeftRight className="size-5" />
        </button>

        <section aria-label="To" className="flex min-h-64 min-w-0 flex-col justify-between gap-8 rounded-[3px] bg-foreground p-5 pt-10 text-background sm:p-8 sm:pt-10 lg:pt-8">
          <div className="flex items-center justify-between gap-4">
            <p className="shrink-0 font-semibold">You get</p>
            <div className="min-w-0 text-foreground">
              <CoinPicker label="To" coin={to} onPick={(coin) => (coin.id === from.id ? swap() : setTo(coin))} />
            </div>
          </div>
          <div aria-live="polite">
            {rate.data ? (
              <>
                <p className={`${amountClass} py-1 wrap-anywhere ${resultText.length > 14 ? "text-2xl sm:text-3xl" : ""}`}>{resultText}</p>
                <p className="mt-2 min-h-6 opacity-75">{to.symbol.toUpperCase()}</p>
              </>
            ) : rate.isError ? (
              <>
                <p className="text-lg font-semibold">No rate for {from.name} to {to.name} right now.</p>
                <Button variant="secondary" className="mt-3" onClick={() => rate.refetch()} disabled={rate.isFetching}>
                  {rate.isFetching ? "Loading…" : "Try again"}
                </Button>
              </>
            ) : (
              <div role="status" aria-label="Loading the rate">
                <Skeleton className="h-14 w-56 max-w-full bg-background/20" />
                <Skeleton className="mt-2 h-6 w-16 bg-background/20" />
              </div>
            )}
          </div>
        </section>
      </div>

      <ConversionDisplay
        from={from}
        to={to}
        rate={rate.data?.rate}
        updatedAt={rate.dataUpdatedAt}
        fromPrices={coins.find((coin) => coin.id === from.id)?.sparkline}
        toPrices={coins.find((coin) => coin.id === to.id)?.sparkline}
      />
      <PopularPairs coins={coins} onPick={setPair} />
    </>
  )
}
