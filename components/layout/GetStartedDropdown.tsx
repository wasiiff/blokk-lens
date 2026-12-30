"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useCallback, useRef, useState } from "react"
import { signIn, signOut, useSession } from "next-auth/react"
import { useAccount, useDisconnect } from "wagmi"
import { ChevronDown, LogOut, Mail, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import GoogleIcon from "@/components/ui/google-icon"
import { useDismiss } from "@/lib/hooks/useDismiss"
import { useWalletSignIn } from "@/lib/hooks/useWalletSignIn"
import { cn, loginHref } from "@/lib/utils"

const itemClass =
  "flex h-12 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60 [&_svg]:size-5"

export default function GetStartedDropdown() {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  const router = useRouter()
  const pathname = usePathname()
  const { data: session, status } = useSession()
  const { isConnected } = useAccount()
  const { disconnect } = useDisconnect()
  const { address, signing, start } = useWalletSignIn({
    onSignedIn: () => {
      setOpen(false)
      router.refresh()
    },
    onError: (message) => {
      setError(message)
      setOpen(true)
    },
  })

  if (status === "loading") return <div className="h-10 w-24 rounded-md bg-muted motion-safe:animate-pulse" />

  const isWallet = session?.user?.provider === "wallet"

  const handleSignOut = async () => {
    if (isWallet && isConnected) disconnect()
    await signOut({ redirect: false })
    setOpen(false)
    router.push("/")
  }

  return (
    <div className="relative" ref={ref}>
      <Button
        variant={session ? "outline" : "default"}
        onClick={() => {
          setError(null)
          setOpen(!open)
        }}
        aria-expanded={open}
        className={cn("h-10 max-w-24 px-3 sm:max-w-40 sm:px-4", !session && "bg-foreground text-background hover:bg-foreground/85")}
      >
        <span className="truncate">{session ? session.user?.name || "Account" : signing ? "Check your wallet…" : "Sign in"}</span>
        <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
      </Button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-md border border-border bg-popover p-2 shadow-lg">
          {session ? (
            <>
              <div className="border-b border-border px-3 pt-2 pb-3">
                <p className="truncate font-semibold">{session.user?.name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {isWallet && address ? `${address.slice(0, 6)}…${address.slice(-4)}` : session.user?.email}
                </p>
              </div>
              <button type="button" onClick={handleSignOut} className={cn(itemClass, "mt-2")}>
                <LogOut /> {isWallet ? "Sign out and disconnect" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => { setError(null); start() }} disabled={signing} className={itemClass}>
                <Wallet /> {signing ? "Check your wallet…" : "Continue with a wallet"}
              </button>
              <button type="button" onClick={() => signIn("google", { callbackUrl: pathname })} className={itemClass}>
                <GoogleIcon /> Continue with Google
              </button>
              <Link href={loginHref(pathname)} onClick={close} className={itemClass}>
                <Mail /> Sign in with email
              </Link>
              {error && <p role="alert" className="px-3 py-2 text-sm text-destructive">{error}</p>}
              <p className="mt-2 border-t border-border px-3 pt-3 pb-2 text-sm text-muted-foreground">
                New here?{" "}
                <Link
                  href={`/auth/register?callbackUrl=${encodeURIComponent(pathname)}`}
                  onClick={close}
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Create an account
                </Link>
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
