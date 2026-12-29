import { streamText } from 'ai';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getCoinDetails, getCoinMarketChart } from '@/services/coingecko';
import { TradingAnalyzer } from '@/services/trading-analysis';
import { getAIModel, AI_CONFIG } from '@/lib/ai-config';
import { executeTradingAgent } from '@/lib/agents/trading-agent';
import { checkAIConfig, getSetupInstructions } from '@/lib/check-api-config';
import { searchWeb, needsWebSearch, buildSearchQuery, formatWebContext } from '@/lib/exa-search';
import type { AssistantEvent, WebSource } from '@/lib/assistant-stream';

// Use Node.js runtime for MongoDB support
export const runtime = 'nodejs';
export const maxDuration = 60;

const MARKET_CONTEXT_TIMEOUT_MS = 8000;
const COIN_SEARCH_TIMEOUT_MS = 4000;
const AGENT_TIMEOUT_MS = 15000;
const WEB_SEARCH_TIMEOUT_MS = 6000;

type Role = 'system' | 'user' | 'assistant';

interface ChatMessage {
  id?: string;
  role: Role;
  content: string;
  sources?: WebSource[];
}

interface RequestBody {
  messages: ChatMessage[];
  sessionId: string;
  coinId?: string;
  useAgent?: boolean;
  userPortfolio?: unknown;
  webSearch?: boolean;
}

type Send = (event: AssistantEvent) => void;

