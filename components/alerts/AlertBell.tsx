"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { formatDistanceToNow } from "date-fns"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { ArrowRight, Bell } from "lucide-react"
import MenuPanel, { menuBlock } from "@/components/ui/menu-panel"
import { useAlerts, type AlertNews } from "@/lib/hooks/useAlerts"
import { useDismiss } from "@/lib/hooks/useDismiss"
import { cn } from "@/lib/utils"
import { markSeen } from "@/services/queries"

const SHOWN = 6

function notify({ id, title, text }: AlertNews) {
  if (!("Notification" in window) || Notification.permission !== "granted") return
  try {
    // The tag keeps several open tabs from saying the same thing.
    new Notification(title, { body: text, tag: id, icon: "/blokklensLight.svg" })
  } catch {
    // Chrome on Android has no notifications without a service worker. The bell still shows it.
  }
}

/** Reached alerts and finished trades. Only for people who are signed in. */
export default function AlertBell() {
  const { session, data, news } = useAlerts()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const known = useRef<Set<string> | null>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  const seen = useMutation({ mutationFn: markSeen, onSuccess: () => queryClient.invalidateQueries({ queryKey: ["alerts"] }) })
  const unread = news.filter((item) => !item.seen)

  // What is there on the first load is only counted on the bell. What arrives later also pops up.
  useEffect(() => {
    if (!data) return
    const before = known.current
    if (before) news.filter(({ id, seen }) => !seen && !before.has(id)).forEach(notify)
    known.current = new Set(news.map(({ id }) => id))
  }, [data, news])

  if (!session) return null

  const toggle = () => {
    if (!open && unread.length > 0) seen.mutate(unread.map(({ id }) => id))
    setOpen(!open)
  }

  return (
    <div className="sm:relative" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={unread.length > 0 ? `Notifications, ${unread.length} new` : "Notifications"}
        className="relative grid size-10 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Bell className="size-5" />
        {unread.length > 0 && (
          <span aria-hidden className="absolute top-0.5 right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-[3px] bg-primary px-1 text-[11px] font-bold leading-none text-primary-foreground tabular-nums">
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        )}
      </button>

      {open && (
        <MenuPanel className="max-sm:inset-x-6 max-sm:origin-top sm:w-84">
          <p className="px-3 pt-2.5 pb-3 font-display text-lg font-extrabold leading-tight tracking-tight">Notifications</p>
          {news.length === 0 ? (
            <p className="px-3 pb-4 text-sm text-muted-foreground text-pretty">Nothing yet. Reached price alerts and finished trades show up here.</p>
          ) : (
            <ul className="grid gap-0.5">
              {news.slice(0, SHOWN).map(({ id, title, text, href, time }) => (
                <li key={id}>
                  <Link href={href} onClick={close} className={cn(menuBlock, "block px-3 py-2.5 text-sm")}>
                    <span className="block font-semibold tabular-nums">{title}</span>
                    <span className="mt-0.5 block font-normal text-muted-foreground">
                      {text}, {formatDistanceToNow(new Date(time), { addSuffix: true })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/alerts" onClick={close} className={cn(menuBlock, "mt-0.5 flex h-11 items-center justify-between px-3 text-sm")}>
            Your price alerts <ArrowRight className="size-4" />
          </Link>
        </MenuPanel>
      )}
    </div>
  )
}
