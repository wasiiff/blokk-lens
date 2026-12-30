import FavoritesClient from "@/components/coins/FavoritesClient"
import PageShell, { PageHeader, sectionClass } from "@/components/layout/PageShell"

export const metadata = {
  title: "Watchlist | BLOKK LENS",
  description: "The coins you starred, with live prices",
}

export default function FavoritesPage() {
  return (
    <PageShell className={sectionClass}>
      <PageHeader title="Your watchlist">The coins you starred, with their price and last 7 days.</PageHeader>
      <div className="mt-10 pb-20">
        <FavoritesClient />
      </div>
    </PageShell>
  )
}
