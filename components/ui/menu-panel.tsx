import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

/** A block inside a menu, in the style of the market map. */
export const menuBlock =
  "relative rounded-[3px] bg-foreground/6 font-medium transition-colors hover:bg-foreground/12 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
export const menuBlockSolid = "bg-foreground text-background hover:bg-foreground/85"

/** The surface that drops from a navbar button. Its parent decides what it lines up with. */
export default function MenuPanel({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "absolute right-0 top-full z-50 mt-2 origin-top-right rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-lg motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-97 motion-safe:duration-150",
        className
      )}
      {...props}
    />
  )
}
