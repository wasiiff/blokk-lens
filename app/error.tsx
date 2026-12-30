"use client"

import Link from "next/link"
import { useEffect } from "react"
import PageShell, { PageHeader, sectionClass } from "@/components/layout/PageShell"
import { Button } from "@/components/ui/button"

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error])

  return (
    <PageShell className={sectionClass}>
      <PageHeader title="This page broke">Something went wrong on our side. Trying again usually fixes it.</PageHeader>
      <div className="mt-8 flex gap-3">
        <Button className="h-11 bg-foreground text-background hover:bg-foreground/85 px-5" onClick={() => retry()}>Try again</Button>
        <Button variant="outline" className="h-11 px-5" asChild><Link href="/">Back to markets</Link></Button>
      </div>
    </PageShell>
  )
}
