import JournalClient from "@/components/journal/JournalClient"
import PageShell, { PageHeader, sectionClass } from "@/components/layout/PageShell"

export const metadata = {
  title: "Trade journal | BLOKK LENS",
  description: "The trade setups you saved, and how they turned out",
}

export default function JournalPage() {
  return (
    <PageShell className={sectionClass}>
      <PageHeader title="Your trade journal">The setups you saved from the assistant, followed until they reach their target or their stop.</PageHeader>
      <div className="mt-10 pb-20">
        <JournalClient />
      </div>
    </PageShell>
  )
}
