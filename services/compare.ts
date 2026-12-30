import type { ComparedCoin } from "@/lib/validators/coin";
import { getMarketCoins } from "./coingecko";

/** Side-by-side figures in the order asked for. Unknown ids are left out. */
export async function compareCoins(ids: string[]): Promise<ComparedCoin[]> {
    const coins = await getMarketCoins({ ids, per_page: 250, changes: "7d,30d,1y" });
    return ids.flatMap((id) => {
        const coin = coins.find((item: { id: string }) => item.id === id);
        return coin ? [{
            id,
            symbol: coin.symbol,
            name: coin.name,
            image: coin.image ?? "",
            price: coin.current_price ?? null,
            change24h: coin.price_change_percentage_24h ?? null,
            change7d: coin.price_change_percentage_7d_in_currency ?? null,
            change30d: coin.price_change_percentage_30d_in_currency ?? null,
            change1y: coin.price_change_percentage_1y_in_currency ?? null,
            marketCap: coin.market_cap ?? null,
            rank: coin.market_cap_rank ?? null,
            volume24h: coin.total_volume ?? null,
            athChange: coin.ath_change_percentage ?? null,
            circulatingSupply: coin.circulating_supply ?? null,
            maxSupply: coin.max_supply ?? null,
        }] : [];
    });
}
