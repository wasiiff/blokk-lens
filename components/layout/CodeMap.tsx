import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import Image from "next/image"
import { ArrowUpRight } from "lucide-react"
import { treemap } from "@/lib/treemap"
import { cn } from "@/lib/utils"

const PARTS = [
  { name: "Buttons and basics", path: "components/ui" },
  { name: "Markets and coins", path: "components/coins" },
  { name: "AI assistant", path: "components/trading-assistant" },
  { name: "Portfolio", path: "components/portfolio" },
  { name: "Menus and maps", path: "components/layout" },
  { name: "Backtests", path: "components/backtest" },
  { name: "Sign-in", path: "components/auth" },
  { name: "Server routes", path: "app/api", server: true },
  { name: "Price sources", path: "services", server: true },
  { name: "Shared logic", path: "lib", server: true },
  { name: "Data", path: "models", server: true },
]

const SEEN = "bg-foreground text-background"
const UNSEEN = "bg-[#1b3a93] text-white"

function countLines(path: string) {
  // Only read while building, so the files needn't ship with the server.
  const folder = join(/* turbopackIgnore: true */ process.cwd(), path)
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .reduce((sum, file) => sum + readFileSync(join(folder, file), "utf8").split("\n").length - 1, 0)
}

/** This site's own code drawn to scale, beside the person who makes it. Counted when the site is built. */
export default function CodeMap() {
  const parts = PARTS.map((part) => ({ ...part, lines: countLines(part.path) })).sort((a, b) => b.lines - a.lines)
  const total = parts.reduce((sum, { lines }) => sum + lines, 0)

  // Laid out for a tall phone and a wide screen. Only one is ever displayed.
  const map = (width: number, height: number, className: string) => (
    <ul className={cn("relative", className)}>
      {treemap(parts, ({ lines }) => lines, width, height).map(({ item, ...tile }) => (
        <li
          key={item.path}
          className="absolute p-px"
          style={{
            left: `${(tile.x / width) * 100}%`,
            top: `${(tile.y / height) * 100}%`,
            width: `${(tile.width / width) * 100}%`,
            height: `${(tile.height / height) * 100}%`,
          }}
        >
          <a
            href={`https://github.com/wasiiff/blokk-lens/tree/main/${item.path}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${item.name}, ${item.lines.toLocaleString("en-US")} lines. Read it on GitHub`}
            className={cn(
              "@container flex size-full flex-col justify-between overflow-hidden rounded-[3px] transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              item.server ? UNSEEN : SEEN
            )}
          >
            <span className="p-1.5 font-display text-[11px] font-extrabold leading-[1.05] tracking-tight @min-[6.5rem]:p-3 @min-[6.5rem]:text-base @min-[11rem]:p-4 @min-[11rem]:text-2xl">
              {item.name}
            </span>
            <span className="hidden px-3 pb-2.5 text-sm tabular-nums @min-[6.5rem]:block @min-[11rem]:px-4 @min-[11rem]:pb-3">
              {item.lines.toLocaleString("en-US")}
              <span className="hidden @min-[11rem]:inline"> lines</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  )

  return (
    <figure>
      <div className="grid lg:h-125 lg:grid-cols-[23rem_1fr]">
        <a
          href="https://github.com/wasiiff"
          target="_blank"
          rel="noopener noreferrer"
          className="group flex flex-col gap-0.5 p-px focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="relative block aspect-square min-h-0 overflow-hidden rounded-[3px] lg:aspect-auto lg:flex-1">
            <Image src="/wasif.jpg" alt="Wasif Bin Nasir" fill priority sizes="(min-width: 1024px) 23rem, 100vw" className="object-cover object-top" />
          </span>
          <span className="flex items-center justify-between gap-4 rounded-[3px] bg-muted px-4 py-3 transition-colors group-hover:bg-border">
            <span>
              <span className="block font-display text-lg font-extrabold leading-tight tracking-tight">Wasif Bin Nasir</span>
              <span className="block text-sm text-muted-foreground">wasiiff on GitHub</span>
            </span>
            <ArrowUpRight aria-hidden="true" className="size-5 shrink-0" />
          </span>
        </a>
        {map(33, 44, "h-110 lg:hidden")}
        {map(84, 50, "hidden lg:block")}
      </div>

      <figcaption className="mt-3 flex flex-wrap justify-between gap-x-8 gap-y-2 text-sm text-muted-foreground">
        <span className="flex flex-wrap gap-x-5 gap-y-1">
          <span className="flex items-center gap-2"><span className={cn("size-3 rounded-[2px]", SEEN)} /> What you see</span>
          <span className="flex items-center gap-2"><span className={cn("size-3 rounded-[2px]", UNSEEN)} /> What works behind it</span>
        </span>
        <span className="tabular-nums">{total.toLocaleString("en-US")} lines of code. The photo isn&apos;t to scale.</span>
      </figcaption>
    </figure>
  )
}
