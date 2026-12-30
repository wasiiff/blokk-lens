import Link from "next/link"
import PageShell, { PageHeader, sectionClass } from "@/components/layout/PageShell"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <PageShell className={sectionClass}>
      <PageHeader title="There's no page here">The link may be old or mistyped.</PageHeader>
      <Button className="mt-8 h-11 bg-foreground text-background hover:bg-foreground/85 px-5" asChild><Link href="/">Back to markets</Link></Button>
    </PageShell>
  )
}