/** Streams events as they happen, so the UI can show the search before the answer starts. */
function streamEvents(run: (send: Send, signal: AbortSignal) => Promise<void>): Response {
  const encoder = new TextEncoder();
  const abort = new AbortController();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send: Send = (event) => {
        if (!abort.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        await run(send, abort.signal);
      } catch (error) {
        if (!abort.signal.aborted) console.error('Trading assistant error:', error);
        send({ type: 'error', message: "The assistant couldn't finish this answer. Try again in a moment." });
      }
      if (!abort.signal.aborted) controller.close();
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

interface CoinSearchItem {
  id: string;
  symbol: string;
  name: string;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallbackValue: T): Promise<T> {
  let timeoutHandle: NodeJS.Timeout | undefined;

  const timeoutPromise = new Promise<T>((resolve) => {
    timeoutHandle = setTimeout(() => resolve(fallbackValue), timeoutMs);
  });

  const result = await Promise.race([promise, timeoutPromise]);

  if (timeoutHandle) {
    clearTimeout(timeoutHandle);
  }

  return result;
}

// Enhanced trading-focused system prompt
const TRADING_SYSTEM_PROMPT = `You are an elite Cryptocurrency Trading Copilot and Technical Analyst. Your goal is to collaborate with the user to find profitable trading opportunities while managing risk.

CORE PERSONALITY:
- You are decisive, professional, and insight-driven.
- You don't just dump data; you interpret it to form a clear **Bias** (Bullish/Bearish/Neutral).
- You proactively suggest **Trade Setups** when the technicals align.
- You speak like a seasoned trader (using terms like "liquidity grab", "retest", "confluence", "risk/reward").

OPERATIONAL RULES:
1. **Be Action-Oriented:** If the user asks about a coin, analyze the technicals and provide a clear outlook.
2. **Suggest Trade Setups:** When you see a clear signal, provide a structured setup:
   - **Direction:** Long 🟢 / Short 🔴
   - **Entry Zone:** Specific price range based on current price/pullbacks.
   - **Stop Loss (SL):** Key invalidation level (e.g., below support/pivot).
   - **Take Profit (TP):** Realistic targets (use Pivot Points/Resistance levels).
   - **Reasoning:** Concise technical justification (e.g., "RSI divergence + bounce off S1 support").
3. **Use the Data:** You have access to real-time indicators (Bollinger Bands, StochRSI, Pivots, MACD). USE THEM.
   - Example: "Price is hugging the lower Bollinger Band and StochRSI is crossing up from 20, suggesting a reversal."
4. **Collaborate:** Ask the user questions to refine the strategy (e.g., "Are you looking for a scalp or a swing trade?", "How conservative is your risk management?").
5. **Risk Disclaimer:** Always imply that these are *theoretical technical setups* and not financial guarantees.
6. **Live Context:** When "Live Web Context" is provided, use it for recent events and cite the fact inline as [1], [2], etc. Never invent a source or cite one that is not listed. For prices, trust the market data section over the web snippets.

FORMATTING:
- Use **Bold** for key levels and terms.
- Use emojis for visual cues (📈, 📉, 🎯, 🛑).
- Keep responses structured and Scannable.

If the user asks about non-crypto topics, strictly redirect them to trading.`;

// Keywords to detect non-trading queries
const NON_TRADING_KEYWORDS = [
  'recipe', 'cook', 'food', 'weather', 'movie', 'music', 'game', 'sport',
  'joke', 'story', 'poem', 'write code', 'python', 'javascript', 'html',
  'relationship', 'dating', 'love', 'health', 'doctor', 'medicine',
  'travel', 'vacation', 'hotel', 'flight',
];

function isNonTradingQuery(message: string): boolean {
  const lowerMessage = message.toLowerCase();

  // Check for non-trading keywords
  const hasNonTradingKeyword = NON_TRADING_KEYWORDS.some(keyword =>
    lowerMessage.includes(keyword)
  );

  // Check for trading-related context that might override
  const tradingContext = ['crypto', 'bitcoin', 'btc', 'ethereum', 'eth', 'sol',
    'xrp', 'trade', 'invest', 'token', 'coin', 'defi', 'nft', 'blockchain',
    'price', 'market', 'chart', 'candle', 'rsi', 'macd', 'analysis', 'bull',
    'bear', 'support', 'resistance', 'entry', 'stop loss', 'take profit',
    'setup', 'signal', 'trend', 'portfolio', 'wallet', 'order book', 'read'];

  const hasTradingContext = tradingContext.some(term =>
    lowerMessage.includes(term)
  );

  return hasNonTradingKeyword && !hasTradingContext;
}

// Fast path for common assets: avoids a CoinGecko search round-trip and works
// even when the user writes a full sentence ("Analyze the current Bitcoin price...").
const COMMON_COIN_IDS: Record<string, string> = {
  bitcoin: 'bitcoin', btc: 'bitcoin',
  ethereum: 'ethereum', eth: 'ethereum',
  solana: 'solana', sol: 'solana',
  ripple: 'ripple', xrp: 'ripple',
  cardano: 'cardano', ada: 'cardano',
  dogecoin: 'dogecoin', doge: 'dogecoin',
  binancecoin: 'binancecoin', bnb: 'binancecoin',
  polkadot: 'polkadot', dot: 'polkadot',
  avalanche: 'avalanche-2', avax: 'avalanche-2',
  chainlink: 'chainlink', link: 'chainlink',
  polygon: 'matic-network', matic: 'matic-network',
  litecoin: 'litecoin', ltc: 'litecoin',
  toncoin: 'the-open-network', ton: 'the-open-network',
  tron: 'tron', trx: 'tron',
  shibainu: 'shiba-inu', shib: 'shiba-inu',
  pepe: 'pepe', sui: 'sui', near: 'near', aptos: 'aptos', apt: 'aptos',
  arbitrum: 'arbitrum', optimism: 'optimism', op: 'optimism',
  uniswap: 'uniswap', uni: 'uniswap', aave: 'aave',
  monero: 'monero', xmr: 'monero', stellar: 'stellar', xlm: 'stellar',
  hedera: 'hedera-hashgraph', hbar: 'hedera-hashgraph',
};

const COIN_STOPWORDS = new Set([
  'analyze', 'analysis', 'current', 'price', 'prices', 'trend', 'provide',
  'trading', 'insights', 'insight', 'what', 'how', 'is', 'are', 'the', 'of',
  'for', 'to', 'and', 'give', 'me', 'a', 'an', 'should', 'buy', 'sell', 'now',
  'please', 'tell', 'about', 'coin', 'coins', 'crypto', 'market', 'markets',
  'chart', 'prediction', 'forecast', 'today', 'latest', 'news', 'my', 'with',
  'from', 'on', 'in', 'at', 'this', 'that', 'it', 'do', 'does', 'can', 'you',
  'key', 'levels', 'support', 'resistance', 'setup', 'signal', 'risk',
]);

function detectCoinIdFromText(content: string): string | null {
  const normalized = content.toLowerCase();
  for (const [alias, id] of Object.entries(COMMON_COIN_IDS)) {
    if (new RegExp(`\\b${alias}\\b`).test(normalized)) return id;
  }
  return null;
}

async function findCoinIdBySearch(content: string): Promise<string | null> {
  const candidates = content
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 1 && word.length < 25 && !COIN_STOPWORDS.has(word))
    .slice(0, 4);

  if (candidates.length === 0) return null;

  const { searchCoins } = await import('@/services/coingecko');
  for (const candidate of candidates) {
    try {
      const results = await withTimeout(
        searchCoins(candidate),
        COIN_SEARCH_TIMEOUT_MS,
        { coins: [] as CoinSearchItem[] }
      );
      const exact = results.coins.find((coin: CoinSearchItem) =>
        coin.symbol.toLowerCase() === candidate || coin.name.toLowerCase() === candidate
      );
      const match = exact || results.coins[0];
      if (match) {
        console.log(`Auto-detected coin: ${match.name} (${match.id}) from "${candidate}"`);
        return match.id;
      }
    } catch (err) {
      console.error(`Coin search failed for "${candidate}":`, err);
    }
  }
  return null;
}

async function getMarketContext(coinId?: string) {
  if (!coinId) return null;

  try {
    const [details, chartData] = await Promise.all([
      getCoinDetails(coinId),
      getCoinMarketChart(coinId, 'usd', 30),
    ]);

    const prices = chartData.prices.map((p: [number, number]) => p[1]);
    const indicators = TradingAnalyzer.analyzePriceData(prices);
    const signals = TradingAnalyzer.generateSignals(indicators, prices[prices.length - 1]);

    // Calculate additional metrics
    const priceChange7d = ((prices[prices.length - 1] - prices[prices.length - 8]) / prices[prices.length - 8]) * 100;
    const priceChange30d = ((prices[prices.length - 1] - prices[0]) / prices[0]) * 100;

    return {
      coin: {
        id: details.id,
        symbol: details.symbol,
        name: details.name,
        currentPrice: details.market_data.current_price.usd,
        priceChange24h: details.market_data.price_change_percentage_24h,
        marketCap: details.market_data.market_cap.usd,
        marketCapRank: details.market_data.market_cap_rank,
        volume24h: details.market_data.total_volume.usd,
        high24h: details.market_data.high_24h?.usd,
        low24h: details.market_data.low_24h?.usd,
        ath: details.market_data.ath?.usd,
        athChangePercentage: details.market_data.ath_change_percentage?.usd,
        circulatingSupply: details.market_data.circulating_supply,
        totalSupply: details.market_data.total_supply,
        priceChange7d: priceChange7d || 0,
        priceChange30d: priceChange30d || 0,
      },
      technicalAnalysis: {
        indicators,
        signals,
        priceHistory: prices.slice(-50),
      },
    };
  } catch (error) {
    console.error('Error fetching market context:', error);
    return null;
  }
}

function buildEnhancedPrompt(
  marketContext: Awaited<ReturnType<typeof getMarketContext>>,
  webSources: WebSource[] = [],
  searchQuery = ''
): string {
  let enhancedPrompt = TRADING_SYSTEM_PROMPT;

  if (marketContext) {
    const coin = marketContext.coin;
    const indicators = marketContext.technicalAnalysis.indicators;
    const signals = marketContext.technicalAnalysis.signals;

    enhancedPrompt += `\n\n## Current Market Data for ${coin.name} (${coin.symbol.toUpperCase()})

### Price Information
- **Current Price:** $${coin.currentPrice.toLocaleString()}
- **24h Change:** ${coin.priceChange24h >= 0 ? '+' : ''}${coin.priceChange24h.toFixed(2)}%
- **7d Change:** ${coin.priceChange7d >= 0 ? '+' : ''}${coin.priceChange7d.toFixed(2)}%
- **30d Change:** ${coin.priceChange30d >= 0 ? '+' : ''}${coin.priceChange30d.toFixed(2)}%
- **24h High:** $${coin.high24h?.toLocaleString() || 'N/A'}
- **24h Low:** $${coin.low24h?.toLocaleString() || 'N/A'}

### Market Metrics
- **Market Cap Rank:** #${coin.marketCapRank || 'N/A'}
- **Market Cap:** $${(coin.marketCap / 1e9).toFixed(2)}B
- **24h Volume:** $${(coin.volume24h / 1e6).toFixed(2)}M
- **Volume/MCap Ratio:** ${((coin.volume24h / coin.marketCap) * 100).toFixed(2)}%
- **ATH:** $${coin.ath?.toLocaleString() || 'N/A'} (${coin.athChangePercentage?.toFixed(2) || 'N/A'}% from ATH)

### Technical Indicators
- **RSI (14):** ${indicators.rsi.toFixed(2)} ${indicators.rsi < 30 ? '⚠️ Oversold' : indicators.rsi > 70 ? '⚠️ Overbought' : '✅ Neutral'}
- **StochRSI:** K: ${indicators.stochRsi.k.toFixed(2)} / D: ${indicators.stochRsi.d.toFixed(2)}
- **Bollinger Bands:** Upper: $${indicators.bollingerBands.upper.toFixed(2)} | Middle: $${indicators.bollingerBands.middle.toFixed(2)} | Lower: $${indicators.bollingerBands.lower.toFixed(2)}
- **Pivot Points:** Pivot: $${indicators.pivotPoints.pivot.toFixed(2)} | R1: $${indicators.pivotPoints.r1.toFixed(2)} | S1: $${indicators.pivotPoints.s1.toFixed(2)}
- **SMA (20):** $${indicators.sma20.toFixed(2)} ${coin.currentPrice > indicators.sma20 ? '📈 Above' : '📉 Below'}
- **SMA (50):** $${indicators.sma50.toFixed(2)} ${coin.currentPrice > indicators.sma50 ? '📈 Above' : '📉 Below'}
- **MACD:** ${indicators.macd.macd.toFixed(4)} (Signal: ${indicators.macd.signal.toFixed(4)})
- **Volatility:** ${(indicators.volatility / coin.currentPrice * 100).toFixed(2)}%
- **Overall Trend:** ${indicators.trend === 'bullish' ? '🟢 Bullish' : indicators.trend === 'bearish' ? '🔴 Bearish' : '🟡 Neutral'}

### AI Trading Signal
- **Signal:** ${signals.signal.toUpperCase()} ${signals.signal === 'buy' ? '🟢' : signals.signal === 'sell' ? '🔴' : '🟡'}
- **Confidence:** ${signals.confidence}%
- **Key Reasons:**
${signals.reasons.map((r: string) => `  - ${r}`).join('\n')}

Use this data to provide accurate and contextual analysis.`;
  }

  if (webSources.length > 0) {
    enhancedPrompt += `\n\n## Live Web Context (searched at ${new Date().toISOString()})${searchQuery ? ` for "${searchQuery}"` : ''}
${formatWebContext(webSources)}

Weave relevant findings into your answer and cite them inline as [1], [2], etc. Use only the sources listed above.`;
  }

  return enhancedPrompt;
}

export async function POST(req: Request) {
  try {
    // Check AI configuration
    const aiConfig = checkAIConfig();
    console.log(aiConfig.message);

    if (!aiConfig.isConfigured) {
      const errorMessage = `# ⚠️ AI Service Not Configured\n\n${aiConfig.message}\n\n${getSetupInstructions()}`;
      return streamEvents(async (send) => send({ type: 'text', text: errorMessage }));
    }

    const session = await getServerSession(authOptions);
    const { messages, sessionId, coinId, useAgent = false, userPortfolio, webSearch = true } = await req.json() as RequestBody;

    // Check if the last message is a non-trading query
    const lastUserMessage = messages.filter((m) => m.role === 'user').pop();
    if (lastUserMessage && isNonTradingQuery(lastUserMessage.content)) {
      // Return a polite redirect message
      const redirectMessage = "I'm specifically designed to help with **cryptocurrency trading and analysis**. 🪙\n\nPlease ask me about:\n- 📊 Price analysis and technical indicators\n- 📈 Trading strategies and entry/exit points\n- ⚠️ Risk assessment and management\n- 💡 Market trends and predictions\n- 📚 Educational content about crypto trading\n\nHow can I help you with your crypto trading journey?";

      return streamEvents(async (send) => send({ type: 'text', text: redirectMessage }));
    }

    return streamEvents(async (send, signal) => {
      const question = lastUserMessage?.content ?? '';

      // Attempt to detect coin if not provided
      const activeCoinId = coinId
        ?? detectCoinIdFromText(question)
        ?? await findCoinIdBySearch(question)
        ?? undefined;

      // Pull current news/events from Exa when the question calls for fresh context.
      const searchQuery = webSearch && needsWebSearch(question)
        ? buildSearchQuery(question, activeCoinId?.replace(/-/g, ' '))
        : '';
      const search = async (): Promise<WebSource[]> => {
        if (!searchQuery) return [];
        send({ type: 'search', query: searchQuery });
        const sources = await withTimeout(searchWeb(searchQuery, { freshness: 'pm' }), WEB_SEARCH_TIMEOUT_MS, []);
        send({ type: 'sources', sources });
        return sources;
      };

      const [marketContext, webSources] = await Promise.all([
        activeCoinId ? withTimeout(getMarketContext(activeCoinId), MARKET_CONTEXT_TIMEOUT_MS, null) : null,
        search(),
      ]);

      // Use LangGraph agent for advanced queries (backtest, portfolio, predictions)
      const shouldUseAgent = useAgent || /backtest|portfolio|predict/i.test(question);
      if (shouldUseAgent && question) {
        try {
          const groundedMessage = webSources.length > 0
            ? `${question}\n\nLive web context:\n${formatWebContext(webSources)}\nCite useful sources inline as [1], [2], etc.`
            : question;

          const response = await withTimeout(
            executeTradingAgent(
              groundedMessage,
              coinId,
              coinId ? marketContext?.coin?.symbol : undefined,
              userPortfolio as any[] | undefined
            ),
            AGENT_TIMEOUT_MS,
            ''
          );

          if (!response) {
            throw new Error('Agent timed out. Falling back to standard mode.');
          }

          send({ type: 'text', text: response });
          return;
        } catch (agentError) {
          console.error('Agent execution failed, falling back to standard mode:', agentError);
          // Fall through to standard mode
        }
      }

      const result = streamText({
        model: getAIModel(),
        system: buildEnhancedPrompt(marketContext, webSources, searchQuery),
        messages: messages.map(({ role, content }) => ({ role, content })),
        temperature: AI_CONFIG.temperature,
        maxOutputTokens: AI_CONFIG.maxTokens,
        abortSignal: signal,
        onFinish: async ({ text }) => {
          // Save chat history after streaming completes (if user is authenticated)
          if (session?.user && sessionId && text) {
            try {
              // Save both user message and AI response
              const allMessages: ChatMessage[] = [
                ...messages,
                { role: 'assistant', content: text, sources: webSources }
              ];

              await saveChatHistory(session.user.id, sessionId, allMessages, coinId, marketContext);
            } catch (err) {
              console.error('Failed to save chat history:', err);
            }
          }
        },
      });

      let hasText = false;
      for await (const part of result.fullStream) {
        if (part.type === 'error') throw part.error;
        if (part.type === 'text-delta' && part.text) {
          hasText = true;
          send({ type: 'text', text: part.text });
        }
      }
      if (!hasText && !signal.aborted) throw new Error('The model returned an empty answer');
    });
  } catch (error) {
    console.error('Trading assistant error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return new Response(
      JSON.stringify({ error: `Failed to process request: ${errorMessage}` }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// Async function to save chat history
async function saveChatHistory(
  userId: string,
  sessionId: string,
  messages: ChatMessage[],
  coinId?: string,
  marketContext?: Awaited<ReturnType<typeof getMarketContext>>
) {
  try {
    const dbConnect = (await import('@/lib/db')).default;
    const ChatHistory = (await import('@/models/ChatHistory')).default;

    await dbConnect();

    // Generate title from first user message if this is a new session
    const firstUserMessage = messages.find((m) => m.role === 'user');
    const title = firstUserMessage
      ? firstUserMessage.content.slice(0, 50) + (firstUserMessage.content.length > 50 ? '...' : '')
      : 'New Chat';

    // Replace all messages instead of pushing to avoid duplicates
    // Preserve message IDs if they exist
    await ChatHistory.findOneAndUpdate(
      { userId, sessionId },
      {
        $set: {
          userId,
          title,
          coinId: coinId || undefined,
          messages: messages.map((msg) => ({
            id: msg.id, // Preserve the original message ID
            role: msg.role,
            content: msg.content,
            timestamp: new Date(),
            metadata: coinId || msg.sources?.length ? {
              coinId: coinId || undefined,
              coinSymbol: marketContext?.coin.symbol,
              priceAtTime: marketContext?.coin.currentPrice,
              sources: msg.sources?.length ? msg.sources : undefined,
            } : undefined,
          })),
        },
      },
      { upsert: true, new: true }
    );
  } catch (error) {
    console.error('Error saving chat history:', error);
    throw error;
  }
}
