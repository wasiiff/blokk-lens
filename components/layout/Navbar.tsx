"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useCallback, useRef, useState } from "react"
import { Menu, X } from "lucide-react"
import AlertBell from "@/components/alerts/AlertBell"
import { ThemeToggle } from "@/components/theme-toggle"
import { Logo } from "@/components/ui/logo"
import { menuBlock } from "@/components/ui/menu-panel"
import { useDismiss } from "@/lib/hooks/useDismiss"
import { cn } from "@/lib/utils"
import GetStartedDropdown from "./GetStartedDropdown"

const LINKS = [
  { label: "Markets", href: "/" },
  { label: "Compare", href: "/compare" },
  { label: "Convert", href: "/convert" },
  { label: "Portfolio", href: "/portfolio" },
  { label: "Watchlist", href: "/favorites" },
  { label: "AI assistant", href: "/trading-assistant" },
  // Too many links for one row on wide screens, where the footer and the assistant lead there.
  { label: "What you can ask", href: "/ask", menuOnly: true },
  { label: "Journal", href: "/journal" },
  // The bell leads there on wide screens.
  { label: "Alerts", href: "/alerts", menuOnly: true },
  { label: "About", href: "/about" },
]

const iconButton =
  "grid size-10 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"

export default function Navbar() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const navRef = useRef<HTMLElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(navRef, open, close)

  const links = (className: string, inMenu = false) =>
    LINKS.filter(({ menuOnly }) => inMenu || !menuOnly).map(({ label, href }) => (
      <Link
        key={href}
        href={href}
        onClick={close}
        aria-current={pathname === href ? "page" : undefined}
        className={cn(
          className
        )}
      >
        {label}
      </Link>
    ))

  return (
    <nav ref={navRef} aria-label="Main" className={cn("fixed inset-x-0 top-0 z-50 border-b border-border", open ? "bg-background" : "bg-background/95 backdrop-blur-sm")}>
      <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center gap-3 px-6 sm:px-10 md:px-16 lg:gap-4 lg:px-24">
        <Link href="/" className="-ml-4 flex shrink-0 items-center rounded-md focus-visible:outline-2 focus-visible:outline-ring">
          <Logo />
          <span className="font-display text-lg font-extrabold tracking-tight max-[374px]:sr-only">Blokk Lens</span>
        </Link>

        <div className="hidden flex-1 gap-0.5 lg:flex">
          {links(
            "flex h-10 items-center rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground"
          )}
        </div>

        <div className="ml-auto flex items-center gap-1">
          <a
            href="https://github.com/wasiiff/blokk-lens"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Star Blokk Lens on GitHub"
            className={cn(iconButton, "hidden sm:grid lg:hidden xl:grid")}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-5" fill="currentColor">
              <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
            </svg>
          </a>
          {/* Opening either of these closes the page menu. */}
          <div onClick={close} className="flex items-center gap-1">
            <AlertBell />
            <ThemeToggle />
            <GetStartedDropdown />
          </div>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className={cn(iconButton, "-mr-2 lg:hidden")}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="grid max-h-[calc(100dvh-4rem)] grid-cols-2 gap-0.5 overflow-y-auto overscroll-contain px-6 pt-1 pb-6 sm:grid-cols-3 sm:px-10 md:px-16 lg:hidden">
          {links(
            cn(
              menuBlock,
              "flex h-20 items-end p-3 font-display text-lg font-extrabold leading-none tracking-tight aria-[current=page]:bg-foreground aria-[current=page]:text-background"
            ),
            true
          )}
        </div>
      )}
    </nav>
  )
}
