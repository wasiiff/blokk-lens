import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import Footer from "./Footer"
import Navbar from "./Navbar"

export const sectionClass = "px-2 sm:px-4 md:px-8 lg:px-12"
export const headingClass =
  "font-display text-3xl font-extrabold leading-none tracking-[-0.03em] text-balance [font-stretch:115%] sm:text-4xl lg:text-5xl"

/** Navbar, page gutters and footer. */
export default function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      <Navbar />
      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 md:px-8 lg:px-12">
        <main className={cn("min-h-[75vh]", className)}>{children}</main>
        <Footer />
      </div>
    </div>
  )
}

/** Page title with room for the fixed navbar. */
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="pt-28 lg:pt-36">
      <h1 className={headingClass}>{title}</h1>
      {children && <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground text-pretty sm:text-lg">{children}</p>}
    </header>
  )
}
