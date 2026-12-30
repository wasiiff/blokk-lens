import Link from "next/link"
import { moveColor } from "@/components/coins/ChangeBlock"
import { formatPercent, formatPrice } from "@/lib/format"
import { rewardToRisk } from "@/lib/trade-outcome"
import type { TradeSetup } from "@/lib/validators/trade"

/** The plan of a trade: what, where in, where out, and how much is risked for how much. */
export default function TradeLevels({ trade }: { trade: Omit<TradeSetup, "id"> }) {
  const { coinId, symbol, name, direction, entry, stop, target, reason } = trade
  const reward = rewardToRisk(trade)
  const distance = (price: number) => formatPercent((price / entry - 1) * 100)

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-semibold">
          {direction === "long" ? "Long" : "Short"}{" "}
          <Link href={`/coins/${coinId}`} aria-label={name} className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring">{symbol.toUpperCase()}</Link>
        </h3>
        <p className="text-sm text-muted-foreground tabular-nums">Risks $1 to make ${reward.toFixed(2)}</p>
      </div>

      {/* Risk and reward to scale, meeting at the entry. */}
      <div aria-hidden className="mt-3 flex h-1.5 gap-0.5">
        <span className="min-w-1 rounded-[2px]" style={{ flexGrow: 1, backgroundColor: moveColor(-6) }} />
        <span className="min-w-1 rounded-[2px]" style={{ flexGrow: reward, backgroundColor: moveColor(6) }} />
      </div>

      <dl className="mt-3 grid grid-cols-[auto_auto_auto] justify-between gap-1 tabular-nums sm:grid-cols-3 sm:gap-3">
        {[
          { label: "Stop", price: stop, note: distance(stop) },
          { label: "Entry", price: entry, note: null },
          { label: "Target", price: target, note: distance(target) },
        ].map(({ label, price, note }) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-sm font-semibold wrap-anywhere max-[359px]:text-[13px] sm:text-base">{formatPrice(price)}</dd>
            {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
          </div>
        ))}
      </dl>
      {reason && <p className="mt-3 text-sm text-muted-foreground text-pretty wrap-anywhere">{reason}</p>}
    </>
  )
}
