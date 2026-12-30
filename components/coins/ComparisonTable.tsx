import Link from "next/link"
import type { ReactNode } from "react"
import { formatCompact, formatPercent, formatPrice } from "@/lib/format"
import type { ComparedCoin } from "@/lib/validators/coin"
import { CoinLogo } from "./CoinPicker"

const ROWS: { label: string; value: (coin: ComparedCoin) => ReactNode }[] = [
  { label: "Price", value: (coin) => formatPrice(coin.price) },
  { label: "24 hours", value: (coin) => formatPercent(coin.change24h) },
  { label: "7 days", value: (coin) => formatPercent(coin.change7d) },
  { label: "30 days", value: (coin) => formatPercent(coin.change30d) },
  { label: "1 year", value: (coin) => formatPercent(coin.change1y) },
  { label: "Market cap", value: (coin) => formatCompact(coin.marketCap, true) },
  { label: "Rank", value: (coin) => (coin.rank ? `#${coin.rank}` : "—") },
  { label: "24h volume", value: (coin) => formatCompact(coin.volume24h, true) },
  { label: "Volume / market cap", value: ({ volume24h, marketCap }) => (volume24h && marketCap ? `${((volume24h / marketCap) * 100).toFixed(2)}%` : "—") },
  { label: "From all-time high", value: (coin) => formatPercent(coin.athChange) },
  { label: "In circulation", value: (coin) => formatCompact(coin.circulatingSupply) },
  { label: "Maximum supply", value: (coin) => (coin.maxSupply ? formatCompact(coin.maxSupply) : "No limit") },
]

/** Coins as columns, figures as rows. Scrolls sideways when the columns don't fit. */
export default function ComparisonTable({ coins }: { coins: ComparedCoin[] }) {
  return (
    <div tabIndex={0} role="region" aria-label="Comparison table" className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring">
      <table className="w-full border-collapse text-sm tabular-nums">
        <thead>
          <tr className="border-b border-border">
            <th className="sticky left-0 bg-card"><span className="sr-only">Figure</span></th>
            {coins.map((coin) => (
              <th key={coin.id} scope="col" className="min-w-22 px-2 py-3 sm:min-w-28 sm:px-3 text-right font-semibold">
                <Link href={`/coins/${coin.id}`} aria-label={coin.name} className="inline-flex items-center gap-2 rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                  <CoinLogo coin={coin} size={20} />
                  {coin.symbol.toUpperCase()}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ label, value }) => (
            <tr key={label} className="border-b border-border last:border-0">
              <th scope="row" className="sticky left-0 bg-card py-2.5 pr-3 text-left font-normal text-muted-foreground">{label}</th>
              {coins.map((coin) => (
                <td key={coin.id} className="px-2 py-2.5 text-right sm:px-3 font-medium whitespace-nowrap">{value(coin)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
