"use client"

import { useId, useState, type ComponentProps } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface FieldProps extends ComponentProps<"input"> {
  label: string
  hint?: string
  error?: string
}

/** A labelled input with its hint or error. Password fields get a show button. */
export function Field({ label, hint, error, type, ...props }: FieldProps) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const isPassword = type === "password"
  const note = error ?? hint

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative mt-2">
        <Input
          id={id}
          type={isPassword && visible ? "text" : type}
          aria-invalid={!!error}
          aria-describedby={note ? `${id}-note` : undefined}
          className={isPassword ? "h-12 bg-card pr-12 text-base md:text-base" : "h-12 bg-card text-base md:text-base"}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-pressed={visible}
            aria-label="Show password"
            className="absolute top-1 right-1 grid size-10 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        )}
      </div>
      {note && <p id={`${id}-note`} className={`mt-2 text-sm ${error ? "text-destructive" : "text-muted-foreground"}`}>{note}</p>}
    </div>
  )
}

export function Divider() {
  return (
    <div className="my-6 flex items-center gap-4 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
      or
    </div>
  )
}

export const authTitle = "font-display text-4xl font-extrabold leading-none tracking-[-0.03em]"
export const authSubmit = "h-12 w-full bg-foreground text-base font-semibold text-background hover:bg-foreground/85"
export const authLink = "font-medium text-foreground underline underline-offset-4"
