export interface Holding {
  chain: string
  chainId: number
  chainName: string
  symbol: string
  coingeckoId: string
  type: "native" | "token"
  tokenAddress: string | null
  balance: number
  /** Null when the price source has none. Such a holding counts as 0 in totals. */
  price: number | null
  change24h: number | null
  value: number
  image: string
}

export interface Portfolio {
  walletAddress: string
  totalValue: number
  balances: Holding[]
  timestamp: string
  failedChains: string[]
}

export const usd = (value: number) =>
  value > 0 && value < 0.01 ? "<$0.01" : value.toLocaleString("en-US", { style: "currency", currency: "USD" })
