import { z } from "zod";

const email = z.string().trim().min(1, "Enter your email").max(254).pipe(z.email("Enter a valid email, like you@example.com"));

export const loginSchema = z.object({
    email,
    password: z.string().min(1, "Enter your password").max(200),
});

export const signupSchema = z.object({
    name: z.string().trim().min(2, "Enter at least 2 characters").max(60, "Use 60 characters or fewer"),
    email,
    password: z
        .string()
        .min(8, "Use at least 8 characters")
        // bcrypt ignores everything after 72 bytes.
        .refine((value) => new TextEncoder().encode(value).length <= 72, "Use 72 characters or fewer"),
});
