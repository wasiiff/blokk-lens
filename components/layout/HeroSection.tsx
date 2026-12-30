import LensWall from "./LensWall"
import MarketMap from "./MarketMap"
import { headingClass, sectionClass } from "./PageShell"

export default function HeroSection() {
  return (
    <>
      {/* The first screen, edge to edge below the fixed navbar. */}
      <section className="mx-[calc(50%-50vw)] mt-16 h-[calc(100svh-4rem)] min-h-160">
        <LensWall />
      </section>

      <section className={`${sectionClass} pt-14 pb-14 lg:pt-20`}>
        <div className="mb-8 grid gap-x-12 gap-y-4 lg:grid-cols-[1.5fr_1fr] lg:items-end">
          <h2 className={headingClass}>The crypto market, drawn to scale</h2>
          <p className="max-w-md leading-relaxed text-muted-foreground text-pretty">
            Every block is a coin, sized by what it&apos;s worth. Green is up over 24 hours, red is down. Open one for
            its chart.
          </p>
        </div>
        <MarketMap />
      </section>
    </>
  )
}
