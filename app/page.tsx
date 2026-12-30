import MarketOverviewWithFavorites from "@/components/coins/MarketOverviewWithFavorites"
import MarketStats from "@/components/coins/MarketStats"
import TrendingSection from "@/components/coins/TrendingSection"
import HeroSection from "@/components/layout/HeroSection"
import PageShell, { headingClass, sectionClass } from "@/components/layout/PageShell"
import ToolWall from "@/components/layout/ToolWall"

export default function Home() {
  return (
    <PageShell>
      <HeroSection />

      <section className={`${sectionClass} py-14 lg:py-20`}>
        <h2 className={headingClass}>The last 24 hours</h2>
        <div className="mt-10 grid gap-14 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
          <MarketStats />
          <TrendingSection />
        </div>
      </section>

      <section id="tools" className={`${sectionClass} scroll-mt-10 py-14 lg:py-20`}>
        <ToolWall />
      </section>

      <section id="market" className={`${sectionClass} scroll-mt-10 py-14 lg:py-20`}>
        <h2 className={`${headingClass} mb-8`}>Explore every coin</h2>
        <MarketOverviewWithFavorites />
      </section>
    </PageShell>
  )
}
