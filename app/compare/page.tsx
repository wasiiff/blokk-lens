import CompareClient from "@/components/coins/CompareClient"
import PageShell, { PageHeader, sectionClass } from "@/components/layout/PageShell"
import { coinIdSchema, MAX_COMPARED } from "@/lib/validators/coin"

export const metadata = {
  title: "Compare coins | BLOKK LENS",
  description: "Up to four coins side by side, on one chart and in one table",
}

export default async function ComparePage({ searchParams }: PageProps<"/compare">) {
  const { coins } = await searchParams
  const ids = typeof coins === "string" ? [...new Set(coins.split(","))].filter((id) => coinIdSchema.safeParse(id).success).slice(0, MAX_COMPARED) : []

  return (
    <PageShell className={sectionClass}>
      <PageHeader title="Side by side">Up to {MAX_COMPARED} coins on one chart, with their figures next to each other.</PageHeader>
      <CompareClient initialIds={ids.length > 0 ? ids : ["bitcoin", "ethereum"]} />
    </PageShell>
  )
}
