"use client"

import { Search, X } from "lucide-react"
import { useRef } from "react"
import { cn } from "@/lib/utils"

interface EnhancedSearchInputProps {
  value: string
  onChange: (value: string) => void
  /** Names the field for screen readers and fills it while empty. */
  label: string
  className?: string
}

export default function EnhancedSearchInput({ value, onChange, label, className }: EnhancedSearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className={cn("relative", className)}>
      <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        placeholder={label}
        autoComplete="off"
        spellCheck={false}
        className="h-12 w-full rounded-md border border-input bg-card pl-11 pr-12 text-base outline-none transition-colors placeholder:text-muted-foreground hover:border-muted-foreground/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange("")
            inputRef.current?.focus()
          }}
          aria-label="Clear search"
          className="absolute right-1 top-1 grid size-10 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  )
}
