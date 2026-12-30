import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import type { NextAuthOptions } from "next-auth";
import { connectDB } from "./db";
import User from "@/models/User";
import { verifyPassword } from "./password";
import { clientIp, withinLimit } from "./rate-limit";
import { loginSchema } from "./validators/auth";
import { verifyWalletSignIn, WALLET_EMAIL_DOMAIN } from "./wallet-auth";

const LOGIN_WINDOW = 15 * 60;
const TOO_MANY = "Too many attempts. Wait 15 minutes and try again.";
const BAD_LOGIN = "That email and password don't match. If you joined with Google, use Google to sign in.";

// Compared when no account matches, so a wrong email takes as long as a wrong password.
const NO_USER_HASH = "$2b$12$wDT5sEWWD7Iep.NGnATVEuCmW721lISyLvmOVG0x5GIlne17e0UGu";

/** An error whose message is safe to show. Anything else is logged and replaced. */
class LoginError extends Error {}

async function showOnlyLoginErrors<T>(attempt: () => Promise<T>): Promise<T> {
    try {
        return await attempt();
    } catch (error) {
        if (error instanceof LoginError) throw error;
        console.error("Sign-in failed:", error);
        throw new LoginError("Sign-in isn't working right now. Try again in a moment.");
    }
}

export const authOptions: NextAuthOptions = {
    session: {
        strategy: "jwt",
    },
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        }),
        CredentialsProvider({
            id: "credentials",
            name: "Credentials",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" }
            },

            authorize: (credentials, req) => showOnlyLoginErrors(async () => {
                const parsed = loginSchema.safeParse(credentials);
                if (!parsed.success) throw new LoginError(BAD_LOGIN);
                const { email, password } = parsed.data;

                const allowed = await Promise.all([
                    withinLimit(`login-ip:${clientIp(req.headers)}`, 30, LOGIN_WINDOW),
                    withinLimit(`login-email:${email.toLowerCase()}`, 50, LOGIN_WINDOW),
                ]);
                if (allowed.includes(false)) throw new LoginError(TOO_MANY);

                // Older accounts may have been saved with capitals in the email.
                const user = await User.findOne({ email: { $in: [email, email.toLowerCase()] } }).select("+password");
                const isValid = await verifyPassword(password, user?.password ?? NO_USER_HASH);

                // Google and wallet accounts prove ownership their own way, never with a password.
                if (!user || !isValid || user.provider === "google" || user.email.endsWith(WALLET_EMAIL_DOMAIN)) {
                    throw new LoginError(BAD_LOGIN);
                }

                return { id: user._id.toString(), email: user.email, name: user.name };
            }),
        }),
        CredentialsProvider({
            id: "wallet",
            name: "Wallet",
            credentials: {
                message: { label: "Message", type: "text" },
                signature: { label: "Signature", type: "text" },
            },

            authorize: (credentials, req) => showOnlyLoginErrors(async () => {
                const { message, signature, csrfToken } = (credentials ?? {}) as Record<string, unknown>;
                if (typeof message !== "string" || typeof signature !== "string" || typeof csrfToken !== "string") {
                    throw new LoginError("The wallet signature is missing. Try again.");
                }
                if (!(await withinLimit(`login-ip:${clientIp(req.headers)}`, 30, LOGIN_WINDOW))) throw new LoginError(TOO_MANY);

                const address = await verifyWalletSignIn(message, signature, csrfToken);
                if (!address) throw new LoginError("The wallet signature couldn't be verified. Try again.");

                const user = await User.findOneAndUpdate(
                    { email: `${address}${WALLET_EMAIL_DOMAIN}` },
                    {
                        $setOnInsert: {
                            name: `${address.slice(0, 6)}…${address.slice(-4)}`,
                            walletAddress: address,
                            provider: "wallet",
                        },
                    },
                    { upsert: true, returnDocument: "after" }
                );

                return { id: user._id.toString(), email: user.email, name: user.name };
            }),
        }),
    ],

    callbacks: {
        async signIn({ user, account, profile }) {
            if (account?.provider !== "google") return true;
            if (!user.email || (profile as { email_verified?: boolean } | undefined)?.email_verified === false) return false;

            await connectDB();
            // Emails are not confirmed at sign-up, so anyone could have registered this one first.
            // Google proves who owns it, so from here on the account only opens with Google.
            await User.findOneAndUpdate(
                { email: user.email },
                { $set: { provider: "google" }, $setOnInsert: { name: user.name || user.email } },
                { upsert: true }
            );
            return true;
        },

        // Throwing here signs the browser out.
        async jwt({ token, account }) {
            if (account) token.provider = account.provider;
            // Sessions from before wallet signatures were checked cannot be trusted.
            if (!token.provider) throw new Error("Session is too old, sign in again");

            let dbUser;
            try {
                await connectDB();
                dbUser = await User.findOne({ email: token.email });
            } catch (error) {
                // A database outage should not sign everyone out.
                if (account) throw error;
                console.error("Session refresh skipped:", error);
                return token;
            }
            if (!dbUser || (dbUser.provider === "google" && token.provider !== "google")) {
                throw new Error("Session is no longer valid");
            }

            token.id = dbUser._id.toString();
            token.walletAddress = dbUser.walletAddress;
            return token;
        },

        async session({ session, token }) {
            session.user.id = token.id!;
            session.user.walletAddress = token.walletAddress;
            session.user.provider = token.provider;
            return session;
        },
    },

    pages: {
        signIn: '/auth/login',
        error: '/auth/login',
    },
};
