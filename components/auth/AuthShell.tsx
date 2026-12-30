"use client"

import Link from "next/link"
import { useSelectedLayoutSegment } from "next/navigation"
import type { ReactNode } from "react"
import MarketMap from "@/components/layout/MarketMap"
import { headingClass } from "@/components/layout/PageShell"
import { Logo } from "@/components/ui/logo"
import { cn } from "@/lib/utils"

const slide = "motion-safe:transition-transform motion-safe:duration-600 motion-safe:ease-[cubic-bezier(0.65,0,0.35,1)]"

/** Sign-in pages beside the live market map. On wide screens signing in is on the left and creating an account on the right, and they slide past each other. */
export default function AuthShell({ children }: { children: ReactNode }) {
  const segment = useSelectedLayoutSegment()
  const isRegister = segment === "register"

  return (
    <div className="grid min-h-screen overflow-x-clip bg-background lg:grid-cols-2">
      <main className={cn("flex flex-col px-6 py-6 sm:px-10 lg:px-16", slide, isRegister && "lg:translate-x-full")}>
        <Link href="/" className="-ml-4 flex items-center self-start rounded-md focus-visible:outline-2 focus-visible:outline-ring">
          <Logo />
          <span className="font-display text-lg font-extrabold tracking-tight">Blokk Lens</span>
        </Link>
        <div key={segment} className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-500">
          {children}
        </div>
      </main>
      {/* On top, so the map covers the form while they pass. A pixel wider each side, so its outer border stays off the screen. */}
      <aside className={cn("relative z-10 -mx-px hidden flex-col justify-center gap-10 border-x border-border bg-card p-12 lg:flex xl:p-16", slide, isRegister && "lg:-translate-x-full")}>
        <p className={headingClass}>The crypto market, drawn to scale.</p>
        <MarketMap />
      </aside>
    </div>
  )
}
