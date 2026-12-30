import Link from "next/link"
import type { ReactNode } from "react"
import MarketMap from "@/components/layout/MarketMap"
import { headingClass } from "@/components/layout/PageShell"
import { Logo } from "@/components/ui/logo"

/** Sign-in pages: the form, beside the live market map on wide screens. */
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <main className="flex flex-col px-6 py-6 sm:px-10 lg:px-16">
        <Link href="/" className="-ml-4 flex items-center self-start rounded-md focus-visible:outline-2 focus-visible:outline-ring">
          <Logo />
          <span className="font-display text-lg font-extrabold tracking-tight">Blokk Lens</span>
        </Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</div>
      </main>
      <aside className="hidden flex-col justify-center gap-10 border-l border-border bg-card p-12 lg:flex xl:p-16">
        <p className={headingClass}>The crypto market, drawn to scale.</p>
        <MarketMap />
      </aside>
    </div>
  )
}
