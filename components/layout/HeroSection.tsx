import Link from "next/link"
import MarketMap from "./MarketMap"

export default function HeroSection() {
  return (
    <section className="px-2 pt-28 pb-14 sm:px-4 md:px-8 lg:px-12 lg:pt-36">
      <div className="mb-10 grid gap-x-12 gap-y-6 lg:grid-cols-[1.5fr_1fr] lg:items-end">
        <h1 className="font-display text-[clamp(2.25rem,5.6vw,5rem)] font-extrabold leading-[0.95] tracking-[-0.035em] text-balance [font-stretch:115%]">
          The crypto market, drawn to scale.
        </h1>

        <div className="max-w-md">
          <p className="text-base leading-relaxed text-muted-foreground text-pretty sm:text-lg">
            Every block is a coin, sized by what it&apos;s worth. Green is up over 24 hours, red is down. Open one
            for its chart.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a
              href="#market"
              className="inline-flex h-11 items-center rounded-md bg-foreground px-5 text-sm font-semibold text-background transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Browse all coins
            </a>
            <Link
              href="/trading-assistant"
              className="inline-flex h-11 items-center text-sm font-semibold underline decoration-border decoration-2 underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Ask the AI assistant
            </Link>
          </div>
        </div>
      </div>

      <MarketMap />
    </section>
  )
}
