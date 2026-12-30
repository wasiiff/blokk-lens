import { api } from "./api";
import {
  MarketCoin,
  TrendingResponse,
  CoinDetails,
  Favorite,
} from "@/types/types";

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
