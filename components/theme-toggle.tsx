"use client"

import { useCallback, useRef, useState } from "react"
import { Check, Monitor, Moon, Sun } from "lucide-react"
import { useTheme } from "@/components/theme-provider"
import MenuPanel, { menuBlock, menuBlockSolid } from "@/components/ui/menu-panel"
import { useDismiss } from "@/lib/hooks/useDismiss"
import { useMounted } from "@/lib/hooks/useMounted"
import { cn } from "@/lib/utils"

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const mounted = useMounted()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  const current = (mounted && THEMES.find(({ value }) => value === theme)) || THEMES[2]

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Change theme"
        className="grid size-10 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <current.icon className="size-5" />
      </button>

      {open && (
        <MenuPanel className="grid w-40 gap-0.5">
          {THEMES.map(({ value, label, icon: ItemIcon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={theme === value}
              onClick={() => {
                setTheme(value)
                setOpen(false)
              }}
              className={cn(menuBlock, "flex h-10 items-center gap-3 px-3 text-sm", theme === value && menuBlockSolid)}
            >
              <ItemIcon className="size-4" />
              {label}
              {theme === value && <Check className="ml-auto size-4" />}
            </button>
          ))}
        </MenuPanel>
      )}
    </div>
  )
}
