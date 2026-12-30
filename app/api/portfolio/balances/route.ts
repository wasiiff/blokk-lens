import { NextRequest, NextResponse } from 'next/server'
import { clientIp, withinLimit } from '@/lib/rate-limit'
import { getMarketCoins } from '@/services/coingecko'

// The configured endpoint goes first, then a public one, because free endpoints shut down without notice.
const EVM_CHAINS = [
  { key: 'ethereum', id: 1, name: 'Ethereum', symbol: 'ETH', coingeckoId: 'ethereum', rpcUrls: [process.env.ETHEREUM_RPC_URL, 'https://ethereum-rpc.publicnode.com'] },
  { key: 'polygon', id: 137, name: 'Polygon', symbol: 'POL', coingeckoId: 'polygon-ecosystem-token', rpcUrls: [process.env.POLYGON_RPC_URL, 'https://polygon-bor-rpc.publicnode.com'] },
  { key: 'bsc', id: 56, name: 'BNB Chain', symbol: 'BNB', coingeckoId: 'binancecoin', rpcUrls: [process.env.BSC_RPC_URL, 'https://bsc-dataseed.binance.org'] },
  { key: 'arbitrum', id: 42161, name: 'Arbitrum', symbol: 'ETH', coingeckoId: 'ethereum', rpcUrls: [process.env.ARBITRUM_RPC_URL, 'https://arb1.arbitrum.io/rpc'] },
  { key: 'optimism', id: 10, name: 'Optimism', symbol: 'ETH', coingeckoId: 'ethereum', rpcUrls: [process.env.OPTIMISM_RPC_URL, 'https://mainnet.optimism.io'] },
  { key: 'base', id: 8453, name: 'Base', symbol: 'ETH', coingeckoId: 'ethereum', rpcUrls: [process.env.BASE_RPC_URL, 'https://mainnet.base.org'] },
  { key: 'avalanche', id: 43114, name: 'Avalanche', symbol: 'AVAX', coingeckoId: 'avalanche-2', rpcUrls: [process.env.AVALANCHE_RPC_URL, 'https://api.avax.network/ext/bc/C/rpc'] },
  { key: 'fantom', id: 250, name: 'Fantom', symbol: 'FTM', coingeckoId: 'fantom', rpcUrls: [process.env.FANTOM_RPC_URL, 'https://rpcapi.fantom.network'] },
]
type Chain = (typeof EVM_CHAINS)[number]

const RPC_TIMEOUT_MS = 6000
const BALANCE_OF = '0x70a08231'

