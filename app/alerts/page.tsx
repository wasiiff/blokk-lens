import AlertsClient from "@/components/alerts/AlertsClient"
import PageShell, { PageHeader, sectionClass } from "@/components/layout/PageShell"

export const metadata = {
  title: "Price alerts | BLOKK LENS",
  description: "Get told when a coin reaches your price",
}

export default function AlertsPage() {
  return (
    <PageShell className={sectionClass}>
      <PageHeader title="Your price alerts">Name a price, and the bell at the top tells you when the coin gets there.</PageHeader>
      <div className="mt-10 pb-20">
        <AlertsClient />
      </div>
    </PageShell>
  )
}
