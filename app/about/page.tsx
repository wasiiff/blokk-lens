import Link from "next/link"
import PageShell, { PageHeader, sectionClass } from "@/components/layout/PageShell"
import { Button } from "@/components/ui/button"

export const metadata = {
  title: "About | BLOKK LENS",
  description: "What Blokk Lens does, what it's built with, and who makes it",
}

const TOOLS = [
  { name: "Markets", href: "/", text: "Up to 10,000 coins with price, 24-hour change and a 7-day line, plus a map of the largest drawn to scale." },
  { name: "Coin pages", href: "/coins/bitcoin", text: "Price charts, supply, past performance and a backtest for a single coin." },
  { name: "Convert", href: "/convert", text: "What one coin is worth in any other at the current market rate." },
  { name: "Portfolio", href: "/portfolio", text: "What a connected wallet holds across eight networks. It only reads balances." },
  { name: "Watchlist", href: "/favorites", text: "The coins you star, saved to your account." },
  { name: "AI assistant", href: "/trading-assistant", text: "Ask about a coin and get an answer with live prices, technical signals and linked news sources." },
]

const BUILT_WITH = [
  { name: "CoinGecko", href: "https://www.coingecko.com/", text: "prices and market data, with Binance as the backup" },
  { name: "Google Gemini", href: "https://ai.google.dev/", text: "the assistant, with OpenRouter as the backup" },
  { name: "Next.js", href: "https://nextjs.org/", text: "the site itself" },
  { name: "shadcn/ui", href: "https://ui.shadcn.com/", text: "the base for buttons, dialogs and inputs" },
]

const linkClass = "font-semibold underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-ring"

export default function AboutPage() {
  return (
    <PageShell className={sectionClass}>
      <PageHeader title="A clearer look at crypto">
        Blokk Lens puts the market, your wallet and an assistant that cites its sources in one place. It&apos;s free and open source.
      </PageHeader>

      <section className="mt-16">
        <h2 className="text-2xl font-bold tracking-tight">What you can do here</h2>
        <ul className="mt-6 grid pr-px pb-px sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map(({ name, href, text }) => (
            <li key={name} className="relative -mr-px -mb-px border border-border bg-card p-6 transition-colors hover:bg-muted/60">
              <Link href={href} className="font-display text-xl font-bold tracking-tight after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring">
                {name}
              </Link>
              <p className="mt-2 text-muted-foreground text-pretty">{text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-muted-foreground">Coming next: launching a coin of your own.</p>
      </section>

      <div className="grid gap-14 py-20 lg:grid-cols-2 lg:gap-16">
        <section>
          <h2 className="text-2xl font-bold tracking-tight">Built with</h2>
          <ul className="mt-4">
            {BUILT_WITH.map(({ name, href, text }) => (
              <li key={name} className="border-b border-border py-4 text-muted-foreground">
                <a href={href} target="_blank" rel="noopener noreferrer" className={`${linkClass} text-foreground`}>{name}</a>, {text}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-2xl font-bold tracking-tight">Who makes it</h2>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-pretty">
            Blokk Lens is made by Wasif, a developer. The code is public, so you can read it, report a problem or send a fix.
          </p>
          <Button className="mt-6 h-11 bg-foreground px-5 text-background hover:bg-foreground/85" asChild>
            <a href="https://github.com/wasiiff/blokk-lens" target="_blank" rel="noopener noreferrer">See the code on GitHub</a>
          </Button>
          <p className="mt-8 text-sm text-muted-foreground">Nothing on this site is financial advice.</p>
        </section>
      </div>
    </PageShell>
  )
}
