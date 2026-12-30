"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { headingClass } from "./PageShell"

/** What the assistant can do, as questions people would type. `yours` marks the ones that use the reader's own account. */
const TOOLS = [
  { name: "Price and trend", ask: "Is Bitcoin bullish or bearish right now?", get: "The live price, the trend and the signals behind it." },
  { name: "Coin scanner", ask: "Which large coins have an RSI under 30 and over $50M in volume?", get: "Matches from the 250 largest coins." },
  { name: "News", ask: "Why is Ethereum moving today?", get: "Recent reports, with every source linked." },
  { name: "Trade setups", ask: "Plan a Solana trade with an entry, a stop and a target", get: "A plan on a card that you can save to your journal." },
  { name: "Market mood", ask: "Is the market fearful or greedy, and is money coming in?", get: "Fear & Greed, Bitcoin's share and stablecoin flows." },
  { name: "Whale transfers", ask: "Any whale transfers of PEPE in the last half hour?", get: "Transfers over $100,000, for tokens on Ethereum." },
  { name: "Price alerts", ask: "Tell me when Bitcoin drops 10%", get: "An alert you switch on with one press.", yours: true },
  { name: "Compare", ask: "Compare Bitcoin, Ethereum and Solana", get: "Up to four coins in one table." },
  { name: "Charts", ask: "Show me Solana's price over the last 90 days", get: "A live chart inside the answer." },
  { name: "Position size", ask: "My account is $5,000. How much SOL can I buy at $60 with a stop at $55?", get: "The size that keeps a loss to the share you choose." },
  { name: "Backtests", ask: "Would the app's signals have made money on Ethereum this past year?", get: "Every past trade added up, next to just holding." },
  { name: "Futures", ask: "Are Bitcoin traders mostly long or short?", get: "Funding, open interest and the share of accounts that are long." },
  { name: "Your wallet", ask: "What does my wallet hold, and am I in profit?", get: "Balances on eight networks, once you connect a wallet.", yours: true },
  { name: "Holders and pools", ask: "How much of PEPE do the ten biggest holders own?", get: "Who holds it, and where it trades." },
  { name: "Recurring buys", ask: "What if I had bought $100 of Bitcoin every week for a year?", get: "Past prices replayed, next to buying all at once." },
  { name: "Convert", ask: "How much is 2 ETH in SOL and in euros?", get: "Any coin into any other, or into everyday money." },
  { name: "Your journal", ask: "What's my win rate, and which trade was my best?", get: "Results of the setups you saved.", yours: true },
  { name: "Candle patterns", ask: "Any candlestick patterns on Solana this week?", get: "Hammers, dojis and engulfing candles, named and dated." },
  { name: "Fibonacci levels", ask: "Where are Bitcoin's Fibonacci levels this month?", get: "Levels from the last 30 days, with moving averages and the usual daily range." },
  { name: "Network fees", ask: "What does it cost to send ETH right now?", get: "The fee on each network, in dollars." },
  { name: "Watchlist", ask: "How are the coins on my watchlist doing?", get: "Live prices for every coin you starred.", yours: true },
  { name: "Coin facts", ask: "What is Cardano's maximum supply, and when was its high?", get: "Supply, records and what the coin is for." },
  { name: "Read a link", ask: "Summarise https://ethereum.org/en/what-is-ethereum/", get: "The short version of any public article you paste." },
  { name: "Portfolio growth", ask: "How much did my portfolio grow this month?", get: "Your daily totals, once you have two days on record.", yours: true },
  { name: "Remembers you", ask: "Remember that I think in euros and risk 1% per trade", get: "Every later answer fits you, until you say forget.", yours: true },
]

const YOURS = "bg-[#1b3a93] text-white"
const ANYONE = "bg-foreground/8 text-foreground"

/** Everything the assistant can do, as a wall of blocks. Press one to see the question it answers. */
export default function ToolWall() {
  const [active, setActive] = useState(TOOLS[0])

  return (
    <>
      <h2 className={headingClass}>{TOOLS.length} things you can ask</h2>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground text-pretty sm:text-lg">
        Every block is something the assistant can do with live data. Press one to see how to ask for it.
      </p>

      <div className="mt-10 grid gap-0.5 lg:grid-cols-[1fr_1.4fr]">
        {/* Stays in view on phones, where the wall is taller than the screen. */}
        <div
          aria-live="polite"
          className="sticky top-16 z-10 flex min-h-68 flex-col justify-between gap-5 self-start rounded-[3px] bg-foreground p-5 text-background sm:p-8 lg:static lg:min-h-125 lg:self-stretch"
        >
          <div key={active.name} className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-200">
            <p className="font-display text-2xl font-extrabold leading-[1.05] tracking-[-0.03em] text-balance wrap-anywhere sm:text-4xl xl:text-5xl">{active.ask}</p>
            <p className="mt-3 text-sm opacity-75 text-pretty sm:mt-5 sm:text-lg">{active.get}</p>
          </div>
          <Link
            href={`/trading-assistant?q=${encodeURIComponent(active.ask)}`}
            className="inline-flex h-11 items-center gap-2 self-start rounded-md bg-background px-5 text-sm font-semibold text-foreground transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-background"
          >
            Ask this <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>

        {/* Blocks grow to fill their row, so the rows lock together like bricks. */}
        <ul className="flex flex-wrap gap-0.5">
          {TOOLS.map((tool) => (
            <li key={tool.name} className="flex grow">
              <button
                type="button"
                aria-pressed={tool === active}
                onClick={() => setActive(tool)}
                className={cn(
                  "min-h-12 w-full rounded-[3px] px-3.5 text-left font-display font-extrabold leading-none tracking-tight whitespace-nowrap transition-[filter,background-color] duration-150 hover:brightness-90 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-5 sm:text-lg xl:text-xl dark:hover:brightness-125",
                  tool === active ? "bg-foreground text-background" : tool.yours ? YOURS : ANYONE
                )}
              >
                {tool.name}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 flex flex-wrap justify-between gap-x-8 gap-y-2 text-sm text-muted-foreground">
        <p className="flex flex-wrap gap-x-5 gap-y-1">
          <span className="flex items-center gap-2"><span aria-hidden className={cn("size-3 rounded-[2px]", ANYONE)} /> About the market</span>
          <span className="flex items-center gap-2"><span aria-hidden className={cn("size-3 rounded-[2px]", YOURS)} /> About you</span>
        </p>
        <p>Free with an account. Not financial advice.</p>
      </div>
    </>
  )
}
