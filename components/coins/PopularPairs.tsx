import { formatAmount } from "@/lib/format"
import type { MarketCoin } from "@/types/types"
import { CoinLogo, type PickedCoin } from "./CoinPicker"

const PAIRS = [
  ["bitcoin", "ethereum"],
  ["bitcoin", "tether"],
  ["ethereum", "tether"],
  ["solana", "bitcoin"],
  ["binancecoin", "ethereum"],
  ["ripple", "bitcoin"],
]

/** Common pairs with their current rates. */
export default function PopularPairs({ coins, onPick }: { coins: MarketCoin[]; onPick: (from: PickedCoin, to: PickedCoin) => void }) {
  const pairs = PAIRS.map((ids) => ids.map((id) => coins.find((coin) => coin.id === id && coin.current_price))).filter(
    (pair): pair is [MarketCoin, MarketCoin] => pair.every(Boolean)
  )
  if (pairs.length === 0) return null

  return (
    <section className="py-16 lg:py-20">
      <h2 className="text-2xl font-bold tracking-tight">Common pairs</h2>
      <div className="mt-6 grid pr-px pb-px sm:grid-cols-2 lg:grid-cols-3">
        {pairs.map(([from, to]) => (
          <button
            key={`${from.id}-${to.id}`}
            type="button"
            onClick={() => {
              onPick(from, to)
              document.getElementById("amount")?.focus()
            }}
            className="-mr-px -mb-px flex min-w-0 items-center gap-4 border border-border bg-card p-5 text-left transition-colors hover:bg-muted/60 focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            <span className="flex -space-x-2">
              <CoinLogo coin={from} />
              <CoinLogo coin={to} />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{from.name} to {to.name}</span>
              <span className="block truncate text-sm text-muted-foreground tabular-nums">
                1 {from.symbol.toUpperCase()} = {formatAmount(from.current_price / to.current_price)} {to.symbol.toUpperCase()}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
