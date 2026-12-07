"use client";

import { useState, useEffect, useRef, useCallback, memo } from 'react';
import { Button } from '@/components/ui/button';
import {
  TrendingUp,
  BarChart3,
  User,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  Target,
  Brain,
  Loader2,
  PieChart,
  Menu,
  X,
  MessageSquare,
  Trash2,
  Bitcoin,
  PanelLeftClose,
  PanelLeft,
  Github,
  ArrowUp,
  ArrowLeft,
  Plus,
  Globe2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import ChatMarkdown from './ChatMarkdown';
import { useSession } from 'next-auth/react';
import { Logo } from '@/components/ui/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { useSearchParams, useRouter } from 'next/navigation';

interface SuggestedPrompt {
  icon: React.ReactNode;
  title: string;
  prompt: string;
}

interface WebSource {
  title: string;
  url: string;
  snippet: string;
  publishedDate?: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  feedback?: 'up' | 'down' | null;
  sources?: WebSource[];
}

interface ChatSession {
  sessionId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: Message[];
}

interface StoredChatMessage {
  id?: string;
  _id?: string;
  role: 'user' | 'assistant';
  content: string;
  feedback?: 'up' | 'down' | null;
  metadata?: { sources?: WebSource[] };
}

const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  {
    icon: <Bitcoin className="w-5 h-5" />,
    title: "Bitcoin Analysis",
    prompt: "Analyze the current Bitcoin price trend and provide trading insights",
  },
  {
    icon: <BarChart3 className="w-5 h-5" />,
    title: "Technical Indicators",
    prompt: "Explain RSI, MACD, and Moving Averages for Ethereum",
  },
  {
    icon: <Target className="w-5 h-5" />,
    title: "Entry & Exit Points",
    prompt: "What are good entry and exit points for the top 10 cryptocurrencies?",
  },
  {
    icon: <Brain className="w-5 h-5" />,
    title: "Portfolio Strategy",
    prompt: "Suggest a balanced crypto portfolio for moderate risk tolerance",
  },
  {
    icon: <TrendingUp className="w-5 h-5" />,
    title: "Market Trends",
    prompt: "What are the current market trends and which coins show strong momentum?",
  },
  {
    icon: <PieChart className="w-5 h-5" />,
    title: "Risk Management",
    prompt: "How should I manage risk when trading volatile altcoins?",
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.5, staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.4, ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number] },
  },
};

function LiveSearchToggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      title={enabled ? 'Live web search is on' : 'Turn on live web search for recent news'}
      className={cn(
        "shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition-colors",
        enabled
          ? "border-primary/40 bg-primary/10 text-primary"
          : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
      )}
    >
      <Globe2 className="w-3.5 h-3.5" />
      <span>{enabled ? 'Live search' : 'Search off'}</span>
    </button>
  );
}

interface TradingAssistantRedesignedProps {
  coinId?: string;
  coinSymbol?: string;
  isEmbedded?: boolean;
  forceMobile?: boolean;
  onSessionIdChange?: (sessionId: string) => void;
}

