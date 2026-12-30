import LoginForm from "@/components/auth/LoginForm"
import WalletLoginForm from "@/components/auth/WalletLoginForm"
import { safePath } from "@/lib/utils"

export const metadata = {
  title: "Sign in | BLOKK LENS",
}

export default async function LoginPage({ searchParams }: PageProps<"/auth/login">) {
  const params = await searchParams
  const callbackUrl = safePath(typeof params.callbackUrl === "string" ? params.callbackUrl : null)

  if (params.method === "wallet") return <WalletLoginForm callbackUrl={callbackUrl} />
  return (
    <LoginForm
      callbackUrl={callbackUrl}
      initialError={params.error ? "That sign-in didn't complete. Try again, or use another method." : undefined}
    />
  )
}
