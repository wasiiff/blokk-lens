import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Only pages on this site, so a crafted link can't send someone elsewhere after they sign in. */
export function safePath(path: string | null | undefined): string {
  return path && /^\/(?![/\\]|auth\/)[^\s\\]*$/.test(path) ? path : "/"
}

export const loginHref = (returnTo: string) => `/auth/login?callbackUrl=${encodeURIComponent(safePath(returnTo))}`
