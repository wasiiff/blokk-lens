"use client"

import Link from "next/link"
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion"
import { useEffect, useRef, useState, type PointerEvent } from "react"
import { moveColor } from "@/components/coins/ChangeBlock"
import { formatPercent } from "@/lib/format"
import { useMarketCoins } from "@/lib/hooks/useMarketCoins"
import { cn } from "@/lib/utils"
import type { MarketCoin } from "@/types/types"

const ZOOM = 2
/** Enough to go round the headline on the widest grid. Any left over fall outside the wall and are clipped. */
const BLOCKS = 100
const SPRING = { stiffness: 260, damping: 30, mass: 0.6 }

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

interface WallProps {
  coins: MarketCoin[]
  loading: boolean
  /** The copy seen through the lens: blocks in colour, with their change. */
  magnified?: boolean
}

/** The whole first screen. Drawn twice: once plain, once inside the lens. */
function Wall({ coins, loading, magnified }: WallProps) {
  const Heading = magnified ? "p" : "h1"
  const top = coins[0]

  return (
    <div className="relative grid size-full auto-rows-[0px] grid-cols-5 grid-rows-[repeat(9,minmax(0,1fr))] overflow-hidden sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 lg:grid-rows-[repeat(8,minmax(0,1fr))] xl:grid-cols-14 2xl:grid-cols-16">
      <div className="col-span-full col-start-1 row-start-4 row-end-10 flex flex-col justify-end px-6 pb-6 sm:px-10 md:col-end-10 md:px-16 lg:col-end-9 lg:row-end-9 lg:pr-0 lg:pb-10 lg:pl-[max(6rem,calc(50vw-604px))] xl:col-end-10 2xl:col-end-13">
        <Heading className="font-display text-[clamp(2.75rem,min(14vw,13.5svh),10rem)] font-extrabold leading-[0.88]! tracking-[-0.045em] [font-stretch:115%] lg:text-[clamp(2.75rem,min(8.6vw,13.5svh),10rem)]">
          See crypto
          <br />
          up close.
        </Heading>
        {/* The lens keeps clear of this part, so it never covers a button. */}
        <div data-lens-rest className="mt-5 lg:mt-8">
          <p className="max-w-lg text-base leading-relaxed text-muted-foreground text-pretty sm:text-lg">
            Live prices for the biggest coins, and an AI assistant to ask about them.
            {top && (
              <>
                {" "}In the lens:{" "}
                <Link href={`/coins/${top.id}`} className={cn("font-semibold text-foreground underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground", focusRing)}>
                  {top.name}
                </Link>
                , <span className="tabular-nums">{formatPercent(top.price_change_percentage_24h)}</span> in 24 hours.
              </>
            )}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 lg:mt-7">
            <a href="#market" className={cn("inline-flex h-12 items-center rounded-[3px] bg-foreground px-6 font-semibold text-background transition-opacity hover:opacity-85", focusRing)}>
              Browse all coins
            </a>
            <Link href="/trading-assistant" className={cn("inline-flex h-12 items-center font-semibold underline decoration-border decoration-2 underline-offset-4 transition-colors hover:decoration-foreground", focusRing)}>
              Ask the AI assistant
            </Link>
          </div>
        </div>
      </div>

      {Array.from({ length: BLOCKS }, (_, i) => {
        const coin = coins[i]
        const block = cn(
          "flex size-full flex-col justify-between overflow-hidden rounded-[3px] p-1.5 sm:p-2",
          magnified ? "text-white" : "bg-foreground/6 text-muted-foreground",
          loading && "block-pulse"
        )
        return (
          <div
            key={i}
            // The biggest mover goes where the lens rests, clear of the headline.
            data-lens-home={i === 0 || undefined}
            className={cn("min-h-0 min-w-0 p-px", i === 0 && "col-start-4 row-start-2 sm:-col-start-3 lg:-col-start-4 lg:row-start-3")}
          >
            {coin ? (
              // The map and the coin list below hold the same links for keyboards and screen readers.
              <Link
                href={`/coins/${coin.id}`}
                prefetch={false}
                tabIndex={-1}
                aria-hidden="true"
                className={block}
                style={magnified ? { backgroundColor: moveColor(coin.price_change_percentage_24h ?? 0) } : undefined}
              >
                <span className="font-display text-sm font-extrabold leading-none tracking-tight sm:text-base">{coin.symbol.toUpperCase()}</span>
                {magnified && <span className="text-[11px] font-medium leading-none tabular-nums">{formatPercent(coin.price_change_percentage_24h)}</span>}
              </Link>
            ) : (
              <div aria-hidden="true" className={block} style={loading ? { animationDelay: `${(i % 14) * 90}ms` } : undefined} />
            )}
          </div>
        )
      })}
    </div>
  )
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/** First screen: a wall of live coins with a lens that follows the pointer and rests on the biggest mover. */
export default function LensWall() {
  const { data = [], isLoading } = useMarketCoins()
  const reduceMotion = useReducedMotion()
  const wallRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ width: 0, height: 0, lens: 0, homeX: 0, homeY: 0 })

  // Longer symbols don't fit a block.
  const coins = data.filter((coin) => coin.symbol.length <= 5 && coin.price_change_percentage_24h != null).slice(0, BLOCKS)
  const move = (coin: MarketCoin) => Math.abs(coin.price_change_percentage_24h ?? 0)
  const top = coins.reduce<MarketCoin | undefined>((best, coin) => (best && move(best) >= move(coin) ? best : coin), undefined)
  const ordered = top ? [top, ...coins.filter((coin) => coin !== top)] : []

  // The point being looked at.
  const targetX = useMotionValue(0)
  const targetY = useMotionValue(0)
  const springX = useSpring(targetX, SPRING)
  const springY = useSpring(targetY, SPRING)
  const x = reduceMotion ? targetX : springX
  const y = reduceMotion ? targetY : springY

  // The lens stays on screen even when that point is at an edge.
  const half = box.lens / 2
  const lensX = useTransform(() => clamp(x.get(), half, box.width - half) - half)
  const lensY = useTransform(() => clamp(y.get(), half, box.height - half) - half)
  const innerX = useTransform(() => x.get() - lensX.get() - x.get() * ZOOM)
  const innerY = useTransform(() => y.get() - lensY.get() - y.get() * ZOOM)

  useEffect(() => {
    const wall = wallRef.current!
    const observer = new ResizeObserver(() => {
      const home = wall.querySelector<HTMLElement>("[data-lens-home]")!
      const homeX = home.offsetLeft + home.offsetWidth / 2
      const homeY = home.offsetTop + home.offsetHeight / 2
      setBox({
        width: wall.clientWidth,
        height: wall.clientHeight,
        lens: Math.round(Math.max(home.offsetWidth, home.offsetHeight) * ZOOM * 1.2),
        homeX,
        homeY,
      })
      targetX.jump(homeX)
      targetY.jump(homeY)
      springX.jump(homeX)
      springY.jump(homeY)
    })
    observer.observe(wall)
    return () => observer.disconnect()
  }, [targetX, targetY, springX, springY])

  const rest = () => {
    targetX.set(box.homeX)
    targetY.set(box.homeY)
  }

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return
    if ((event.target as Element).closest("[data-lens-rest]")) return rest()
    const bounds = event.currentTarget.getBoundingClientRect()
    targetX.set(event.clientX - bounds.left)
    targetY.set(event.clientY - bounds.top)
  }

  return (
    <div ref={wallRef} className="relative size-full overflow-hidden" onPointerMove={follow} onPointerLeave={rest}>
      <Wall coins={ordered} loading={isLoading} />

      {top && box.lens > 0 && (
        <motion.div
          inert
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 overflow-hidden rounded-lg bg-background shadow-2xl"
          style={{ x: lensX, y: lensY, width: box.lens, height: box.lens }}
          initial={reduceMotion ? false : { opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
        >
          <motion.div className="absolute top-0 left-0 origin-top-left" style={{ x: innerX, y: innerY, scale: ZOOM, width: box.width, height: box.height }}>
            <Wall coins={ordered} loading={false} magnified />
          </motion.div>
          <div className="absolute inset-0 rounded-lg border-4 border-foreground" />
        </motion.div>
      )}
    </div>
  )
}
