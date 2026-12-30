import Link from "next/link"
import CodeMap from "@/components/layout/CodeMap"
import PageShell, { headingClass, PageHeader, sectionClass } from "@/components/layout/PageShell"
import { Button } from "@/components/ui/button"

export const metadata = {
  title: "About | BLOKK LENS",
  description: "What Blokk Lens does, what it's built with, and who makes it",
}

const TOOLS = [
  { name: "Markets", href: "/", text: "Up to 10,000 coins with price, 24-hour change and a 7-day line, plus a map of the largest drawn to scale." },
  { name: "Coin pages", href: "/coins/bitcoin", text: "Price charts, supply, past performance and a backtest for a single coin." },
  { name: "Compare", href: "/compare", text: "Up to four coins on one chart, with their figures side by side." },
  { name: "Convert", href: "/convert", text: "What one coin is worth in any other at the current market rate." },
  { name: "Portfolio", href: "/portfolio", text: "What a connected wallet holds across eight networks. It only reads balances, and can keep a daily history and your profit since buying." },
  { name: "Watchlist", href: "/favorites", text: "The coins you star, saved to your account." },
  { name: "AI assistant", href: "/trading-assistant", text: "Ask about any coin, your watchlist or your wallet. It reads live prices, futures, on-chain data and linked news, and can plan trades, size positions and set alerts." },
  { name: "Journal", href: "/journal", text: "Trade setups saved from the assistant, followed until they reach their target or stop." },
  { name: "Alerts", href: "/alerts", text: "Name a price for any coin and get told when it gets there, even if it takes weeks." },
]

const BUILT_WITH = [
  { name: "CoinGecko", href: "https://www.coingecko.com/", text: "prices and market data, with Binance as the backup" },
  { name: "Google Gemini", href: "https://ai.google.dev/", text: "the assistant, with OpenRouter as the backup" },
  { name: "Next.js", href: "https://nextjs.org/", text: "the site itself" },
  { name: "shadcn/ui", href: "https://ui.shadcn.com/", text: "the base for buttons, dialogs and inputs" },
]

const OTHER_WORK = [
  { name: "Auto-Grader", href: "https://auto-grader-gui.vercel.app", text: "marks PDF assignments with Gemini" },
  { name: "Mini Research Team", href: "https://research-assistant-gui.vercel.app", text: "AI research that shows each step of its reasoning" },
  { name: "Kameha DEX", href: "https://kamehadex.vercel.app/dex", text: "a decentralised exchange with swaps, liquidity and NFTs" },
  { name: "43 Days of AI Engineering", href: "https://github.com/wasiiff/43-days-of-ai-engineering", text: "a course where every example has been run and measured" },
]

const linkClass = "font-semibold underline decoration-border decoration-2 underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-ring"

function LinkList({ items }: { items: typeof OTHER_WORK }) {
  return (
    <ul className="mt-2">
      {items.map(({ name, href, text }) => (
        <li key={name} className="border-b border-border py-4 text-muted-foreground">
          <a href={href} target="_blank" rel="noopener noreferrer" className={`${linkClass} text-foreground`}>{name}</a>, {text}
        </li>
      ))}
    </ul>
  )
}

export default function AboutPage() {
  return (
    <PageShell className={sectionClass}>
      <PageHeader title="This site, drawn to scale">
        Every block is a part of Blokk Lens, sized by its lines of code. Open one to read it. The photo is me, the person who makes it.
      </PageHeader>
      <div className="mt-10">
        <CodeMap />
      </div>

      <section className="grid gap-x-16 gap-y-10 pt-20 lg:grid-cols-2">
        <div>
          <h2 className={headingClass}>Hi, I&apos;m Wasif</h2>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-pretty">
            I&apos;m a full-stack engineer working on AI agents and Web3. I started Blokk Lens in January 2026. It&apos;s free and the code is
            public, so you can read it, report a problem or send a fix.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button className="h-11 bg-foreground px-5 text-background hover:bg-foreground/85" asChild>
              <a href="https://github.com/wasiiff" target="_blank" rel="noopener noreferrer">Follow me on GitHub</a>
            </Button>
            <a href="https://wasifbinnasir.vercel.app" target="_blank" rel="noopener noreferrer" className={linkClass}>My website</a>
            <a href="https://x.com/wasif_bin_nasir" target="_blank" rel="noopener noreferrer" className={linkClass}>X</a>
          </div>
        </div>
        <div>
          <h3 className="text-lg font-semibold">Other things I&apos;ve made</h3>
          <LinkList items={OTHER_WORK} />
        </div>
      </section>

      <section className="pt-20">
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

      <section className="py-20">
        <h2 className="text-2xl font-bold tracking-tight">Built with</h2>
        <LinkList items={BUILT_WITH} />
        <p className="mt-8 text-sm text-muted-foreground">Nothing on this site is financial advice.</p>
      </section>
    </PageShell>
  )
}
