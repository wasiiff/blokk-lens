"use client"

import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { useWalletSignIn } from '@/lib/hooks/useWalletSignIn'

/** `callbackUrl` must already be a safe path on this site. */
export default function WalletConnectButton({ callbackUrl = '/' }: { callbackUrl?: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const { signing: isAuthenticating, start } = useWalletSignIn({
    onSignedIn: () => {
      router.push(callbackUrl)
      router.refresh()
    },
    onError: setError,
  })
  const signInWithWallet = () => {
    setError(null)
    start()
  }

  return (
    <ConnectButton.Custom>
      {({
        account,
        chain,
        openAccountModal,
        openChainModal,
        authenticationStatus,
        mounted,
      }) => {
        const ready = mounted && authenticationStatus !== 'loading'
        const connected =
          ready &&
          account &&
          chain &&
          (!authenticationStatus || authenticationStatus === 'authenticated')

        return (
          <div
            {...(!ready && {
              'aria-hidden': true,
              style: {
                opacity: 0,
                pointerEvents: 'none',
                userSelect: 'none',
              },
            })}
          >
            {(() => {
              if (isAuthenticating) {
                return (
                  <button
                    type="button"
                    disabled
                    className="w-full h-12 bg-primary/20 border border-primary/30 rounded-xl transition-all flex items-center justify-center gap-3"
                  >
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <span className="text-primary font-medium">Check your wallet...</span>
                  </button>
                )
              }

              if (!connected) {
                return (
                  <button
                    onClick={signInWithWallet}
                    type="button"
                    className="w-full h-12 bg-white/5 dark:bg-background border border-white/20 dark:border-border hover:bg-white/10 dark:hover:bg-muted hover:border-white/30 dark:hover:border-border/80 rounded-xl transition-all flex items-center justify-center gap-3"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 40 40" fill="none">
                      <path
                        d="M8.68 15.32L20 7.46l11.32 7.86v15.36L20 38.54l-11.32-7.86V15.32z"
                        fill="url(#wallet-gradient)"
                      />
                      <defs>
                        <linearGradient id="wallet-gradient" x1="8.68" y1="7.46" x2="31.32" y2="38.54">
                          <stop stopColor="#667EEA" />
                          <stop offset="1" stopColor="#764BA2" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <span className="card-text font-medium">Connect Wallet</span>
                  </button>
                )
              }

              if (chain.unsupported) {
                return (
                  <button
                    onClick={openChainModal}
                    type="button"
                    className="w-full h-12 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 rounded-xl transition-all"
                  >
                    <span className="text-red-600 dark:text-red-400 font-medium">Wrong network</span>
                  </button>
                )
              }

              return (
                <div className="flex gap-2">
                  <button
                    onClick={signInWithWallet}
                    type="button"
                    className="flex-1 px-4 h-12 bg-white/5 dark:bg-background border border-white/20 dark:border-border hover:bg-white/10 dark:hover:bg-muted rounded-xl transition-all"
                  >
                    <span className="card-text text-sm font-medium">Sign in with wallet</span>
                  </button>

                  <button
                    onClick={openAccountModal}
                    type="button"
                    className="flex items-center gap-2 px-4 h-12 bg-white/5 dark:bg-background border border-white/20 dark:border-border hover:bg-white/10 dark:hover:bg-muted rounded-xl transition-all"
                  >
                    <span className="card-text text-sm font-medium">
                      {account.displayName}
                    </span>
                  </button>
                </div>
              )
            })()}
            {error && <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
          </div>
        )
      }}
    </ConnectButton.Custom>
  )
}
