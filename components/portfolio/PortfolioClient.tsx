"use client"

import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { useAccount } from "wagmi"
import { PageHeader } from "@/components/layout/PageShell"
import { Button } from "@/components/ui/button"
import { useMounted } from "@/lib/hooks/useMounted"
import PortfolioAssetsList from "./PortfolioAssetsList"
import PortfolioChart from "./PortfolioChart"
import PortfolioHeader from "./PortfolioHeader"
import PortfolioLoading from "./PortfolioLoading"
import PortfolioStats from "./PortfolioStats"
import PortfolioTracking from "./PortfolioTracking"
import WalletConnectPrompt from "./WalletConnectPrompt"
import type { Portfolio } from "./types"

async function fetchPortfolio(address: string): Promise<Portfolio> {
  const res = await fetch(`/api/portfolio/balances?address=${address}`)
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error ?? "Balances didn't load. Try again in a moment.")
  }
  return res.json()
}

export default function PortfolioClient() {
  const mounted = useMounted()
  const { address, status } = useAccount()
  const { data: portfolio, error, refetch, isFetching } = useQuery({
    queryKey: ["portfolio", address],
    queryFn: () => fetchPortfolio(address!),
    enabled: !!address,
    staleTime: 60_000,
    refetchInterval: 120_000,
  })

  // A returning wallet takes a moment to reconnect. Asking to connect it again would be wrong.
  if (!mounted || (status === "reconnecting" && !address)) return <PortfolioLoading label="Looking for your wallet…" />
  if (!address) return <WalletConnectPrompt />

  if (!portfolio) {
    if (!error) return <PortfolioLoading label="Reading eight networks…" />
    return (
      <div role="alert">
        <PageHeader title="Your portfolio didn't load">{error.message}</PageHeader>
        <Button className="mt-8 h-11 bg-foreground text-background hover:bg-foreground/85 px-5" onClick={() => refetch()} disabled={isFetching}>{isFetching ? "Loading…" : "Try again"}</Button>
      </div>
    )
  }

  const { balances, totalValue, walletAddress, failedChains } = portfolio
  if (balances.length === 0 && failedChains.length === 0) {
    return (
      <>
        <PageHeader title="This wallet looks empty">
          We checked {walletAddress.slice(0, 6)}…{walletAddress.slice(-4)} on eight networks and found no coins or common tokens.
        </PageHeader>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button className="h-11 bg-foreground text-background hover:bg-foreground/85 px-5" onClick={() => refetch()} disabled={isFetching}>{isFetching ? "Checking…" : "Check again"}</Button>
          <Button variant="outline" className="h-11 px-5" asChild><Link href="/">Browse coins</Link></Button>
        </div>
      </>
    )
  }

  return (
    <div className="pb-20">
      <PortfolioHeader portfolio={portfolio} onRefresh={refetch} isRefreshing={isFetching} />
      {error && <p role="alert" className="mt-3 text-sm">The last refresh didn&apos;t work, so these figures may be old. {error.message}</p>}
      {balances.length > 0 && (
        <>
          <div className="mt-10"><PortfolioChart balances={balances} totalValue={totalValue} /></div>
          <div className="mt-14 grid gap-14 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
            <PortfolioAssetsList balances={balances} walletAddress={walletAddress} />
            <PortfolioStats balances={balances} totalValue={totalValue} />
          </div>
          <PortfolioTracking balances={balances} walletAddress={walletAddress} updatedAt={portfolio.timestamp} />
        </>
      )}
    </div>
  )
}
