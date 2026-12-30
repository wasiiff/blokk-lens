import { Star } from "lucide-react"
import { cn } from "@/lib/utils"

interface FavoriteButtonProps {
  name: string
  isFavorite?: boolean
  onClick: () => void
  className?: string
}

export default function FavoriteButton({ name, isFavorite, onClick, className }: FavoriteButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!isFavorite}
      aria-label={`${name} on your watchlist`}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
        className
      )}
    >
      <Star className={cn("size-4", isFavorite && "fill-yellow-500 text-yellow-500")} />
    </button>
  )
}