// Popular ERC-20 tokens to check
const POPULAR_TOKENS: Record<string, Array<{ address: string; symbol: string; decimals: number; coingeckoId: string }>> = {
  ethereum: [
    { address: '0xdac17f958d2ee523a2206206994597c13d831ec7', symbol: 'USDT', decimals: 6, coingeckoId: 'tether' },
    { address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', symbol: 'USDC', decimals: 6, coingeckoId: 'usd-coin' },
    { address: '0x6b175474e89094c44da98b954eedeac495271d0f', symbol: 'DAI', decimals: 18, coingeckoId: 'dai' },
    { address: '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599', symbol: 'WBTC', decimals: 8, coingeckoId: 'wrapped-bitcoin' },
    { address: '0x514910771af9ca656af840dff83e8264ecf986ca', symbol: 'LINK', decimals: 18, coingeckoId: 'chainlink' },
    { address: '0x7d1afa7b718fb893db30a3abc0cfc608aacfebb0', symbol: 'MATIC', decimals: 18, coingeckoId: 'matic-network' },
    { address: '0x1f9840a85d5af5bf1d1762f925bdaddc4201f984', symbol: 'UNI', decimals: 18, coingeckoId: 'uniswap' },
    { address: '0x7fc66500c84a76ad7e9c93437bfc5ac33e2ddae9', symbol: 'AAVE', decimals: 18, coingeckoId: 'aave' },
  ],
  polygon: [
    { address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', symbol: 'USDC', decimals: 6, coingeckoId: 'usd-coin' },
    { address: '0xc2132d05d31c914a87c6611c10748aeb04b58e8f', symbol: 'USDT', decimals: 6, coingeckoId: 'tether' },
    { address: '0x2791bca1f2de4661ed88a30c99a7a9449aa84174', symbol: 'USDC.e', decimals: 6, coingeckoId: 'usd-coin' },
    { address: '0x8f3cf7ad23cd3cadbd9735aff958023239c6a063', symbol: 'DAI', decimals: 18, coingeckoId: 'dai' },
    { address: '0x1bfd67037b42cf73acf2047067bd4f2c47d9bfd6', symbol: 'WBTC', decimals: 8, coingeckoId: 'wrapped-bitcoin' },
    { address: '0x53e0bca35ec356bd5dddfebbd1fc0fd03fabad39', symbol: 'LINK', decimals: 18, coingeckoId: 'chainlink' },
  ],
  bsc: [
    { address: '0x55d398326f99059ff775485246999027b3197955', symbol: 'USDT', decimals: 18, coingeckoId: 'tether' },
    { address: '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d', symbol: 'USDC', decimals: 18, coingeckoId: 'usd-coin' },
    { address: '0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3', symbol: 'DAI', decimals: 18, coingeckoId: 'dai' },
    { address: '0x7130d2a12b9bcbfae4f2634d864a1ee1ce3ead9c', symbol: 'BTCB', decimals: 18, coingeckoId: 'binance-bitcoin' },
    { address: '0x2170ed0880ac9a755fd29b2688956bd959f933f8', symbol: 'ETH', decimals: 18, coingeckoId: 'ethereum' },
  ],
  arbitrum: [
    { address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', symbol: 'USDC', decimals: 6, coingeckoId: 'usd-coin' },
    { address: '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9', symbol: 'USDT', decimals: 6, coingeckoId: 'tether' },
    { address: '0xff970a61a04b1ca14834a43f5de4533ebddb5cc8', symbol: 'USDC.e', decimals: 6, coingeckoId: 'usd-coin' },
    { address: '0xda10009cbd5d07dd0cecc66161fc93d7c9000da1', symbol: 'DAI', decimals: 18, coingeckoId: 'dai' },
    { address: '0x2f2a2543b76a4166549f7aab2e75bef0aefc5b0f', symbol: 'WBTC', decimals: 8, coingeckoId: 'wrapped-bitcoin' },
  ],
  optimism: [
    { address: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', symbol: 'USDC', decimals: 6, coingeckoId: 'usd-coin' },
    { address: '0x94b008aa00579c1307b0ef2c499ad98a8ce58e58', symbol: 'USDT', decimals: 6, coingeckoId: 'tether' },
    { address: '0x7f5c764cbc14f9669b88837ca1490cca17c31607', symbol: 'USDC.e', decimals: 6, coingeckoId: 'usd-coin' },
    { address: '0xda10009cbd5d07dd0cecc66161fc93d7c9000da1', symbol: 'DAI', decimals: 18, coingeckoId: 'dai' },
  ],
  base: [
    { address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', symbol: 'USDC', decimals: 6, coingeckoId: 'usd-coin' },
    { address: '0x50c5725949a6f0c72e6c4a641f24049a917db0cb', symbol: 'DAI', decimals: 18, coingeckoId: 'dai' },
  ],
}

type Token = (typeof POPULAR_TOKENS)[string][number]

/** Native and token balances as hex, in one batched request. Throws if the endpoint gives no usable answer. */
async function readBalances(rpcUrl: string, address: string, tokens: Token[]): Promise<string[]> {
  const data = BALANCE_OF + address.slice(2).padStart(64, '0')
  const calls = [
    { method: 'eth_getBalance', params: [address, 'latest'] },
    ...tokens.map((token) => ({ method: 'eth_call', params: [{ to: token.address, data }, 'latest'] })),
  ]
  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(calls.map((call, id) => ({ jsonrpc: '2.0', id, ...call }))),
    signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const answers = (await response.json()) as { id: number; result?: string }[]
  if (!Array.isArray(answers)) throw new Error('Batch request refused')
  return calls.map((_, id) => {
    const result = answers.find((answer) => answer.id === id)?.result
    if (!result || !/^0x[0-9a-f]+$/i.test(result)) throw new Error(`No balance for call ${id}`)
    return result
  })
}

async function fetchChain(chain: Chain, address: string) {
  const tokens = POPULAR_TOKENS[chain.key] ?? []
  const assets = [
    { symbol: chain.symbol, decimals: 18, coingeckoId: chain.coingeckoId, type: 'native', tokenAddress: null },
    ...tokens.map(({ address: tokenAddress, ...token }) => ({ ...token, type: 'token', tokenAddress })),
  ]

  let lastError: unknown
  for (const rpcUrl of new Set(chain.rpcUrls.filter((url): url is string => !!url))) {
    try {
      const balances = await readBalances(rpcUrl, address, tokens)
      return assets
        .map(({ decimals, ...asset }, i) => ({
          chain: chain.key,
          chainId: chain.id,
          chainName: chain.name,
          ...asset,
          balance: Number(BigInt(balances[i])) / 10 ** decimals,
        }))
        .filter((asset) => asset.balance > 0)
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

export async function GET(request: NextRequest) {
  const walletAddress = request.nextUrl.searchParams.get('address')
  if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
    return NextResponse.json({ error: 'A valid wallet address is required' }, { status: 400 })
  }

  try {
    // Every request fans out to eight networks. If the counter itself is down, let the reader through.
    const allowed = await withinLimit(`portfolio:${clientIp(request.headers)}`, 60, 10 * 60).catch(() => true)
    if (!allowed) {
      return NextResponse.json({ error: 'Too many refreshes. Wait a few minutes and try again.' }, { status: 429 })
    }

    const results = await Promise.allSettled(EVM_CHAINS.map((chain) => fetchChain(chain, walletAddress)))
    const balances = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
    const failedChains = EVM_CHAINS.filter((_, i) => results[i].status === 'rejected').map((chain) => chain.name)
    if (failedChains.length > 0) console.error('Portfolio chains failed:', failedChains.join(', '))
    if (failedChains.length === EVM_CHAINS.length) throw new Error('No network answered')

    const ids = [...new Set(balances.map((item) => item.coingeckoId))]
    const coins: { id: string; current_price: number | null; price_change_percentage_24h: number | null; image: string }[] = ids.length ? await getMarketCoins({ ids, per_page: 250 }) : []
    const byId = new Map(coins.map((coin) => [coin.id, coin]))

    const priced = balances
      .map((item) => {
        const coin = byId.get(item.coingeckoId)
        // Null, not 0, so the page can say a token has no price.
        const price = coin?.current_price ?? null
        return { ...item, price, change24h: coin?.price_change_percentage_24h ?? null, value: item.balance * (price ?? 0), image: coin?.image ?? '' }
      })
      .sort((a, b) => b.value - a.value)

    return NextResponse.json({
      walletAddress,
      totalValue: priced.reduce((sum, item) => sum + item.value, 0),
      balances: priced,
      /** Networks missing from the total, so the page can say it is incomplete. */
      failedChains,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('Portfolio API error:', error)
    return NextResponse.json({ error: 'Balances or prices didn’t load. Try again in a moment.' }, { status: 502 })
  }
}
