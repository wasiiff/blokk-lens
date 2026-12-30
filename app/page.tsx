import MarketOverviewWithFavorites from "@/components/coins/MarketOverviewWithFavorites"
import MarketStats from "@/components/coins/MarketStats"
import TrendingSection from "@/components/coins/TrendingSection"
import Footer from "@/components/layout/Footer"
import HeroSection from "@/components/layout/HeroSection"
import Navbar from "@/components/layout/Navbar"

const sectionClass = "px-2 sm:px-4 md:px-8 lg:px-12"
const headingClass =
  "font-display text-3xl font-extrabold leading-none tracking-[-0.03em] text-balance [font-stretch:115%] sm:text-4xl lg:text-5xl"

export default function Home() {
  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 md:px-8 lg:px-12">
        <Navbar />

        <main>
          <HeroSection />

          <section className={`${sectionClass} py-14 lg:py-20`}>
            <h2 className={headingClass}>The last 24 hours</h2>
            <div className="mt-10 grid gap-14 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
              <MarketStats />
              <TrendingSection />
            </div>
          </section>

          <section id="market" className={`${sectionClass} scroll-mt-12 py-14 lg:py-20`}>
            <h2 className={`${headingClass} mb-8`}>Explore every coin</h2>
            <MarketOverviewWithFavorites />
          </section>
        </main>

        <Footer />
      </div>
    </div>
  )
}
