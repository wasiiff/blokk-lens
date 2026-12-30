"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useCallback, useRef, useState } from "react"
import { signIn, signOut, useSession } from "next-auth/react"
import { useAccount, useDisconnect } from "wagmi"
import { ArrowRight, ChevronDown, LogOut, Mail, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import GoogleIcon from "@/components/ui/google-icon"
import MenuPanel, { menuBlock, menuBlockSolid } from "@/components/ui/menu-panel"
import { useDismiss } from "@/lib/hooks/useDismiss"
import { useWalletSignIn } from "@/lib/hooks/useWalletSignIn"
import { cn, loginHref } from "@/lib/utils"

const tileClass = cn(menuBlock, "flex flex-col justify-between p-3 text-left font-display font-extrabold leading-none tracking-tight [&_svg]:size-5")
const rowClass = cn(menuBlock, "flex h-11 w-full items-center gap-3 px-3 text-sm [&_svg]:size-4")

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

  if (status === "loading") return <div className="h-10 w-22 rounded-md bg-muted motion-safe:animate-pulse" />

  const isWallet = session?.user?.provider === "wallet"

  const handleSignOut = async () => {
    if (isWallet && isConnected) disconnect()
    await signOut({ redirect: false })
    setOpen(false)
    router.push("/")
  }

  const name = session?.user?.name || "Account"

  return (
    <div className="sm:relative" ref={ref}>
      <Button
        variant={session ? "outline" : "default"}
        onClick={() => {
          setError(null)
          setOpen(!open)
        }}
        aria-expanded={open}
        aria-label={session ? `Account: ${name}` : undefined}
        className={cn("h-10", session ? "has-[>svg]:pr-2 has-[>svg]:pl-1.5" : "bg-foreground px-3 text-background hover:bg-foreground/85")}
      >
        {session ? (
          <>
            <span className="grid size-7 place-items-center rounded-[3px] bg-foreground font-display text-sm font-extrabold text-background">
              {isWallet ? <Wallet /> : name[0].toUpperCase()}
            </span>
            <span className="hidden max-w-28 truncate sm:block lg:hidden xl:block">{name}</span>
          </>
        ) : (
          <span>{signing ? "Check wallet…" : "Sign in"}</span>
        )}
        <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
      </Button>

      {open && (
        // On phones the panel lines up with the page gutters, not with the button.
        <MenuPanel className="max-sm:inset-x-6 max-sm:origin-top sm:w-80">
          {session ? (
            <>
              <div className="px-3 pt-2.5 pb-4">
                <p className="font-display text-lg font-extrabold leading-tight tracking-tight wrap-anywhere">{name}</p>
                <p className="mt-1 text-sm text-muted-foreground wrap-anywhere">
                  {isWallet && address ? `${address.slice(0, 6)}…${address.slice(-4)}` : session.user?.email}
                </p>
              </div>
              <button type="button" onClick={handleSignOut} className={rowClass}>
                <LogOut /> {isWallet ? "Sign out and disconnect" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <div className="px-3 pt-2.5 pb-4">
                <p className="font-display text-lg font-extrabold leading-tight tracking-tight">Sign in with</p>
                <p className="mt-1 text-sm text-muted-foreground">For your watchlist and the AI assistant.</p>
              </div>
              <div className="grid grid-cols-[1.4fr_1fr] grid-rows-[5rem_5rem] gap-0.5">
                <button
                  type="button"
                  onClick={() => { setError(null); start() }}
                  disabled={signing}
                  className={cn(tileClass, menuBlockSolid, "row-span-2 text-2xl")}
                >
                  <Wallet /> {signing ? "Check your wallet…" : "Wallet"}
                </button>
                <button type="button" onClick={() => signIn("google", { callbackUrl: pathname })} className={tileClass}>
                  <GoogleIcon /> Google
                </button>
                <Link href={loginHref(pathname)} onClick={close} className={tileClass}>
                  <Mail /> Email
                </Link>
              </div>
              {error && <p role="alert" className="px-3 py-3 text-sm text-destructive">{error}</p>}
              <Link
                href={`/auth/register?callbackUrl=${encodeURIComponent(pathname)}`}
                onClick={close}
                className={cn(rowClass, "mt-0.5 justify-between")}
              >
                Create an account <ArrowRight />
              </Link>
            </>
          )}
        </MenuPanel>
      )}
    </div>
  )
}