function TradingAssistantRedesigned({ 
  coinId, 
  coinSymbol, 
  isEmbedded = false,
  forceMobile = false,
  onSessionIdChange
}: TradingAssistantRedesignedProps) {
  const { data: session } = useSession();
  const [sessionId, setSessionId] = useState(() => `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [webSearchEnabled, setWebSearchEnabled] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false); // Default to closed for mobile-first
  const [chatHistory, setChatHistory] = useState<ChatSession[]>([]);
  const searchParams = useSearchParams();
  const router = useRouter();
  const querySessionId = searchParams.get('sessionId');

  // Notify parent of session ID changes
  useEffect(() => {
    if (onSessionIdChange) {
      onSessionIdChange(sessionId);
    }
  }, [sessionId, onSessionIdChange]);

  // Handle responsive sidebar state
  useEffect(() => {
    const handleResize = () => {
      if (!forceMobile) {
        if (window.innerWidth >= 1024) {
          setSidebarOpen(true);
        } else {
          setSidebarOpen(false);
        }
      }
    };

    // Set initial state
    handleResize();

    // Cleanup not strictly needed as its a simple state set, 
    // but good practice if we want it to react to window resize
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [forceMobile]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const activeRequestIdRef = useRef<string | null>(null);
  const activeRequestSessionIdRef = useRef<string | null>(null);
  const currentSessionIdRef = useRef(sessionId);

  useEffect(() => {
    currentSessionIdRef.current = sessionId;
  }, [sessionId]);

  const cancelActiveRequest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    activeRequestIdRef.current = null;
    activeRequestSessionIdRef.current = null;
    setIsLoading(false);
  }, []);

  const getReplySuggestions = useCallback((content: string): string[] => {
    const normalized = content.toLowerCase();
    const defaultSuggestions = [
      'Give me a concrete trade setup with entry, stop loss, and take profit.',
      'What invalidates this setup and where should I cut the trade?',
      'Convert this into a low-risk swing strategy for the next 3-7 days.',
    ];

    if (normalized.includes('bitcoin') || normalized.includes('btc')) {
      return [
        'Now analyze BTC on a higher timeframe and confirm the direction.',
        'Give me BTC key support/resistance levels for today.',
        'Create a BTC scalp setup with tight risk management.',
      ];
    }

    if (normalized.includes('ethereum') || normalized.includes('eth')) {
      return [
        'Now compare ETH strength vs BTC and suggest where momentum is better.',
        'Give me ETH intraday support/resistance and a short-term setup.',
        'What are the top ETH risk factors before entering now?',
      ];
    }

    if (coinSymbol) {
      return [
        `Give me a high-conviction ${coinSymbol.toUpperCase()} setup with R:R > 2.0.`,
        `What are the best entry zones for ${coinSymbol.toUpperCase()} if price pulls back?`,
        `Build a safer ${coinSymbol.toUpperCase()} plan with strict stop loss levels.`,
      ];
    }

    return defaultSuggestions;
  }, [coinSymbol]);

  const loadChatHistory = useCallback(async () => {
    if (!session?.user) return;
    
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/chat-history');
      if (res.ok) {
        const data = await res.json();
        setChatHistory(data);
      }
    } catch (error) {
      console.error('Failed to load chat history:', error);
    } finally {
      setLoadingHistory(false);
    }
  }, [session]);

  useEffect(() => {
    if (session?.user) {
      loadChatHistory();
    }
  }, [session, loadChatHistory]);

  // Handle sessionId from query params
  useEffect(() => {
    if (querySessionId && session?.user) {
      loadChatSession(querySessionId);
    }
  }, [querySessionId, session]);

  const loadChatSession = async (sid: string) => {
    cancelActiveRequest();

    try {
      const res = await fetch(`/api/chat-history?sessionId=${sid}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.messages) {
          const loadedMessages = (data.messages as StoredChatMessage[]).map((msg, idx: number) => ({
            id: msg.id || msg._id || `${msg.role}-${sid}-${idx}`,
            role: msg.role,
            content: msg.content,
            feedback: msg.feedback,
            sources: msg.metadata?.sources,
          }));
          setMessages(loadedMessages);
          setSessionId(sid);
        }
      }
    } catch (error) {
      console.error('Failed to load chat session:', error);
    }
  };

  const deleteChatSession = async (sid: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    try {
      const res = await fetch(`/api/chat-history?sessionId=${sid}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setChatHistory(prev => prev.filter(chat => chat.sessionId !== sid));
        if (sid === sessionId) {
          startNewChat();
        }
      }
    } catch (error) {
      console.error('Failed to delete chat session:', error);
    }
  };

  const startNewChat = () => {
    cancelActiveRequest();

    const newSessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    setSessionId(newSessionId);
    setMessages([]);
    setInputValue('');
  };

  useEffect(() => {
    return () => {
      cancelActiveRequest();
    };
  }, [cancelActiveRequest]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleSuggestedPrompt = useCallback((prompt: string) => {
    setInputValue(prompt);
    inputRef.current?.focus();
  }, []);

  const handleCopy = useCallback(async (content: string, index: number) => {
    await navigator.clipboard.writeText(content);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  }, []);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 150) + 'px';
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const form = e.currentTarget.closest('form');
      form?.requestSubmit();
    }
  }, []);

  const sendMessage = useCallback(async (rawInput: string) => {
    const nextInput = rawInput.trim();
    if (!nextInput || isLoading) return;

    const requestSessionId = currentSessionIdRef.current;
    const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: nextInput,
    };

    const assistantId = `assistant-${Date.now()}`;

    const outgoingMessages = [...messages, userMessage];
    setMessages(prev => [...prev, userMessage, { id: assistantId, role: 'assistant', content: '' }]);
    setInputValue('');
    if (inputRef.current) inputRef.current.style.height = 'auto';
    setIsLoading(true);

    try {
      abortControllerRef.current = new AbortController();
      activeRequestIdRef.current = requestId;
      activeRequestSessionIdRef.current = requestSessionId;

      const response = await fetch('/api/trading-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: outgoingMessages,
          sessionId: requestSessionId,
          coinId,
          webSearch: webSearchEnabled,
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        let errorMsg = 'Failed to get response';
        try {
          const errorData = await response.json();
          errorMsg = errorData.error || errorData.message || errorMsg;
        } catch {
          errorMsg = response.statusText;
        }
        throw new Error(errorMsg);
      }

      let sources: WebSource[] = [];
      try {
        const encodedSources = response.headers.get('X-Web-Sources');
        if (encodedSources) {
          const parsed = JSON.parse(decodeURIComponent(encodedSources));
          if (Array.isArray(parsed)) sources = parsed;
        }
      } catch (parseError) {
        console.error('Failed to parse web sources:', parseError);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = '';

      if (reader) {
        while (true) {
          if (
            activeRequestIdRef.current !== requestId ||
            activeRequestSessionIdRef.current !== requestSessionId ||
            currentSessionIdRef.current !== requestSessionId
          ) {
            break;
          }

          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          assistantMessage += chunk;

          setMessages(prev => {
            const existing = prev.find(m => m.id === assistantId);
            if (existing) {
              return prev.map(m => m.id === assistantId ? { ...m, content: assistantMessage } : m);
            }
            return [...prev, { id: assistantId, role: 'assistant' as const, content: assistantMessage }];
          });
        }
      }

      if (
        sources.length > 0 &&
        activeRequestIdRef.current === requestId &&
        currentSessionIdRef.current === requestSessionId
      ) {
        setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, sources } : m));
      }

      if (
        session?.user &&
        activeRequestIdRef.current === requestId &&
        currentSessionIdRef.current === requestSessionId
      ) {
        setTimeout(() => {
          loadChatHistory();
        }, 500);
      }
    } catch (error) {
      if (
        error instanceof Error &&
        error.name !== 'AbortError' &&
        activeRequestIdRef.current === requestId &&
        currentSessionIdRef.current === requestSessionId
      ) {
        console.error('Error:', error);
        setMessages(prev => prev.map(message =>
          message.id === assistantId
            ? { ...message, content: 'Sorry, I encountered an error. Please try again.' }
            : message
        ));
      }
    } finally {
      if (activeRequestIdRef.current === requestId) {
        setIsLoading(false);
        activeRequestIdRef.current = null;
        activeRequestSessionIdRef.current = null;
        abortControllerRef.current = null;
      }
    }
  }, [coinId, isLoading, loadChatHistory, messages, session, webSearchEnabled]);

  const handleFormSubmit = useCallback(async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await sendMessage(inputValue);
  }, [inputValue, sendMessage]);

  const handleFeedback = useCallback((messageId: string, feedback: 'up' | 'down') => {
    setMessages(prev => prev.map(m => 
      m.id === messageId ? { ...m, feedback: m.feedback === feedback ? null : feedback } : m
    ));
  }, []);

  const showWelcome = messages.length === 0;

  return (
    <div className={cn(
      "flex bg-background overflow-hidden relative",
      isEmbedded ? "w-full h-full" : "fixed inset-0"
    )}>
      {/* Mobile Backdrop - show if mobile or forced mobile */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className={cn(
              "absolute inset-0 bg-black/60 backdrop-blur-sm z-40",
              !forceMobile && "lg:hidden"
            )}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <AnimatePresence mode="wait">
        {sidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className={cn(
              "absolute inset-y-0 left-0 z-50 h-full bg-card border-r border-dashed border-border flex flex-col overflow-hidden shadow-2xl",
              !forceMobile && "lg:relative lg:shadow-none"
            )}
          >
             <div className="w-64 flex flex-col h-full">
              {/* Header with logo and close button */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-dashed border-border">
          <div 
            className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
            onClick={() => router.push('/')}
          >
            <div className="w-6 h-6 flex items-center justify-center">
              <Logo size="sm" className="w-full h-full text-primary" />
            </div>
            <div>
              <h1 className="text-sm font-bold">BlokkLens</h1>
            </div>
          </div>
          {/* Close button for mobile only */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden"
            title="Close sidebar"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* New Chat Button */}
        <div className="p-2.5 border-b border-dashed border-border">
          <Button
            onClick={startNewChat}
            className="w-full bg-primary/10 hover:bg-primary/20 text-foreground rounded-lg gap-2 justify-start text-sm font-medium h-9"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </Button>
        </div>

              {/* Chat History */}
        <div className="flex-1 overflow-y-auto px-2.5 py-2" data-lenis-prevent>
          <div className="text-xs font-medium text-muted-foreground/60 mb-2">
            RECENT CHATS
          </div>
                
                {loadingHistory ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="h-12 bg-muted rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : chatHistory.length > 0 ? (
                  <div className="space-y-0.5">
                    {chatHistory.map((chat) => (
                      <div
                        key={chat.sessionId}
                        className={cn(
                          "group relative flex items-start gap-2 p-2 rounded-lg hover:bg-muted cursor-pointer transition-colors",
                          chat.sessionId === sessionId && "bg-muted"
                        )}
                        onClick={() => loadChatSession(chat.sessionId)}
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{chat.title}</p>
                          <p className="text-xs text-muted-foreground/60">
                            {new Date(chat.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </p>
                        </div>
                        
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={(e) => deleteChatSession(chat.sessionId, e)}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <MessageSquare className="w-8 h-8 text-muted-foreground/50 mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">No chats yet</p>
                  </div>
                )}
              </div>

              {/* User Section */}
        <div className="p-2.5 border-t border-dashed border-border mt-auto">
          {session?.user ? (
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                <User className="w-3.5 h-3.5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium truncate">{session.user.name || session.user.email}</div>
              </div>
            </div>
          ) : (
            <Button 
              variant="outline"
              size="sm" 
              className="w-full text-sm bg-muted/50 hover:bg-muted"
              onClick={() => window.location.href = '/auth/login'}
            >
              Login
            </Button>
          )}
        </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsed Sidebar - Icon Only - Desktop Only - Hide if forceMobile or sidebar is open */}
      <AnimatePresence>
        {!sidebarOpen && !forceMobile && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 64, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            className="hidden lg:flex w-16 bg-card border-r border-dashed border-border flex-col items-center z-30"
          >
            {/* Logo area - matches expanded state height */}
            <div 
              className="h-14 flex items-center justify-center border-b border-dashed border-border w-full cursor-pointer hover:bg-primary/5 transition-colors"
              onClick={() => router.push('/')}
            >
              <Logo size="sm" className="w-6 h-6 text-primary" />
            </div>

            {/* New Chat Icon - matches expanded padding */}
            <div className="py-2.5 border-b border-dashed border-border w-full flex justify-center">
              <button
                onClick={startNewChat}
                className="w-9 h-9 rounded-lg hover:bg-primary/10 text-primary flex items-center justify-center transition-colors"
                title="New Chat"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Spacer for chat history */}
            <div className="flex-1 w-full" />

            {/* User Icon at Bottom - matches expanded padding */}
            <div className="p-2.5 border-t border-dashed border-border w-full flex justify-center">
              {session?.user ? (
                <div className="w-7 h-7 rounded-full flex items-center justify-center">
                  <User className="w-3.5 h-3.5 text-primary" />
                </div>
              ) : (
                <button
                  onClick={() => window.location.href = '/auth/login'}
                  className="w-7 h-7 rounded-full hover:bg-primary/10 flex items-center justify-center transition-colors"
                  title="Login"
                >
                  <User className="w-3.5 h-3.5 text-primary" />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="h-14 bg-card border-b border-dashed border-border flex items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.back()}
              title="Go back"
              className="text-foreground hover:bg-muted/50"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="w-px h-6 bg-border mx-1 hidden sm:block" />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              title={sidebarOpen ? "Close Sidebar" : "Open Sidebar"}
              className="text-foreground hover:bg-muted/50"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={sidebarOpen ? 'open' : 'closed'}
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 90, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {sidebarOpen ? (
                    <PanelLeftClose className="w-5 h-5 hidden lg:block" />
                  ) : (
                    <PanelLeft className="w-5 h-5 hidden lg:block" />
                  )}
                  {sidebarOpen ? (
                     <X className="w-5 h-5 lg:hidden" />
                  ) : (
                    <Menu className="w-5 h-5 lg:hidden" />
                  )}
                </motion.div>
              </AnimatePresence>
            </Button>
            <span 
              className="text-sm font-semibold cursor-pointer hover:text-primary transition-colors"
              onClick={() => router.push('/')}
            >
              BlokkLens AI
            </span>
          </div>
          
          <div className="flex items-center gap-2">
            <ThemeToggle />
            
            {/* Login button - visible on mobile/desktop appropriately */}
            {!session?.user && (
              <Button
                size="sm"
                className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg px-4 h-8 font-medium shadow-lg shadow-primary/20"
                onClick={() => window.location.href = '/auth/login'}
              >
                Login
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground hidden sm:flex"
              onClick={() => window.open('https://github.com/wasiiff', '_blank')}
              title="GitHub"
            >
              <Github className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground hidden sm:flex"
              onClick={() => window.open('https://x.com/wasif_bin_nasir', '_blank')}
              title="X (Twitter)"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
            </Button>
          </div>
        </div>
        
        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto relative" data-lenis-prevent>
          <div className="max-w-4xl mx-auto px-6 py-8">
            {showWelcome ? (
              /* Welcome Screen */
              <motion.div
                initial="hidden"
                animate="visible"
                variants={containerVariants}
                className="flex flex-col items-center justify-center min-h-[calc(100vh-240px)]"
              >
                <motion.div variants={itemVariants} className="text-center mb-6">
                  <div className="inline-flex items-center justify-center w-12 h-12 mb-4">
                    <Logo size="lg" className="w-8 h-8 text-primary" />
                  </div>
                  <h1 className="text-3xl md:text-4xl font-bold mb-3">
                    Trade Smarter with BlokkLens AI
                  </h1>
                  <p className="text-sm text-muted-foreground max-w-2xl mx-auto">
                    Your AI wingman for intelligent crypto trading insights
                  </p>
                </motion.div>

                <motion.div variants={itemVariants} className="w-full max-w-3xl">
                  <form onSubmit={handleFormSubmit} className="relative">
                    <div className="bg-card rounded-2xl border-2 border-dashed border-border p-3 shadow-sm hover:border-primary/50 transition-colors">
                      <div className="flex items-center gap-3">
                        <LiveSearchToggle
                          enabled={webSearchEnabled}
                          onToggle={() => setWebSearchEnabled(value => !value)}
                        />
                        <textarea
                          ref={inputRef}
                          value={inputValue}
                          onChange={handleInputChange}
                          onKeyDown={handleKeyDown}
                          placeholder="Ask me how to start a conversation..."
                          className="flex-1 bg-transparent placeholder:text-muted-foreground resize-none outline-none text-sm max-h-25"
                          rows={1}
                        />
                        <button
                          type="submit"
                          disabled={!inputValue.trim() || isLoading}
                          className="p-2 rounded-lg bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-primary-foreground transition-all shrink-0"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </form>
                </motion.div>

                {/* Suggested Actions */}
                <motion.div 
                  variants={containerVariants}
                  className="flex flex-wrap gap-2 mt-6 w-full max-w-3xl justify-center"
                >
                  {SUGGESTED_PROMPTS.map((prompt, index) => (
                    <motion.button
                      key={index}
                      variants={itemVariants}
                      onClick={() => handleSuggestedPrompt(prompt.prompt)}
                      className="group relative flex items-center gap-2 px-4 py-2 rounded-full bg-card border border-border hover:border-primary/50 hover:bg-muted transition-all text-xs font-medium"
                    >
                      <div className="text-primary">
                        {prompt.icon}
                      </div>
                      <span>{prompt.title}</span>
                    </motion.button>
                  ))}
                </motion.div>
              </motion.div>
            ) : (
              /* Conversation View */
              <>
                <AnimatePresence mode="popLayout">
                  {messages.map((message, index) => (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="mb-8"
                    >
                      {message.role === 'assistant' ? (
                        <>
                          <div className="group grid grid-cols-[32px_1fr] gap-3 items-start">
                            <div className="w-8 h-8 flex items-center justify-center mt-0.5 shrink-0">
                              <Logo size="sm" className="w-full h-full text-primary" />
                            </div>

                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">BlokkLens AI</span>
                                {(coinId || (message.sources && message.sources.length > 0)) && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                    Live data
                                  </span>
                                )}
                              </div>

                              <div className="h-5 mt-1">
                                {isLoading && index === messages.length - 1 && (
                                  <div className="inline-flex items-center gap-2 text-muted-foreground">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    <span className="text-xs">
                                      {webSearchEnabled ? 'Checking live sources & thinking...' : 'Thinking...'}
                                    </span>
                                  </div>
                                )}
                              </div>

                              <div className="prose prose-sm dark:prose-invert max-w-none mt-1 min-h-5">
                                <ChatMarkdown>{message.content}</ChatMarkdown>
                              </div>

                              {message.sources && message.sources.length > 0 && (
                                <div className="mt-3">
                                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground mb-1.5">
                                    <Globe2 className="w-3 h-3" />
                                    Sources
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {message.sources.map((source, sourceIndex) => (
                                      <a
                                        key={`${source.url}-${sourceIndex}`}
                                        href={source.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title={source.snippet}
                                        className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] hover:border-primary/40 hover:bg-muted transition-colors max-w-full"
                                      >
                                        <span className="font-semibold text-primary">[{sourceIndex + 1}]</span>
                                        <span className="truncate max-w-[180px]">{source.title}</span>
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {!isLoading && index === messages.length - 1 && (
                                <div className="flex flex-wrap gap-2 mt-4">
                                  {getReplySuggestions(message.content).map((suggestion) => (
                                    <button
                                      key={suggestion}
                                      type="button"
                                      onClick={() => sendMessage(suggestion)}
                                      className="text-xs px-3 py-1.5 rounded-full border border-border bg-muted/40 hover:bg-muted hover:border-primary/40 transition-colors"
                                    >
                                      {suggestion}
                                    </button>
                                  ))}
                                </div>
                              )}

                              <div className="flex items-center gap-2 mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 rounded-lg"
                                  onClick={() => handleCopy(message.content, index)}
                                >
                                  {copiedIndex === index ? (
                                    <Check className="w-4 h-4 text-emerald-500" />
                                  ) : (
                                    <Copy className="w-4 h-4" />
                                  )}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className={cn("h-8 w-8 rounded-lg", message.feedback === 'up' && "text-emerald-500")}
                                  onClick={() => handleFeedback(message.id, 'up')}
                                >
                                  <ThumbsUp className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className={cn("h-8 w-8 rounded-lg", message.feedback === 'down' && "text-rose-500")}
                                  onClick={() => handleFeedback(message.id, 'down')}
                                >
                                  <ThumbsDown className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-end">
                          <div className="flex items-center gap-3 mb-3">
                            <span className="text-sm font-medium">{session?.user?.name || 'You'}</span>
                            <div className="w-8 h-8 flex items-center justify-center">
                              <User className="w-4 h-4 text-primary" />
                            </div>
                          </div>
                          
                          <div className="bg-primary/5 border border-primary/20 rounded-2xl rounded-tr-sm px-5 py-3 max-w-[80%]">
                            <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>

                <div ref={messagesEndRef} />
              </>
            )}
          </div>
        </div>

        {/* Input Area - Only show when there are messages */}
        {!showWelcome && (
          <div className="p-4 bg-card border-t border-border">
            <div className="max-w-4xl mx-auto">
              <form onSubmit={handleFormSubmit}>
                <div className="bg-muted/30 rounded-2xl border-2 border-dashed border-border p-3 hover:border-primary/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <LiveSearchToggle
                      enabled={webSearchEnabled}
                      onToggle={() => setWebSearchEnabled(value => !value)}
                    />
                    <textarea
                      ref={inputRef}
                      value={inputValue}
                      onChange={handleInputChange}
                      onKeyDown={handleKeyDown}
                      placeholder="Ask for a setup, trend read, or risk plan..."
                      className="flex-1 bg-transparent placeholder:text-muted-foreground resize-none outline-none text-sm max-h-25"
                      rows={1}
                    />
                    <button
                      type="submit"
                      disabled={!inputValue.trim() || isLoading}
                      className="p-2 rounded-lg bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-primary-foreground transition-all shrink-0"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(TradingAssistantRedesigned);
