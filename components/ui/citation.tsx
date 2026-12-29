"use client"

import * as HoverCard from "@radix-ui/react-hover-card"

import type { WebSource } from "@/lib/assistant-stream"
import { Favicon, hostOf } from "@/components/ui/web-search"

function SourcePreview({ source }: { source: WebSource }) {
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-lg p-2.5 no-underline outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Favicon source={source} size={16} />
        <span className="truncate">{hostOf(source.url)}</span>
        {source.publishedDate && (
          <span className="ml-auto shrink-0">
            {new Date(source.publishedDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </span>
        )}
      </span>
      <span className="mt-1.5 line-clamp-2 text-sm font-medium leading-snug text-foreground">{source.title}</span>
      <span className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{source.snippet}</span>
    </a>
  )
}

/** The chip an answer's [1] or [1][3] turns into: favicon + site, with a preview on hover or focus. */
export function Citation({ sources }: { sources: WebSource[] }) {
  const [first, ...rest] = sources

  return (
    <HoverCard.Root openDelay={120} closeDelay={80}>
      <HoverCard.Trigger
        href={first.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Source: ${first.title}${rest.length ? ` and ${rest.length} more` : ""}`}
        className="mx-0.5 inline-flex max-w-48 translate-y-px items-center gap-1 rounded-md border border-border/60 bg-muted/60 py-0.5 pl-1 pr-1.5 align-baseline text-[0.75em] font-medium leading-none text-muted-foreground no-underline outline-none transition-colors hover:border-border hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Favicon source={first} size={12} />
        <span className="truncate">{hostOf(first.url)}</span>
        {rest.length > 0 && <span className="shrink-0">+{rest.length}</span>}
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="z-[60] max-h-80 w-72 origin-(--radix-hover-card-content-transform-origin) overflow-y-auto rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-98"
        >
          {sources.map((source) => (
            <SourcePreview key={source.url} source={source} />
          ))}
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  )
}
