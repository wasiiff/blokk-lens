"use client"

import { useQuery } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import { formatPrice } from "@/lib/format"
import { fetchAlerts } from "@/services/queries"

export interface AlertNews {
  id: string
  title: string
  text: string
  href: string
  time: string
  seen: boolean
}

/** The reader's alerts, plus everything worth telling them, newest first. Checks every minute while something is waiting. */
export function useAlerts() {
  const { data: session } = useSession()
  const query = useQuery({
    queryKey: ["alerts"],
    queryFn: fetchAlerts,
    enabled: !!session,
    refetchInterval: ({ state }) => (state.data?.watching ? 60_000 : false),
    // A notification is most useful while another tab is in front.
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
  })

  const news: AlertNews[] = [
    ...(query.data?.alerts ?? []).flatMap(({ _id, coinId, symbol, name, direction, price, triggeredAt, triggeredPrice, seenAt }) =>
      triggeredAt
        ? [{
            id: _id,
            title: `${symbol.toUpperCase()} ${direction === "above" ? "rose to" : "fell to"} ${formatPrice(triggeredPrice)}`,
            text: `Your alert for ${name} was at ${formatPrice(price)}`,
            href: `/coins/${encodeURIComponent(coinId)}`,
            time: triggeredAt,
            seen: !!seenAt,
          }]
        : []
    ),
    ...(query.data?.trades ?? []).map(({ _id, symbol, direction, status, exitPrice, closedAt, createdAt, seenAt }) => ({
      id: _id,
      title: `Your ${symbol.toUpperCase()} ${direction} ${status === "target" ? "reached its target" : "hit its stop"}`,
      text: `Out at ${formatPrice(exitPrice)}`,
      href: "/journal",
      time: closedAt ?? createdAt,
      seen: !!seenAt,
    })),
  ].sort((a, b) => b.time.localeCompare(a.time))

  return { ...query, session, news }
}
