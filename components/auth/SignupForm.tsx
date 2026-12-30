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
import { loginHref } from "@/lib/utils"
import { signupSchema } from "@/lib/validators/auth"
import { authLink, authSubmit, authTitle, Divider, Field } from "./fields"

/** `callbackUrl` must already be a safe path on this site. */
export default function SignupForm({ callbackUrl }: { callbackUrl: string }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
  })
  const [error, setError] = useState<string>()
  const router = useRouter()

  const onSubmit = handleSubmit(async (data) => {
    setError(undefined)
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        setError(body?.error ?? "Your account wasn't created. Try again.")
        return
      }
      const result = await signIn("credentials", { redirect: false, email: data.email, password: data.password })
      router.push(result?.ok ? callbackUrl : loginHref(callbackUrl))
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.")
    }
  })

  return (
    <>
      <h1 className={authTitle}>Create an account</h1>
      <p className="mt-3 text-muted-foreground">Free. Keep a watchlist and use the AI assistant.</p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        <Field label="Name" autoComplete="name" error={errors.name?.message} {...register("name")} />
        <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <Field label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" error={errors.password?.message} {...register("password")} />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className={authSubmit} disabled={isSubmitting}>{isSubmitting ? "Creating your account…" : "Create account"}</Button>
      </form>

      <Divider />
      <Button variant="outline" className="h-12 w-full text-base" onClick={() => signIn("google", { callbackUrl })}>
        <GoogleIcon /> Continue with Google
      </Button>

      <p className="mt-8 text-muted-foreground">
        Already have an account? <Link href={loginHref(callbackUrl)} className={authLink}>Sign in</Link>
      </p>
    </>
  )
}
