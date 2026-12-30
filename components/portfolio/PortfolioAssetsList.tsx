import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import ChangeBlock from "@/components/coins/ChangeBlock"
import { formatAmount, formatPrice } from "@/lib/format"
import { usd, type Holding } from "./types"

const EXPLORERS: Record<string, string> = {
  ethereum: "https://etherscan.io",
  polygon: "https://polygonscan.com",
  bsc: "https://bscscan.com",
  arbitrum: "https://arbiscan.io",
  optimism: "https://optimistic.etherscan.io",
  base: "https://basescan.org",
  avalanche: "https://snowtrace.io",
  fantom: "https://explorer.fantom.network",
}

/** Every holding, largest first. The API already sorts them. */
export default function PortfolioAssetsList({ balances, walletAddress }: { balances: Holding[]; walletAddress: string }) {
  return (
    <section>
      <h2 className="border-b border-border pb-3 text-lg font-semibold">
        {balances.length} {balances.length === 1 ? "holding" : "holdings"}
      </h2>
      <ul>
        {balances.map((holding) => {
          const { chain, chainName, symbol, tokenAddress, balance, price } = holding
          const explorer = EXPLORERS[chain]
          return (
            <li
              key={`${chain}-${tokenAddress ?? "native"}`}
              className="flex items-center gap-3 border-b border-border py-3 tabular-nums sm:gap-4"
            >
              <span className="size-9 shrink-0 overflow-hidden rounded-full bg-muted">
                {holding.image.startsWith("https://") && <Image src={holding.image} alt="" width={36} height={36} className="size-9 object-cover" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <Link href={`/coins/${holding.coingeckoId}`} className="font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                    {symbol}
                  </Link>
                  <span className="text-sm text-muted-foreground">on {chainName}</span>
                </p>
                <p className="text-sm text-muted-foreground wrap-anywhere">
                  {formatAmount(balance)}
                  {price !== null && <span className="hidden sm:inline"> at {formatPrice(price)}</span>}
                </p>
              </div>
              <ChangeBlock change={holding.change24h} className="hidden sm:inline-block" />
              <p className="min-w-20 text-right font-semibold sm:min-w-28">{price === null ? "No price" : usd(holding.value)}</p>
              <a
                href={tokenAddress ? `${explorer}/token/${tokenAddress}?a=${walletAddress}` : `${explorer}/address/${walletAddress}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${symbol} on ${chainName} in the block explorer`}
                className="-mr-2 grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ArrowUpRight className="size-4" />
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
