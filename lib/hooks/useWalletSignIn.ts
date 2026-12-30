"use client"

import { useEffect, useRef, useState } from "react"
import { getCsrfToken, signIn } from "next-auth/react"
import { useConnectModal } from "@rainbow-me/rainbowkit"
import { useAccount, useSignMessage } from "wagmi"
import { getAddress } from "viem"
import { createSiweMessage } from "viem/siwe"

/**
 * Signs in with a wallet that proves it owns its address by signing a message.
 * Only `start` begins it, so a wallet that is merely connected never gets a surprise request.
 */
export function useWalletSignIn({ onSignedIn, onError }: { onSignedIn: () => void; onError: (message: string) => void }) {
  const { address, chainId } = useAccount()
  const { openConnectModal } = useConnectModal()
  const { signMessageAsync } = useSignMessage()
  const [signing, setSigning] = useState(false)
  const waitingForWallet = useRef(false)

  const sign = async (walletAddress: string) => {
    setSigning(true)
    try {
      const nonce = await getCsrfToken()
      if (!nonce) throw new Error("No sign-in token")
      const message = createSiweMessage({
        domain: window.location.host,
        address: getAddress(walletAddress),
        statement: "Sign in to Blokk Lens. This is free and moves no funds.",
        uri: window.location.origin,
        version: "1",
        chainId: chainId ?? 1,
        nonce,
        issuedAt: new Date(),
      })
      const signature = await signMessageAsync({ message })
      const result = await signIn("wallet", { redirect: false, message, signature })
      if (result?.ok) onSignedIn()
      else onError(result?.error ?? "The wallet sign-in didn't complete. Try again.")
    } catch (error) {
      const declined = error instanceof Error && /reject|denied/i.test(error.message)
      onError(declined ? "You declined the message in your wallet. Sign it to continue." : "Your wallet didn't sign the message. Unlock it and try again.")
    } finally {
      setSigning(false)
    }
  }

  const start = () => {
    if (address) return void sign(address)
    waitingForWallet.current = true
    openConnectModal?.()
  }

  useEffect(() => {
    if (!address || !waitingForWallet.current) return
    waitingForWallet.current = false
    sign(address)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, when the wallet it asked for connects
  }, [address])

  return { address, signing, start }
}
