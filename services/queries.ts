import { api } from "./api";
import {
  MarketCoin,
  TrendingResponse,
  CoinDetails,
  Favorite,
} from "@/types/types";
import type { TradeStatus } from "@/lib/trade-outcome";
import type { ComparedCoin } from "@/lib/validators/coin";
import type { TradeSetup } from "@/lib/validators/trade";

/* ======================
   COINS
====================== */

export const fetchMarketCoins = (page: number = 1, per_page: number = 20) =>
  api<MarketCoin[]>(`/api/coins/market?page=${page}&per_page=${per_page}`);

export const searchMarketCoins = (query: string) =>
  api<MarketCoin[]>(`/api/coins/search?query=${encodeURIComponent(query)}`);

export const fetchTrendingCoins = () =>
  api<TrendingResponse>("/api/coins/trending");

export const fetchCoinDetails = (id: string) =>
  api<CoinDetails>(`/api/coins/${id}`);

export const fetchGlobalMarketData = () =>
  api<{
    data: {
      active_cryptocurrencies?: number;
      total_market_cap: { usd: number };
      total_volume: { usd: number };
      market_cap_percentage: { [key: string]: number };
      market_cap_change_percentage_24h_usd: number;
    };
  }>("/api/coins/global");

export const fetchMarketStats = () =>
  api<{
    global: {
      totalMarketCap: number;
      totalVolume: number;
      marketCapChange: number;
      activeCryptocurrencies: number;
    };
    calculated: {
      avgChange: number;
      topGainer: {
        id: string;
        symbol: string;
        name: string;
        image: string;
        priceChange: number;
      } | null;
      topLoser: {
        id: string;
        symbol: string;
        name: string;
        image: string;
        priceChange: number;
      } | null;
      marketSentiment: number;
      coinsAnalyzed: number;
      totalCoins: number;
    };
    timestamp: number;
  }>("/api/coins/stats");

export const fetchRate = (from: string, to: string) =>
  api<{ rate: number; fromPrice: number; toPrice: number }>(
    `/api/convert?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
  );

/* ======================
   FAVORITES
====================== */

export const fetchFavorites = () =>
  api<MarketCoin[]>("/api/coins/favorites");

export const addFavorite = (coinId: string) =>
  api<Favorite>("/api/favorites", {
    method: "POST",
    body: JSON.stringify({ coinId }),
  });

export const removeFavorite = (coinId: string) =>
  api<{ success: boolean }>(`/api/favorites?coinId=${encodeURIComponent(coinId)}`, {
    method: "DELETE",
  });

/* ======================
   COMPARE
====================== */

export const fetchComparison = (ids: string[]) =>
  api<ComparedCoin[]>(`/api/coins/compare?ids=${ids.map(encodeURIComponent).join(",")}`);

/* ======================
   JOURNAL
====================== */

export interface JournalTrade extends Omit<TradeSetup, "id"> {
  _id: string;
  status: TradeStatus;
  createdAt: string;
  enteredAt?: string;
  closedAt?: string;
  exitPrice?: number;
}

export const fetchTrades = () =>
  api<{ trades: JournalTrade[]; prices: Record<string, number | null> }>("/api/trades");

export const saveTrade = (setup: TradeSetup) =>
  api<{ success: boolean }>("/api/trades", { method: "POST", body: JSON.stringify(setup) });

export const closeTrade = (id: string) =>
  api<{ success: boolean }>(`/api/trades?id=${id}`, { method: "PATCH" });

export const deleteTrade = (id: string) =>
  api<{ success: boolean }>(`/api/trades?id=${id}`, { method: "DELETE" });

/* ======================
   PORTFOLIO TRACKING
====================== */

export const fetchTracking = (address: string) =>
  api<{ history: { day: string; value: number }[]; costs: Record<string, number> }>(`/api/portfolio/tracking?address=${address}`);

export const saveCost = (cost: { address: string; coinId: string; price: number | null }) =>
  api<{ success: boolean }>("/api/portfolio/tracking", { method: "PUT", body: JSON.stringify(cost) });
