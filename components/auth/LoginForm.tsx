"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { signIn } from "next-auth/react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import type { z } from "zod"
import { Button } from "@/components/ui/button"
import GoogleIcon from "@/components/ui/google-icon"
import { loginSchema } from "@/lib/validators/auth"
import { authLink, authSubmit, authTitle, Divider, Field } from "./fields"
import WalletConnectButton from "./WalletConnectButton"

/** `callbackUrl` must already be a safe path on this site. */
export default function LoginForm({ callbackUrl, initialError }: { callbackUrl: string; initialError?: string }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  })
  const [error, setError] = useState(initialError)
  const router = useRouter()

  const onSubmit = handleSubmit(async (data) => {
    setError(undefined)
    try {
      const result = await signIn("credentials", { redirect: false, ...data })
      if (result?.ok) router.push(callbackUrl)
      else setError(result?.error ?? "Sign-in didn't work. Try again.")
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.")
    }
  })

  return (
    <>
      <h1 className={authTitle}>Welcome back</h1>
      <p className="mt-3 text-muted-foreground">Sign in for your watchlist and the AI assistant.</p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <Field label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register("password")} />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className={authSubmit} disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign in"}</Button>
      </form>

      <Divider />
      <div className="space-y-3">
        <Button variant="outline" className="h-12 w-full text-base" onClick={() => signIn("google", { callbackUrl })}>
          <GoogleIcon /> Continue with Google
        </Button>
        <WalletConnectButton callbackUrl={callbackUrl} />
      </div>

      <p className="mt-8 text-muted-foreground">
        New here? <Link href={`/auth/register?callbackUrl=${encodeURIComponent(callbackUrl)}`} className={authLink}>Create an account</Link>
      </p>
    </>
  )
}
