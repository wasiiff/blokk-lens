import { formatAmount } from "@/lib/format"
import ChangeBlock from "./ChangeBlock"
import type { PickedCoin } from "./CoinPicker"
import Sparkline from "./Sparkline"

interface ConversionDisplayProps {
  from: PickedCoin
  to: PickedCoin
  rate?: number
  updatedAt: number
  fromPrices?: number[]
  toPrices?: number[]
}

/** The rate both ways, and how it moved over the last 7 days. */
export default function ConversionDisplay({ from, to, rate, updatedAt, fromPrices, toPrices }: ConversionDisplayProps) {
  const a = from.symbol.toUpperCase()
  const b = to.symbol.toUpperCase()
  // Coins listed for under a week have shorter histories, which wouldn't line up.
  const history =
    fromPrices && toPrices && fromPrices.length > 1 && fromPrices.length === toPrices.length
      ? fromPrices.map((price, i) => price / toPrices[i])
      : null

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-16">
      <div className="min-h-20 text-lg font-semibold tabular-nums">
        {rate !== undefined && (
          <>
            <p>1 {a} = {formatAmount(rate)} {b}</p>
            <p>1 {b} = {formatAmount(1 / rate)} {a}</p>
            <p className="mt-2 text-sm font-normal text-muted-foreground">
              Checked at {new Date(updatedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}, refreshes every minute.
              Exchanges charge their own fees and spreads.
            </p>
          </>
        )}
      </div>
      {history && (
        <div>
          <div className="flex items-center justify-between gap-4">
            <p className="font-semibold">{a} in {b}, last 7 days</p>
            <ChangeBlock change={(history[history.length - 1] / history[0] - 1) * 100} />
          </div>
          <Sparkline prices={history} className="mt-3 h-24 w-full" />
        </div>
      )}
    </div>
  )
}
