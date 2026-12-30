import AuthShell from "@/components/auth/AuthShell"
import SignupForm from "@/components/auth/SignupForm"
import { safePath } from "@/lib/utils"

export const metadata = {
  title: "Create an account | BLOKK LENS",
}

export default async function RegisterPage({ searchParams }: PageProps<"/auth/register">) {
  const { callbackUrl } = await searchParams

  return (
    <AuthShell>
      <SignupForm callbackUrl={safePath(typeof callbackUrl === "string" ? callbackUrl : null)} />
    </AuthShell>
  )
}
