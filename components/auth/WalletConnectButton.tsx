"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { useAccountModal } from "@rainbow-me/rainbowkit"
import { Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useMounted } from "@/lib/hooks/useMounted"
import { useWalletSignIn } from "@/lib/hooks/useWalletSignIn"

/** `callbackUrl` must already be a safe path on this site. */
export default function WalletConnectButton({ callbackUrl = "/" }: { callbackUrl?: string }) {
  const router = useRouter()
  const mounted = useMounted()
  const { openAccountModal } = useAccountModal()
  const [error, setError] = useState<string | null>(null)
  const { address, signing, start } = useWalletSignIn({
    onSignedIn: () => {
      router.push(callbackUrl)
      router.refresh()
    },
    onError: setError,
  })
  const connected = mounted && address

  return (
    <div>
      <Button
        variant="outline"
        className="h-12 w-full text-base"
        disabled={!mounted || signing}
        onClick={() => {
          setError(null)
          start()
        }}
      >
        <Wallet className="size-5" />
        {signing ? "Check your wallet…" : connected ? `Sign in as ${address.slice(0, 6)}…${address.slice(-4)}` : "Continue with a wallet"}
      </Button>
      {connected && openAccountModal && !signing && (
        <button type="button" onClick={openAccountModal} className="mt-2 min-h-9 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
          Use a different wallet
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  )
}
