const BASE_URL = process.env.COINGECKO_BASE_URL || "https://api.coingecko.com/api/v3";
const API_KEY = process.env.COINGECKO_API_KEY;

const FREE_BASE_URL = "https://api.coingecko.com/api/v3";

// The configured key is a Demo key: it works on the public API with the
// x-cg-demo-api-key header (the Pro host/header would return 400/401).
const ACTIVE_BASE_URL = BASE_URL || FREE_BASE_URL;

async function fetcher(url: string) {
    const headers: HeadersInit = {
        "Accept": "application/json",
    };

    if (API_KEY) {
        headers["x-cg-demo-api-key"] = API_KEY;
    }

    const res = await fetch(url, {
        headers,
        next: { revalidate: 60 },
    });

    if (!res.ok) {
        const errorText = await res.text().catch(() => "Unknown error");
        console.error(`CoinGecko API error (${res.status}):`, errorText);
        throw new Error(`CoinGecko API error: ${res.status} - ${errorText}`);
    }

    return res.json();
}

// Validate the configured Demo API key against the public API
export async function validateApiKey(): Promise<{ valid: boolean; tier: string; message: string }> {
    try {
        if (!API_KEY) {
            return {
                valid: false,
                tier: "free",
                message: "No API key configured. Using free tier with rate limits (10-30 calls/min)."
            };
        }

        const headers: HeadersInit = {
            "Accept": "application/json",
            "x-cg-demo-api-key": API_KEY,
        };

        const res = await fetch(`${FREE_BASE_URL}/ping`, {
            headers,
            cache: 'no-store'
        });

        if (res.ok) {
            return {
                valid: true,
                tier: "demo",
                message: "✅ CoinGecko Demo key is valid. Higher rate limits enabled."
            };
        } else {
            const status = res.status;
            const errorText = await res.text().catch(() => "");
            return {
                valid: false,
                tier: "free",
                message: `❌ API key validation failed (${status}). Falling back to free tier. ${errorText ? `Error: ${errorText}` : ''}`
            };
        }
    } catch (error) {
        console.error("API key validation error:", error);
        return {
            valid: false,
            tier: "free",
            message: `⚠️ API key validation error. Using free tier with rate limits (10-30 calls/min).`
        };
    }
}

export async function getTrendingCoins() {
    return fetcher(`${ACTIVE_BASE_URL}/search/trending`);
}

export async function getMarketCoins({
    vs_currency = "usd",
    page = 1,
    per_page = 20,
    ids,
    sparkline = false,
    changes,
}: {
    vs_currency?: string;
    page?: number;
    per_page?: number;
    /** Only these coins, when set. */
    ids?: string[];
    /** Add hourly prices for the last 7 days. */
    sparkline?: boolean;
    /** Extra change columns, like "7d,30d". */
    changes?: string;
}) {
    return fetcher(
        `${ACTIVE_BASE_URL}/coins/markets?vs_currency=${vs_currency}&order=market_cap_desc&per_page=${per_page}&page=${page}&sparkline=${sparkline}${changes ? `&price_change_percentage=${changes}` : ""}${ids ? `&ids=${ids.map(encodeURIComponent).join(",")}` : ""}`
    );
}

export async function getGlobalData() {
    return fetcher(`${ACTIVE_BASE_URL}/global`);
}

/** How much of each currency one bitcoin buys. */
export async function getExchangeRates(): Promise<{ rates: Record<string, { name: string; value: number; type: string }> }> {
    return fetcher(`${ACTIVE_BASE_URL}/exchange_rates`);
}

export async function getCoinDetails(id: string) {
    return fetcher(
        `${ACTIVE_BASE_URL}/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=true`
    );
}

export async function searchCoins(query: string) {
    return fetcher(`${ACTIVE_BASE_URL}/search?query=${encodeURIComponent(query)}`);
}

// Get historical market data (price, volume, market cap)
export async function getCoinMarketChart(
    id: string,
    vs_currency: string = 'usd',
    days: number | string = 30
) {
    return fetcher(
        `${ACTIVE_BASE_URL}/coins/${encodeURIComponent(id)}/market_chart?vs_currency=${vs_currency}&days=${days}`
    );
}

// Get OHLC data for charting
export async function getCoinOHLC(
    id: string,
    vs_currency: string = 'usd',
    days: number = 30
) {
    return fetcher(
        `${ACTIVE_BASE_URL}/coins/${encodeURIComponent(id)}/ohlc?vs_currency=${vs_currency}&days=${days}`
    );
}
