import Link from "next/link"
import { Logo } from "@/components/ui/logo"

const GROUPS = [
  {
    title: "Explore",
    links: [
      { label: "Markets", href: "/" },
      { label: "Compare", href: "/compare" },
      { label: "Convert", href: "/convert" },
      { label: "Portfolio", href: "/portfolio" },
      { label: "Watchlist", href: "/favorites" },
      { label: "AI assistant", href: "/trading-assistant" },
      { label: "What you can ask", href: "/#tools" },
      { label: "Journal", href: "/journal" },
    ],
  },
  {
    title: "Project",
    links: [
      { label: "About", href: "/about" },
      { label: "Source code", href: "https://github.com/wasiiff/blokk-lens" },
      { label: "CoinGecko API", href: "https://docs.coingecko.com/" },
      { label: "shadcn/ui", href: "https://ui.shadcn.com/" },
    ],
  },
  {
    title: "Contact",
    links: [
      { label: "Email", href: "mailto:wasifbinnasir@gmail.com" },
      { label: "X", href: "https://x.com/wasif_bin_nasir" },
    ],
  },
]

const linkClass =
  "inline-flex min-h-9 items-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

export default function Footer() {
  return (
    <footer className="w-full border-t border-border px-2 pt-14 pb-10 sm:px-4 md:px-8 lg:px-12">
      <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="-ml-4 w-fit">
            <Logo />
          </div>
          <p className="mt-5 max-w-md font-display text-2xl font-bold leading-tight tracking-tight text-balance sm:text-3xl">
            See the whole crypto market, then look closer at any coin.
          </p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {GROUPS.map(({ title, links }) => (
            <div key={title}>
              <h2 className="mb-2 font-semibold">{title}</h2>
              <ul>
                {links.map(({ label, href }) => (
                  <li key={label}>
                    {href.startsWith("/") ? (
                      <Link href={href} className={linkClass}>{label}</Link>
                    ) : (
                      <a
                        href={href}
                        className={linkClass}
                        {...(href.startsWith("https") && { target: "_blank", rel: "noopener noreferrer" })}
                      >
                        {label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="mt-14 flex flex-wrap justify-between gap-x-8 gap-y-2 text-sm text-muted-foreground">
        <p>© {new Date().getFullYear()} Blokk Lens, made by Wasif</p>
        <p>
          Market data from{" "}
          <a href="https://www.coingecko.com/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">
            CoinGecko
          </a>
        </p>
      </div>
    </footer>
  )
}
