"use client"

import { useState } from "react"
import { Check, Copy, RefreshCw } from "lucide-react"
import ChangeBlock from "@/components/coins/ChangeBlock"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { usd, type Portfolio } from "./types"

interface PortfolioHeaderProps {
  portfolio: Portfolio
  onRefresh: () => void
  isRefreshing: boolean
}

/** Change of the whole wallet, from what each priced holding was worth 24 hours ago. */
function change24h({ balances, totalValue }: Portfolio) {
  if (totalValue === 0) return null
  const before = balances.reduce((sum, { value, change24h }) => sum + value / (1 + (change24h ?? 0) / 100), 0)
  return (totalValue / before - 1) * 100
}

export default function PortfolioHeader({ portfolio, onRefresh, isRefreshing }: PortfolioHeaderProps) {
  const [copied, setCopied] = useState(false)
  const { walletAddress, totalValue, balances, failedChains, timestamp } = portfolio
  const unpriced = balances.filter(({ price }) => price === null).map(({ symbol }) => symbol)

  const copy = async () => {
    await navigator.clipboard.writeText(walletAddress)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <header className="pt-28 lg:pt-36">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
        <div>
          <h1 className="text-lg font-semibold text-muted-foreground">Your portfolio</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="font-display text-5xl font-extrabold leading-none tracking-[-0.03em] tabular-nums sm:text-7xl">{usd(totalValue)}</p>
            {totalValue > 0 && <ChangeBlock change={change24h(portfolio)} className="text-base" />}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="h-11 px-4 tabular-nums" onClick={copy} aria-label={copied ? "Address copied" : `Copy address ${walletAddress}`}>
            {walletAddress.slice(0, 6)}…{walletAddress.slice(-4)}
            {copied ? <Check /> : <Copy />}
          </Button>
          <Button variant="outline" className="h-11 px-4" onClick={onRefresh} disabled={isRefreshing}>
            <RefreshCw className={cn(isRefreshing && "motion-safe:animate-spin")} />
            {isRefreshing ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      </div>

      <p className="mt-5 text-sm text-muted-foreground">
        Checked at {new Date(timestamp).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}. Counts network coins and
        the most common tokens, so rarer tokens won&apos;t show.
      </p>
      {(failedChains.length > 0 || unpriced.length > 0) && (
        <p role="status" className="mt-3 border-l-2 border-foreground pl-3 text-sm">
          The total is incomplete.{" "}
          {failedChains.length > 0 && `${failedChains.join(", ")} didn't answer. `}
          {unpriced.length > 0 && `No price was found for ${unpriced.join(", ")}.`}
        </p>
      )}
    </header>
  )
}
