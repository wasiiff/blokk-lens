"use client"

import Link from "next/link"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { formatPercent } from "@/lib/format"
import { treemap } from "@/lib/treemap"
import { cn } from "@/lib/utils"
import { moveColor } from "./ChangeBlock"

export interface Block {
  id: string
  href: string
  symbol: string
  /** What a screen reader says for the block. */
  label: string
  /** Decides the block's area. */
  size: number
  change?: number | null
  /** Shown on blocks with room for it. */
  detail: string
}

interface BlockMapProps {
  blocks: Block[]
  loading?: boolean
  /** Shown when there is nothing to draw. */
  empty: ReactNode
  /** The line under the map. Gets the block being looked at, and how many are drawn. */
  children: (activeId: string, count: number) => ReactNode
  className?: string
}

const MAX_TILES = 24
const MIN_TILE_SIDE = 28
const LOADING_SIZES = [52, 11, 9, 5, 4, 3, 2.5, 2, 1.8, 1.4, 1.2, 1]

export default function BlockMap({ blocks, loading, empty, children, className }: BlockMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(mapRef.current!)
    return () => observer.disconnect()
  }, [])

  const shown = blocks
    .filter((block) => block.size > 0)
    .sort((a, b) => b.size - a.size)
    .slice(0, MAX_TILES)
  const layout = () => treemap(shown, (block) => block.size, size.width, size.height)
  let tiles = layout()
  // Drop the smallest blocks until every one is big enough to tap.
  while (tiles.length > 1 && tiles.some((tile) => Math.min(tile.width, tile.height) < MIN_TILE_SIDE)) {
    shown.pop()
    tiles = layout()
  }
  const active = shown.find((block) => block.id === activeId) ?? shown[0]
  // Until the map is measured there are no tiles, though there may be blocks.
  const waiting = tiles.length === 0 && (loading || shown.length > 0)

  return (
    <div>
      <div ref={mapRef} className={cn("relative h-105 lg:h-115", className)} onMouseLeave={() => setActiveId(null)}>
        {tiles.map(({ item: block, x, y, width, height }) => {
          const fontSize = Math.min(width / (block.symbol.length * 0.95), height / 3.2, 88)
          const showChange = width >= 64 && height >= 52
          return (
            <Link
              key={block.id}
              href={block.href}
              aria-label={block.label}
              onMouseEnter={() => setActiveId(block.id)}
              onFocus={() => setActiveId(block.id)}
              className="group absolute p-px focus-visible:z-10 focus-visible:outline-none"
              style={{ left: x, top: y, width, height }}
            >
              <span
                className="flex h-full flex-col justify-between overflow-hidden rounded-[3px] text-white transition-[filter] duration-150 group-hover:brightness-125 group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background"
                style={{ backgroundColor: moveColor(block.change ?? 0), padding: showChange ? Math.min(width * 0.06, 20) : 3 }}
              >
                {fontSize >= 9 && (
                  <span className="font-display font-extrabold leading-none tracking-tight" style={{ fontSize }}>
                    {block.symbol}
                  </span>
                )}
                {showChange && (
                  <span className="flex flex-wrap justify-between gap-x-3 text-xs font-medium tabular-nums sm:text-sm">
                    {formatPercent(block.change)}
                    {width >= 180 && <span>{block.detail}</span>}
                  </span>
                )}
              </span>
            </Link>
          )
        })}

        {waiting && (
          <div role="status" aria-label="Loading the map" className="absolute inset-0">
            {treemap(LOADING_SIZES, (value) => value, size.width, size.height).map(({ x, y, width, height }, i) => (
              <div key={i} className="absolute p-px" style={{ left: x, top: y, width, height }}>
                <div className="block-pulse size-full rounded-[3px] bg-muted-foreground/40" style={{ animationDelay: `${i * 90}ms` }} />
              </div>
            ))}
          </div>
        )}
        {!waiting && tiles.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-4 rounded-[3px] bg-muted px-6 text-center text-sm text-muted-foreground">
            {empty}
          </div>
        )}
      </div>

      <div className="mt-3 flex min-h-12 flex-wrap items-baseline justify-between gap-x-8 gap-y-1 text-sm text-muted-foreground tabular-nums sm:min-h-6">
        {active && tiles.length > 0 && children(active.id, shown.length)}
      </div>
    </div>
  )
}
