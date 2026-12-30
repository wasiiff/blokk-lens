import Link from "next/link"
import { loginHref } from "@/lib/utils"
import { authLink, authTitle } from "./fields"
import WalletConnectButton from "./WalletConnectButton"

export default function WalletLoginForm({ callbackUrl }: { callbackUrl: string }) {
  return (
    <>
      <h1 className={authTitle}>Sign in with a wallet</h1>
      <p className="mt-3 mb-8 text-muted-foreground">
        Your wallet will ask you to sign a message to prove it&apos;s yours. It&apos;s free and moves no funds.
      </p>
      <WalletConnectButton callbackUrl={callbackUrl} />
      <p className="mt-8"><Link href={loginHref(callbackUrl)} className={authLink}>Other ways to sign in</Link></p>
    </>
  )
}
