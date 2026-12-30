import { cn } from "@/lib/utils"

/** Loading mark: the blocks of the market map filling in one after another. */
export default function BlockLoader({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn("flex min-h-[60vh] flex-col items-center justify-center gap-5", className)}>
      <div aria-hidden="true" className="grid h-16 w-24 grid-cols-[3fr_2fr_1fr] grid-rows-[3fr_2fr] gap-0.5">
        <span className="block-pulse row-span-2 rounded-[3px] bg-foreground" />
        <span className="block-pulse col-span-2 rounded-[3px] bg-foreground [animation-delay:150ms]" />
        <span className="block-pulse rounded-[3px] bg-foreground [animation-delay:300ms]" />
        <span className="block-pulse rounded-[3px] bg-foreground [animation-delay:450ms]" />
      </div>
      <p className="text-sm text-muted-foreground">{label}…</p>
    </div>
  )
}
