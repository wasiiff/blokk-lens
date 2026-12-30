import { getCoinDetails } from "./coingecko";
import { EVM_CHAINS } from "./portfolio";

const TIMEOUT_MS = 7000;
/** About half an hour of Ethereum. More would make busy tokens too slow to read. */
const BLOCKS = 150;
const LARGE_TRANSFER_USD = 100_000;
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const SIMPLE_TRANSFER_GAS = 21_000;

/** CoinGecko's network names, and GeckoTerminal's names for the same networks. Most used first. */
const NETWORKS: Record<string, string> = {
    ethereum: "eth",
    solana: "solana",
    base: "base",
    "binance-smart-chain": "bsc",
    "arbitrum-one": "arbitrum",
    "polygon-pos": "polygon_pos",
    "optimistic-ethereum": "optimism",
    avalanche: "avax",
};

async function rpc<T>(chainKey: string, method: string, params: unknown[]): Promise<T> {
    const urls = EVM_CHAINS.find(({ key }) => key === chainKey)!.rpcUrls;
    let lastError: unknown;
    for (const url of new Set(urls.filter((item): item is string => !!item))) {
        try {
            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
                cache: "no-store",
                signal: AbortSignal.timeout(TIMEOUT_MS),
            });
            const { result, error } = await res.json();
            if (result == null) throw new Error(error?.message ?? `${method} gave no result`);
            return result;
        } catch (error) {
            lastError = error;
        }
    }
    throw lastError;
}

/** What a plain transfer costs right now on the networks that use this app's Ethereum-style wallets. */
export async function getGas(prices: Record<string, { price: number }>) {
    const results = await Promise.allSettled(EVM_CHAINS.map(({ key }) => rpc<string>(key, "eth_gasPrice", [])));
    return EVM_CHAINS.flatMap(({ name, symbol, coingeckoId }, i) => {
        const result = results[i];
        if (result.status === "rejected") return [];
        const gwei = Number(BigInt(result.value)) / 1e9;
        const price = prices[coingeckoId]?.price;
        return [{ network: name, gwei, transferCostUsd: price ? (gwei * SIMPLE_TRANSFER_GAS * price) / 1e9 : undefined, paidIn: symbol }];
    });
}

async function geckoTerminal(path: string) {
    const res = await fetch(`https://api.geckoterminal.com/api/v2/networks/${path}`, { next: { revalidate: 120 }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`GeckoTerminal answered ${res.status}`);
    return (await res.json()).data;
}

async function largeTransfers(token: string, decimals: number, price: number) {
    const latest = Number(await rpc<string>("ethereum", "eth_blockNumber", []));
    const logs = await rpc<{ topics: string[]; data: string; transactionHash: string }[]>("ethereum", "eth_getLogs", [
        { address: token, topics: [TRANSFER], fromBlock: `0x${(latest - BLOCKS).toString(16)}`, toBlock: `0x${latest.toString(16)}` },
    ]);
    const address = (topic: string) => `0x${topic.slice(-40)}`;
    const large = logs
        // NFTs share this event but carry no amount.
        .filter(({ topics, data }) => topics.length === 3 && data.length > 2)
        .map(({ topics, data, transactionHash }) => ({ from: address(topics[1]), to: address(topics[2]), usd: (Number(BigInt(data)) / 10 ** decimals) * price, transaction: transactionHash }))
        .filter(({ usd }) => usd >= LARGE_TRANSFER_USD)
        .sort((a, b) => b.usd - a.usd);
    return { network: "Ethereum", minutes: Math.round((BLOCKS * 12) / 60), atLeastUsd: LARGE_TRANSFER_USD, count: large.length, largest: large.slice(0, 5) };
}

/** Holders, trading pools and large transfers of a token. Null for a coin with its own network, which has no contract to look at. */
export async function getTokenActivity(coinId: string) {
    const coin = await getCoinDetails(coinId);
    const platforms = (coin.detail_platforms ?? {}) as Record<string, { decimal_place: number | null; contract_address: string }>;
    const network = Object.keys(NETWORKS).find((name) => platforms[name]?.contract_address);
    if (!network) return null;

    const { contract_address: address, decimal_place: decimals } = platforms[network];
    const token = `${NETWORKS[network]}/tokens/${encodeURIComponent(address)}`;
    const price = coin.market_data?.current_price?.usd;
    const [info, pools, transfers] = (await Promise.allSettled([
        geckoTerminal(`${token}/info`),
        geckoTerminal(`${token}/pools`),
        network === "ethereum" && decimals != null && price ? largeTransfers(address, decimals, price) : null,
    ])).map((result) => (result.status === "fulfilled" ? result.value : null));

    const holders = info?.attributes.holders;
    return {
        network,
        contract: address,
        holders: holders && { count: holders.count, percentHeld: holders.distribution_percentage },
        largestPools: pools?.slice(0, 5).map(({ attributes, relationships }: { attributes: Record<string, string> & { volume_usd: { h24: string } }; relationships: { dex: { data: { id: string } } } }) => ({
            pair: attributes.name,
            exchange: relationships.dex.data.id,
            liquidityUsd: Number(attributes.reserve_in_usd),
            volume24hUsd: Number(attributes.volume_usd.h24),
        })),
        largeTransfers: transfers,
    };
}
