import PageShell, { sectionClass } from "@/components/layout/PageShell"
import PortfolioClient from "@/components/portfolio/PortfolioClient"

export const metadata = {
  title: "Portfolio | BLOKK LENS",
  description: "See what your wallet holds across eight networks",
}

export default function PortfolioPage() {
  return (
    <PageShell className={sectionClass}>
      <PortfolioClient />
    </PageShell>
  )
}
