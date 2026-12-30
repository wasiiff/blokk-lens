import { getMarketCoins } from "./coingecko";

const TIMEOUT_MS = 6000;

async function getJson(url: string, init?: RequestInit) {
    const res = await fetch(url, { next: { revalidate: 300 }, signal: AbortSignal.timeout(TIMEOUT_MS), ...init });
    if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
    return res.json();
}

/** Tickers repeat across coins, so a futures market only counts when its price is close to the coin's. */
const samePrice = (futures: number, spot: number) => Math.abs(futures / spot - 1) < 0.1;

async function binanceFutures(symbol: string, spot: number) {
    const base = "https://fapi.binance.com";
    // Very cheap coins trade in lots of 1,000.
    for (const [name, lot] of [[`${symbol}USDT`, 1], [`1000${symbol}USDT`, 1000]] as const) {
        const mark = await getJson(`${base}/fapi/v1/premiumIndex?symbol=${name}`).catch((error) => {
            if (String(error).includes("answered 400")) return null;
            throw error;
        });
        if (!mark || !samePrice(Number(mark.markPrice) / lot, spot)) continue;

        const [interest, funding, before, accounts] = await Promise.all([
            getJson(`${base}/fapi/v1/openInterest?symbol=${name}`),
            getJson(`${base}/fapi/v1/fundingRate?symbol=${name}&limit=21`),
            getJson(`${base}/futures/data/openInterestHist?symbol=${name}&period=1h&limit=25`),
            getJson(`${base}/futures/data/globalLongShortAccountRatio?symbol=${name}&period=1h&limit=1`),
        ]);
        const rates: number[] = funding.map(({ fundingRate }: { fundingRate: string }) => Number(fundingRate) * 100);
        return {
            source: "Binance Futures",
            fundingRatePercent: Number(mark.lastFundingRate) * 100,
            hoursBetweenFunding: funding.length > 1 ? Math.round((funding.at(-1).fundingTime - funding.at(-2).fundingTime) / 3_600_000) : undefined,
            averageOfLast21FundingsPercent: rates.length ? rates.reduce((sum, rate) => sum + rate, 0) / rates.length : undefined,
            openInterestUsd: Number(interest.openInterest) * Number(mark.markPrice),
            openInterestChange24hPercent: before.length > 1 ? (Number(before.at(-1).sumOpenInterest) / Number(before[0].sumOpenInterest) - 1) * 100 : undefined,
            accountsLongPercent: accounts[0] ? Number(accounts[0].longAccount) * 100 : undefined,
        };
    }
    return null;
}

async function hyperliquid(symbol: string, spot: number) {
    const [{ universe }, markets] = await getJson("https://api.hyperliquid.xyz/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "metaAndAssetCtxs" }),
    });
    for (const [name, lot] of [[symbol, 1], [`k${symbol}`, 1000]] as const) {
        const market = markets[universe.findIndex((item: { name: string }) => item.name === name)];
        if (!market || !samePrice(Number(market.markPx) / lot, spot)) continue;
        return {
            source: "Hyperliquid",
            fundingRatePercent: Number(market.funding) * 100,
            hoursBetweenFunding: 1,
            openInterestUsd: Number(market.openInterest) * Number(market.markPx),
        };
    }
    return null;
}

/** Perpetual futures figures for a coin, or null when it has none. Binance refuses servers in some countries, so there is a second source. */
export async function getDerivatives(symbol: string, spot: number) {
    const ticker = symbol.toUpperCase();
    return (await binanceFutures(ticker, spot).catch((error) => {
        console.warn("Binance Futures failed:", error);
        return null;
    })) ?? hyperliquid(ticker, spot);
}

interface Stablecoin {
    pegType: string;
    circulating?: Record<string, number>;
    circulatingPrevWeek?: Record<string, number>;
    circulatingPrevMonth?: Record<string, number>;
}

async function stablecoinSupply() {
    const { peggedAssets } = (await getJson("https://stablecoins.llama.fi/stablecoins?includePrices=false")) as { peggedAssets: Stablecoin[] };
    const total = (key: "circulating" | "circulatingPrevWeek" | "circulatingPrevMonth") =>
        peggedAssets.reduce((sum, coin) => sum + (coin.pegType === "peggedUSD" ? coin[key]?.peggedUSD ?? 0 : 0), 0);
    const now = total("circulating");
    return { dollarStablecoinSupply: now, change7dUsd: now - total("circulatingPrevWeek"), change30dUsd: now - total("circulatingPrevMonth") };
}

async function fearAndGreed() {
    const { data } = (await getJson("https://api.alternative.me/fng/?limit=31")) as { data: { value: string; value_classification: string }[] };
    const at = (daysAgo: number) => data[daysAgo] && { value: Number(data[daysAgo].value), label: data[daysAgo].value_classification };
    return { scale: "0 is extreme fear, 100 is extreme greed", today: at(0), weekAgo: at(7), monthAgo: at(30) };
}

/** Bitcoin's share of the 100 largest coins, now and before. The past values are worked out from each coin's price change. */
async function bitcoinShare() {
    const coins = (await getMarketCoins({ per_page: 100, changes: "7d,30d" })) as Record<string, number & string>[];
    const share = (change?: string) => {
        const caps = coins.map((coin) => (change && coin[change] == null ? 0 : coin.market_cap / (1 + (change ? coin[change] : 0) / 100)));
        return (caps[coins.findIndex(({ id }) => id === "bitcoin")] / caps.reduce((sum, cap) => sum + cap, 0)) * 100;
    };
    return {
        ofLargest100Coins: share(),
        estimatedWeekAgo: share("price_change_percentage_7d_in_currency"),
        estimatedMonthAgo: share("price_change_percentage_30d_in_currency"),
    };
}

/** The mood of the whole market. A source that fails is null, so the rest still answers. */
export async function getMacroSentiment() {
    const [fearGreed, bitcoin, stablecoins] = (await Promise.allSettled([fearAndGreed(), bitcoinShare(), stablecoinSupply()])).map((result) =>
        result.status === "fulfilled" ? result.value : null
    );
    if (!fearGreed && !bitcoin && !stablecoins) throw new Error("None of the market mood sources answered.");
    return { fearGreed, bitcoinSharePercent: bitcoin, stablecoins };
}
