import { connectDB } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { clientIp, withinLimit } from "@/lib/rate-limit";
import { signupSchema } from "@/lib/validators/auth";
import { WALLET_EMAIL_DOMAIN } from "@/lib/wallet-auth";
import User from "@/models/User";

const TAKEN = { error: "An account with this email already exists. Sign in instead." };

export async function POST(req: Request) {
    const parsed = signupSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }
    const { name, password } = parsed.data;
    const email = parsed.data.email.toLowerCase();
    if (email.endsWith(WALLET_EMAIL_DOMAIN)) {
        return Response.json({ error: "Use your wallet to sign in to this account." }, { status: 400 });
    }

    try {
        if (!(await withinLimit(`register:${clientIp(req.headers)}`, 10, 60 * 60))) {
            return Response.json({ error: "Too many new accounts from this network. Try again in an hour." }, { status: 429 });
        }

        await connectDB();
        if (await User.exists({ email: { $in: [email, parsed.data.email] } })) {
            return Response.json(TAKEN, { status: 409 });
        }

        await User.create({ name, email, password: await hashPassword(password), provider: "credentials" });
        return Response.json({ success: true }, { status: 201 });
    } catch (error) {
        // Two sign-ups at the same moment: the unique index stops the second.
        if ((error as { code?: number }).code === 11000) return Response.json(TAKEN, { status: 409 });
        console.error("Registration failed:", error);
        return Response.json({ error: "Your account wasn't created. Try again in a moment." }, { status: 500 });
    }
}
