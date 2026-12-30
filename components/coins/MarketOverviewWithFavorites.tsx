"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import MarketOverview, { type CoinSort } from "./MarketOverview"
import SearchContainer from "./SearchContainer"

const SORTS: { value: CoinSort; label: string }[] = [
  { value: "size", label: "Largest" },
  { value: "up", label: "Rising" },
  { value: "down", label: "Falling" },
  { value: "volume", label: "Most traded" },
]

export default function MarketOverviewWithFavorites() {
  const [searchQuery, setSearchQuery] = useState("")
  const [sort, setSort] = useState<CoinSort>("size")

  return (
    <div>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <SearchContainer onSearchChange={setSearchQuery} className="w-full lg:max-w-md" />
        <div role="group" aria-label="Sort coins" className="flex flex-wrap gap-x-5 sm:gap-x-7">
          {SORTS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={sort === value}
              onClick={() => setSort(value)}
              className={cn(
                "h-11 border-b-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-base",
                sort === value
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <MarketOverview searchQuery={searchQuery} sort={sort} />
    </div>
  )
}
