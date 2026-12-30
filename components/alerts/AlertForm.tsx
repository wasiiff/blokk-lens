"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useId, useState, type FormEvent } from "react"
import CoinPicker, { type PickedCoin } from "@/components/coins/CoinPicker"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { alertDirection } from "@/lib/alerts"
import { formatPercent, formatPrice } from "@/lib/format"
import { createAlert, fetchComparison } from "@/services/queries"

const MOVES = [-10, -5, 5, 10]

/** Plain digits, never "1e-7", for typing into the price field. */
const asInput = (price: number) => Number(price.toPrecision(5)).toFixed(12).replace(/\.?0+$/, "")

/** Sets a price alert. With `fixedCoin` the coin can't be changed. */
export default function AlertForm({ fixedCoin, onDone }: { fixedCoin?: PickedCoin; onDone?: () => void }) {
  const fieldId = useId()
  const queryClient = useQueryClient()
  const [picked, setPicked] = useState<PickedCoin>()
  const [text, setText] = useState("")
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const coin = fixedCoin ?? picked

  const live = useQuery({
    queryKey: ["alert-price", coin?.id],
    queryFn: () => fetchComparison([coin!.id]),
    enabled: !!coin,
    refetchInterval: 60_000,
  })
  const now = live.data?.[0]?.price
  const price = Number(text)
  const direction = now && price > 0 ? alertDirection(price, now) : null

  const save = useMutation({
    mutationFn: createAlert,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alerts"] })
      setText("")
      setRequestId(crypto.randomUUID())
      onDone?.()
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (coin && price > 0) save.mutate({ id: requestId, coinId: coin.id, price })
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-5">
        {!fixedCoin && (
          <CoinPicker
            label="Choose a coin"
            coin={picked}
            onPick={(next) => {
              setPicked(next)
              setText("")
              save.reset()
            }}
          />
        )}
        <div className="min-w-48 flex-1">
          <Label htmlFor={fieldId}>Tell me at this price, in US dollars</Label>
          <Input
            id={fieldId}
            inputMode="decimal"
            autoComplete="off"
            maxLength={20}
            value={text}
            disabled={!coin}
            onChange={(event) => {
              const next = event.target.value.replace(",", ".")
              if (/^\d*\.?\d*$/.test(next)) setText(next)
              save.reset()
            }}
            aria-describedby={`${fieldId}-note`}
            className="mt-2 h-12 bg-background text-base tabular-nums md:text-base"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Distance from the price now">
        {MOVES.map((move) => (
          <Button key={move} type="button" variant="outline" disabled={!now} className="h-10 tabular-nums" onClick={() => setText(asInput(now! * (1 + move / 100)))}>
            {move > 0 ? "+" : "−"}{Math.abs(move)}%
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p id={`${fieldId}-note`} role={save.isError ? "alert" : "status"} className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground tabular-nums text-pretty">
          {save.isError
            ? save.error.message
            : !coin
              ? "Pick a coin to see its price."
              : direction
                ? `When ${coin.symbol.toUpperCase()} ${direction === "above" ? "rises" : "falls"} to ${formatPrice(price)}, ${formatPercent((price / now! - 1) * 100)} from ${formatPrice(now)} now.`
                : now
                  ? `${coin.name} is at ${formatPrice(now)} now.`
                  : live.isLoading
                    ? "Loading the price…"
                    : "There's no live price for this coin right now."}
        </p>
        <Button type="submit" disabled={!direction || save.isPending} className="h-11 bg-foreground px-5 text-background hover:bg-foreground/85">
          {save.isPending ? "Setting…" : "Set alert"}
        </Button>
      </div>
    </form>
  )
}
