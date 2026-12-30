import { createPublicClient, http, verifyMessage, type Hex } from "viem";
import { arbitrum, base, bsc, mainnet, optimism, polygon } from "viem/chains";
import { parseSiweMessage, validateSiweMessage } from "viem/siwe";

/** Wallet accounts have no real email, so they get an address on this domain. */
export const WALLET_EMAIL_DOMAIN = "@wallet.blokklens";

const CHAINS = [mainnet, polygon, optimism, arbitrum, base, bsc];
const MAX_AGE_MS = 10 * 60 * 1000;

/** Hosts this app is served from. Read from the environment because a caller controls the Host header. */
function allowedHosts(): string[] {
    const { NEXTAUTH_URL, VERCEL_URL, VERCEL_BRANCH_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
    return [NEXTAUTH_URL && new URL(NEXTAUTH_URL).host, VERCEL_URL, VERCEL_BRANCH_URL, VERCEL_PROJECT_PRODUCTION_URL]
        .filter((host): host is string => !!host);
}

/**
 * Checks a Sign-In with Ethereum message and returns the address that signed it, or null.
 * `nonce` is the NextAuth CSRF token, which NextAuth has already matched to a signed cookie,
 * so a signature captured in one browser cannot be replayed in another.
 */
export async function verifyWalletSignIn(message: string, signature: string, nonce: string): Promise<string | null> {
    const fields = parseSiweMessage(message);
    const { address, domain, issuedAt, chainId } = fields;
    if (!address || !domain || !issuedAt || !allowedHosts().includes(domain)) return null;
    if (Math.abs(Date.now() - issuedAt.getTime()) > MAX_AGE_MS) return null;
    if (!validateSiweMessage({ message: fields, domain, nonce })) return null;

    const signed = { address, message, signature: signature as Hex };
    if (await verifyMessage(signed).catch(() => false)) return address.toLowerCase();

    // Smart contract wallets (such as Coinbase Smart Wallet) can only be checked on their chain.
    const chain = CHAINS.find((c) => c.id === chainId);
    if (!chain) return null;
    const client = createPublicClient({ chain, transport: http(undefined, { timeout: 8000, retryCount: 0 }) });
    return (await client.verifyMessage(signed).catch(() => false)) ? address.toLowerCase() : null;
}
