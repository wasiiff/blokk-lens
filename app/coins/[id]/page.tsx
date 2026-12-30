import CoinDetailClient from "@/components/coins/CoinDetailClient"
import PageShell, { sectionClass } from "@/components/layout/PageShell"

export default async function CoinDetailPage({ params }: PageProps<"/coins/[id]">) {
  const { id } = await params

  return (
    <PageShell className={sectionClass}>
      <CoinDetailClient coinId={decodeURIComponent(id)} />
    </PageShell>
  )
}
