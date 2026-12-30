/** Price line over the last 7 days. */
export default function Sparkline({ prices, className }: { prices: number[]; className?: string }) {
  const low = Math.min(...prices)
  const high = Math.max(...prices)
  const middle = (low + high) / 2
  // Show at least a 2% range, so a stablecoin reads as flat and not as wild swings.
  const range = Math.max(high - low, middle * 0.02) || 1
  const points = prices.map((price, i) => `${(i / (prices.length - 1)) * 100},${20 - ((price - middle) / range) * 36}`)

  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" className={className}>
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
