import PageShell, { sectionClass } from "@/components/layout/PageShell"
import { CoinDetailSkeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <PageShell className={sectionClass}>
      <CoinDetailSkeleton />
    </PageShell>
  )
}
