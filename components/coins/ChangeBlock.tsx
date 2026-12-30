import { formatPercent, roundPercent } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Deeper colour for a bigger move, full strength at 6%. Always dark enough for white text. */
export function moveColor(change: number) {
  const move = roundPercent(change)
  if (move === 0) return "oklch(0.36 0 0)"
  const strength = Math.min(Math.abs(move) / 6, 1)
  return `oklch(${0.39 + strength * 0.09} ${0.085 + strength * 0.075} ${move > 0 ? 155 : 25})`
}

/** A 24-hour change in the same colours as the market map. */
export default function ChangeBlock({ change, className }: { change?: number | null; className?: string }) {
  if (change == null) return <span className={cn("text-sm text-muted-foreground", className)}>No 24h data</span>
  return (
    <span
      className={cn("inline-block rounded-[3px] px-2 py-1 text-sm font-semibold leading-none text-white tabular-nums", className)}
      style={{ backgroundColor: moveColor(change) }}
    >
      {formatPercent(change)}
    </span>
  )
}
