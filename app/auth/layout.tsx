import type { ReactNode } from "react"
import AuthShell from "@/components/auth/AuthShell"

/** Shared by both pages, so moving between them slides the panels instead of loading them again. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthShell>{children}</AuthShell>
}
