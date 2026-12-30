import ConversionClient from "@/components/coins/ConversionClient"
import PageShell, { PageHeader, sectionClass } from "@/components/layout/PageShell"

export const metadata = {
  title: "Crypto Converter | BLOKK LENS",
  description: "See what one coin is worth in another at the current market rate",
}

export default function ConvertPage() {
  return (
    <PageShell className={sectionClass}>
      <PageHeader title="What's it worth?">Turn any coin into any other at the current market rate.</PageHeader>
      <ConversionClient />
    </PageShell>
  )
}
