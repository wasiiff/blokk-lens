"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { useState, type ReactNode } from "react"
import { Trash2 } from "lucide-react"
import { Notice } from "@/components/coins/FavoritesClient"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPercent, formatPrice } from "@/lib/format"
import { useAlerts } from "@/lib/hooks/useAlerts"
import { useMounted } from "@/lib/hooks/useMounted"
import { loginHref } from "@/lib/utils"
import { deleteAlert, type PriceAlert } from "@/services/queries"
import { useSession } from "next-auth/react"
import AlertForm from "./AlertForm"

const primary = "h-11 bg-foreground text-background hover:bg-foreground/85 px-5"
const date = (value: string) => new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

function AlertRow({ alert, price }: { alert: PriceAlert; price?: number }) {
  const queryClient = useQueryClient()
  const remove = useMutation({ mutationFn: () => deleteAlert(alert._id), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["alerts"] }) })
  const { coinId, name, direction, price: target, triggeredAt, triggeredPrice } = alert

  return (
    <li className="flex items-center gap-4 border-b border-border py-4">
      <div className="min-w-0 flex-1 tabular-nums">
        <p className="font-semibold wrap-anywhere">
          <Link href={`/coins/${encodeURIComponent(coinId)}`} className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring">{name}</Link>{" "}
          {direction === "above" ? "rises to" : "falls to"} {formatPrice(target)}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {triggeredAt
            ? `Reached ${date(triggeredAt)}, at ${formatPrice(triggeredPrice)}`
            : price
              ? `Now ${formatPrice(price)}, ${formatPercent((target / price - 1) * 100)} to go`
              : "No live price right now"}
        </p>
        {remove.isError && <p role="alert" className="mt-1 text-sm">It wasn&apos;t deleted. Try again.</p>}
      </div>
      <Button variant="ghost" size="icon" className="size-10 text-muted-foreground" aria-label={`Delete the ${name} alert at ${formatPrice(target)}`} onClick={() => remove.mutate()} disabled={remove.isPending}>
        <Trash2 />
      </Button>
    </li>
  )
}

function BrowserNotifications() {
  const mounted = useMounted()
  const [asked, setAsked] = useState<NotificationPermission>()
  if (!mounted || !("Notification" in window)) return null
  const permission = asked ?? Notification.permission

  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
      {permission === "granted" ? (
        <p>Browser notifications are on while Blokk Lens is open in a tab.</p>
      ) : permission === "denied" ? (
        <p>Browser notifications are blocked. Allow them for this site in your browser&apos;s settings.</p>
      ) : (
        <>
          <p>Get a browser notification too, while Blokk Lens is open in a tab.</p>
          <Button variant="outline" className="h-10" onClick={async () => setAsked(await Notification.requestPermission())}>Turn on</Button>
        </>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="mt-2">{children}</ul>
    </section>
  )
}

export default function AlertsClient() {
  const { status } = useSession()
  const { data, isLoading, isFetching, refetch } = useAlerts()

  if (status === "unauthenticated") {
    return (
      <Notice title="Sign in to set alerts" text="They are saved to your account and checked around the clock.">
        <Button className={primary} asChild><Link href={loginHref("/alerts")}>Sign in</Link></Button>
      </Notice>
    )
  }
  if (status === "loading" || isLoading) {
    return (
      <div role="status" aria-label="Loading your alerts">
        <Skeleton className="h-56 max-w-3xl rounded-[3px]" />
      </div>
    )
  }
  if (!data) {
    return (
      <Notice title="Your alerts didn't load" text="They are safe and still being checked. Try again in a moment.">
        <Button className={primary} onClick={() => refetch()} disabled={isFetching}>{isFetching ? "Loading…" : "Try again"}</Button>
      </Notice>
    )
  }

  const waiting = data.alerts.filter(({ triggeredAt }) => !triggeredAt)
  const reached = data.alerts.filter(({ triggeredAt }) => triggeredAt)

  return (
    <div className="max-w-3xl">
      <section aria-label="New alert" className="rounded-[3px] border border-border bg-card p-5 sm:p-8">
        <AlertForm />
      </section>
      <BrowserNotifications />

      {waiting.length > 0 && <Section title="Watching">{waiting.map((alert) => <AlertRow key={alert._id} alert={alert} price={data.prices[alert.coinId]} />)}</Section>}
      {reached.length > 0 && <Section title="Reached">{reached.map((alert) => <AlertRow key={alert._id} alert={alert} />)}</Section>}

      <p className="mt-10 text-sm text-muted-foreground text-pretty">
        Prices are checked every minute while Blokk Lens is open, and about every 15 minutes when it isn&apos;t. A spike that comes and goes in between can be
        missed. Each alert goes off once.
      </p>
    </div>
  )
}
