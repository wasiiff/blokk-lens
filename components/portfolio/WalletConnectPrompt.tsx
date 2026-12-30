"use client"

import { useConnectModal } from "@rainbow-me/rainbowkit"
import { PageHeader } from "@/components/layout/PageShell"
import { Button } from "@/components/ui/button"

const FACTS = [
  ["Only reads balances", "Connecting shares your public address. It can't move funds, and there's nothing to sign."],
  ["Eight networks at once", "Ethereum, Polygon, BNB Chain, Arbitrum, Optimism, Base, Avalanche and Fantom."],
  ["Coins and common tokens", "Each network's own coin everywhere, plus tokens such as USDT, USDC, DAI, WBTC and LINK on the first six."],
]

export default function WalletConnectPrompt() {
  const { openConnectModal } = useConnectModal()

  return (
    <div className="grid gap-x-16 gap-y-14 pb-20 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <PageHeader title="Your wallet, drawn to scale">
          Connect a wallet to see what it holds on every network, what it&apos;s worth, and how it moved today.
        </PageHeader>
        <Button
          onClick={openConnectModal}
          disabled={!openConnectModal}
          className="mt-8 h-12 bg-foreground px-6 text-base font-semibold text-background hover:bg-foreground/85"
        >
          Connect a wallet
        </Button>
      </div>
      <dl className="lg:pt-36">
        {FACTS.map(([title, text]) => (
          <div key={title} className="border-t border-border py-5 last:border-b">
            <dt className="font-semibold">{title}</dt>
            <dd className="mt-1 text-muted-foreground text-pretty">{text}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
