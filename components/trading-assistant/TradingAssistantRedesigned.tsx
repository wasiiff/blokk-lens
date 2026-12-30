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
  RotateCcw,
  Square,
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
  Globe,
} from 'lucide-react';
import { cn, loginHref } from '@/lib/utils';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import AlertBell from '@/components/alerts/AlertBell';
import AssistantCards from './AssistantCards';
import ChatMarkdown from './ChatMarkdown';
import { WebSearch } from '@/components/ui/web-search';
import { readAssistantEvents, type WebSource } from '@/lib/assistant-stream';
import type { AssistantCard } from '@/lib/assistant-cards';
import { coinPrompts } from '@/lib/coin-prompts';
import { useSession } from 'next-auth/react';
import { Logo } from '@/components/ui/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAccount } from 'wagmi';

interface SuggestedPrompt {
  icon: React.ReactNode;
  title: string;
  prompt: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  feedback?: 'up' | 'down' | null;
  sources?: WebSource[];
  /** Set when this answer searched the web. */
  search?: { query: string; status: 'searching' | 'done' };
  /** What is being looked up, until the answer starts. */
  status?: string;
  cards?: AssistantCard[];
  /** Questions to ask next, written for this answer. */
  suggestions?: string[];
  /** Set when the answer failed; `content` then holds whatever arrived first. */
  error?: string;
  /** The session ended, so signing in is the way forward and not trying again. */
  signedOut?: boolean;
}

interface ChatSession {
  sessionId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: Message[];
}

interface StoredChatMessage {
  messageId?: string;
  _id?: string;
  role: 'user' | 'assistant';
  content: string;
  feedback?: 'up' | 'down' | null;
  metadata?: { sources?: WebSource[]; cards?: AssistantCard[] };
}

const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  {
    icon: <Bitcoin className="size-4" />,
    title: "Bitcoin Analysis",
    prompt: "Analyze the current Bitcoin price trend and provide trading insights",
  },
  {
    icon: <BarChart3 className="size-4" />,
    title: "Technical Indicators",
    prompt: "Explain RSI, MACD, and Moving Averages for Ethereum",
  },
  {
    icon: <Target className="size-4" />,
    title: "Oversold Coins",
    prompt: "Which large coins have an RSI under 30 and over $50M in daily volume?",
  },
  {
    icon: <Brain className="size-4" />,
    title: "Portfolio Strategy",
    prompt: "Suggest a balanced crypto portfolio for moderate risk tolerance",
  },
  {
    icon: <TrendingUp className="size-4" />,
    title: "Market Mood",
    prompt: "How is the market feeling? Check fear and greed, Bitcoin's share and stablecoin flows",
  },
  {
    icon: <PieChart className="size-4" />,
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

interface ComposerProps {
  value: string;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  placeholder: string;
  isLoading: boolean;
  searchEnabled: boolean;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onStop: () => void;
  onToggleSearch: () => void;
}

function Composer({ value, inputRef, placeholder, isLoading, searchEnabled, onChange, onKeyDown, onSubmit, onStop, onToggleSearch }: ComposerProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border bg-card p-2 text-left shadow-xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/25"
    >
      <textarea
        ref={inputRef}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label="Message BlokkLens AI"
        className="block max-h-[150px] min-h-10 w-full resize-none bg-transparent px-2.5 py-2 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
        rows={1}
      />
      <div className="mt-1 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleSearch}
          aria-pressed={searchEnabled}
          title={searchEnabled ? 'Questions about recent events search the web' : 'Answers use market data only'}
          className={cn(
            "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
            searchEnabled
              ? "border-primary/40 bg-primary/10 text-foreground"
              : "border-border text-muted-foreground hover:text-foreground"
          )}
        >
          <Globe className={cn("size-3.5", searchEnabled && "text-primary")} />
          {searchEnabled ? 'Web search on' : 'Web search off'}
        </button>
        {isLoading ? (
          <Button type="button" size="icon" variant="secondary" onClick={onStop} aria-label="Stop answering" className="rounded-xl">
            <Square className="size-3 fill-current" />
          </Button>
        ) : (
          <Button type="submit" size="icon" disabled={!value.trim()} aria-label="Send" className="rounded-xl">
            <ArrowUp />
          </Button>
        )}
      </div>
    </form>
  );
}

interface TradingAssistantRedesignedProps {
  coinId?: string;
  coinSymbol?: string;
  isEmbedded?: boolean;
  forceMobile?: boolean;
  /** A question asked from outside the chat; a new `id` sends it. */
  request?: { id: number; text?: string };
  onSessionIdChange?: (sessionId: string) => void;
}

function TradingAssistantRedesigned({ 
  coinId, 
  coinSymbol, 
  isEmbedded = false,
  forceMobile = false,
  request,
  onSessionIdChange
}: TradingAssistantRedesignedProps) {
  const { data: session } = useSession();
  const { address: walletAddress } = useAccount();
  const searchParams = useSearchParams();
  // A question from another page is filled in but never sent by itself: a link must not spend someone's quota.
  const [inputValue, setInputValue] = useState(() => (isEmbedded ? '' : (searchParams.get('q') ?? '').slice(0, 1000)));
  const [sessionId, setSessionId] = useState(() => `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [webSearchEnabled, setWebSearchEnabled] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false); // Default to closed for mobile-first
  const [chatHistory, setChatHistory] = useState<ChatSession[]>([]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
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
  const scrollRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);
  const lastScrollTopRef = useRef(0);
  const handledRequestRef = useRef(0);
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
            id: msg.messageId || msg._id || `${msg.role}-${sid}-${idx}`,
            role: msg.role,
            content: msg.content,
            feedback: msg.feedback,
            sources: msg.metadata?.sources,
            cards: msg.metadata?.cards,
          }));
          setMessages(loadedMessages);
          setSessionId(sid);
        }
      }
    } catch (error) {
      console.error('Failed to load chat session:', error);
    }
  };

  const deleteChatSession = async (sid: string) => {
    setConfirmingId(null);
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

  // Follow the answer as it streams, unless the reader has scrolled up.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el?.firstElementChild) return;
    const observer = new ResizeObserver(() => {
      if (isAtBottomRef.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el.firstElementChild);
    return () => observer.disconnect();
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

  const sendMessage = useCallback(async (rawInput: string, history: Message[] = messages) => {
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

    // Failed or stopped answers have nothing to send back to the model.
    const outgoingMessages = [...history, userMessage].filter(m => m.content || m.cards?.length);
    const updateAnswer = (change: (answer: Message) => Partial<Message>) =>
      setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, ...change(m) } : m));

    isAtBottomRef.current = true;
    setMessages([...history, userMessage, { id: assistantId, role: 'assistant', content: '' }]);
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
          answerId: assistantId,
          coinId,
          walletAddress,
          webSearch: webSearchEnabled,
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        updateAnswer(() => ({
          error: body?.error ?? 'The assistant is not available right now. Try again in a moment.',
          signedOut: response.status === 401,
        }));
        return;
      }

      if (!response.body) throw new Error('Empty response');

      for await (const event of readAssistantEvents(response.body)) {
        if (activeRequestIdRef.current !== requestId || currentSessionIdRef.current !== requestSessionId) break;

        if (event.type === 'status') {
          updateAnswer(() => ({ status: event.label }));
        } else if (event.type === 'card') {
          updateAnswer(m => ({ cards: [...(m.cards ?? []), event.card] }));
        } else if (event.type === 'done') {
          // The reader can move on while the suggestions are written.
          setIsLoading(false);
          if (session?.user) loadChatHistory();
        } else if (event.type === 'suggestions') {
          updateAnswer(() => ({ suggestions: event.questions }));
        } else if (event.type === 'search') {
          updateAnswer(() => ({ search: { query: event.query, status: 'searching' } }));
        } else if (event.type === 'sources') {
          updateAnswer(m => ({ sources: event.sources, search: m.search && { ...m.search, status: 'done' } }));
        } else if (event.type === 'text') {
          updateAnswer(m => ({ content: m.content + event.text }));
        } else {
          updateAnswer(() => ({ error: event.message }));
        }
      }
    } catch (error) {
      if (
        error instanceof Error &&
        error.name !== 'AbortError' &&
        activeRequestIdRef.current === requestId &&
        currentSessionIdRef.current === requestSessionId
      ) {
        console.error('Error:', error);
        updateAnswer(m => ({
          error: "The connection dropped before the answer finished. Check your network and try again.",
          search: m.search && { ...m.search, status: 'done' },
        }));
      }
    } finally {
      if (activeRequestIdRef.current === requestId) {
        setIsLoading(false);
        activeRequestIdRef.current = null;
        activeRequestSessionIdRef.current = null;
        abortControllerRef.current = null;
      }
    }
  }, [coinId, isLoading, loadChatHistory, messages, session, walletAddress, webSearchEnabled]);

  const handleFormSubmit = useCallback(async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await sendMessage(inputValue);
  }, [inputValue, sendMessage]);

  // Drop the failed exchange and ask the same question again.
  const retry = (index: number) => {
    const question = messages[index - 1];
    if (question) sendMessage(question.content, messages.slice(0, index - 1));
  };

  const stop = () => {
    cancelActiveRequest();
    inputRef.current?.focus();
    setMessages(prev => prev.map((m, i) =>
      i === prev.length - 1 ? { ...m, search: m.search && { ...m.search, status: 'done' }, error: m.content || m.cards?.length ? undefined : 'You stopped this answer.' } : m
    ));
  };

  // Send a question asked from the page the chat is docked on, or just get ready to type one.
  useEffect(() => {
    if (!request || request.id === handledRequestRef.current) return;
    const { id, text } = request;
    const timer = setTimeout(() => {
      handledRequestRef.current = id;
      if (!text) inputRef.current?.focus();
      else if (isLoading) setInputValue(text);
      else sendMessage(text);
    });
    return () => clearTimeout(timer);
  }, [request, isLoading, sendMessage]);

  const handleFeedback = useCallback(async (message: Message, value: 'up' | 'down') => {
    const setFeedback = (feedback: Message['feedback']) =>
      setMessages(prev => prev.map(m => m.id === message.id ? { ...m, feedback } : m));
    const feedback = message.feedback === value ? null : value;

    setFeedback(feedback);
    const saved = await fetch('/api/chat-history', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: currentSessionIdRef.current, messageId: message.id, feedback }),
    }).then(res => res.ok, () => false);
    if (!saved) setFeedback(message.feedback);
  }, []);

  const showWelcome = messages.length === 0;
  const composer = (
    <Composer
      value={inputValue}
      inputRef={inputRef}
      placeholder={coinSymbol ? `Ask about ${coinSymbol.toUpperCase()}…` : 'Ask about a coin, a setup or the news…'}
      isLoading={isLoading}
      searchEnabled={webSearchEnabled}
      onChange={handleInputChange}
      onKeyDown={handleKeyDown}
      onSubmit={handleFormSubmit}
      onStop={stop}
      onToggleSearch={() => setWebSearchEnabled(value => !value)}
    />
  );
  const suggestedPrompts: SuggestedPrompt[] = coinSymbol
    ? coinPrompts(coinSymbol).map(prompt => ({ icon: null, title: prompt, prompt }))
    : SUGGESTED_PROMPTS;

  return (
    <MotionConfig reducedMotion="user">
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
          <Link href="/" className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Logo size="sm" className="size-6" />
            <span className="text-sm font-bold">BlokkLens</span>
          </Link>
          {/* Close button for mobile only */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden"
            aria-label="Close chat history"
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
          <div className="text-xs font-medium text-muted-foreground mb-2">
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
                          "group flex items-center gap-1 rounded-lg pr-1 transition-colors hover:bg-muted",
                          chat.sessionId === sessionId && "bg-muted"
                        )}
                      >
                        <button
                          type="button"
                          aria-current={chat.sessionId === sessionId || undefined}
                          onClick={() => loadChatSession(chat.sessionId)}
                          className="min-w-0 flex-1 rounded-lg p-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="block truncate text-sm font-medium" title={chat.title}>{chat.title}</span>
                          <span className="block text-xs text-muted-foreground">
                            {new Date(chat.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                        </button>
                        {confirmingId === chat.sessionId ? (
                          <Button
                            variant="destructive"
                            size="sm"
                            autoFocus
                            onBlur={() => setConfirmingId(null)}
                            onClick={() => deleteChatSession(chat.sessionId)}
                          >
                            Delete
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete chat: ${chat.title}`}
                            className="text-muted-foreground transition-opacity pointer-fine:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                            onClick={() => setConfirmingId(chat.sessionId)}
                          >
                            <Trash2 />
                          </Button>
                        )}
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
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="w-3.5 h-3.5 text-primary" />
            </div>
            <div className="min-w-0 flex-1 truncate text-xs font-medium">{session?.user.name || session?.user.email}</div>
          </div>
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
            <Link
              href="/"
              aria-label="BlokkLens home"
              className="flex h-14 w-full items-center justify-center border-b border-dashed border-border outline-none transition-colors hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <Logo size="sm" className="size-6" />
            </Link>

            {/* New Chat Icon - matches expanded padding */}
            <div className="py-2.5 border-b border-dashed border-border w-full flex justify-center">
              <button
                onClick={startNewChat}
                className="w-9 h-9 rounded-lg hover:bg-primary/10 text-primary flex items-center justify-center transition-colors"
                title="New chat"
                aria-label="New chat"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Spacer for chat history */}
            <div className="flex-1 w-full" />

            {/* User Icon at Bottom - matches expanded padding */}
            <div className="p-2.5 border-t border-dashed border-border w-full flex justify-center">
              <User className="w-3.5 h-3.5 text-primary" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className={cn("shrink-0 bg-card border-b border-dashed border-border flex items-center justify-between", isEmbedded ? "h-11 px-2" : "h-14 px-4")}>
          <div className="flex items-center gap-2">
            {!isEmbedded && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => router.back()}
                  aria-label="Go back"
                  className="text-foreground hover:bg-muted/50"
                >
                  <ArrowLeft className="w-5 h-5" />
                </Button>
                <div className="w-px h-6 bg-border mx-1 hidden sm:block" />
              </>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label={sidebarOpen ? "Close chat history" : "Open chat history"}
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
            {!isEmbedded && (
              <Link href="/" className="rounded-md text-sm font-semibold outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring">
                BlokkLens AI
              </Link>
            )}
          </div>
          
          {isEmbedded ? (
            <Button variant="ghost" size="sm" onClick={startNewChat} disabled={showWelcome}>
              <Plus />
              New Chat
            </Button>
          ) : (
          <div className="flex items-center gap-2">
            <AlertBell />
            <ThemeToggle />
            
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground hidden sm:flex"
              onClick={() => window.open('https://github.com/wasiiff', '_blank')}
              aria-label="GitHub"
            >
              <Github className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground hidden sm:flex"
              onClick={() => window.open('https://x.com/wasif_bin_nasir', '_blank')}
              aria-label="X (Twitter)"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
            </Button>
          </div>
          )}
        </div>
        
        {/* Messages Area */}
        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            // Only scrolling up lets go; content growing below must not.
            if (el.scrollTop < lastScrollTopRef.current) isAtBottomRef.current = false;
            if (el.scrollHeight - el.scrollTop - el.clientHeight < 40) isAtBottomRef.current = true;
            lastScrollTopRef.current = el.scrollTop;
          }}
          className="flex-1 overflow-y-auto relative"
          data-lenis-prevent
        >
          <div className={cn("mx-auto max-w-3xl px-4 py-6", !isEmbedded && "sm:px-6 sm:py-8")}>
            {showWelcome ? (
              /* Welcome Screen */
              <motion.div
                initial="hidden"
                animate="visible"
                variants={containerVariants}
                className={cn("flex flex-col items-center justify-center", !isEmbedded && "min-h-[calc(100dvh-240px)]")}
              >
                <motion.div variants={itemVariants} className="text-center mb-6">
                  <div className="inline-flex items-center justify-center w-12 h-12 mb-4">
                    <Logo size="lg" className="w-8 h-8 text-primary" />
                  </div>
                  <h1 className={cn("mb-2 font-semibold tracking-tight text-balance", isEmbedded ? "text-xl" : "text-3xl md:text-4xl")}>
                    {coinSymbol ? `Ask about ${coinSymbol.toUpperCase()}` : 'What do you want to know?'}
                  </h1>
                  <p className="text-sm text-muted-foreground max-w-2xl mx-auto">
                    Live prices, technical signals and recent news, with every source linked.
                  </p>
                </motion.div>

                <motion.div variants={itemVariants} className="w-full max-w-3xl">
                  {composer}
                </motion.div>

                {/* Suggested Actions */}
                <motion.div 
                  variants={containerVariants}
                  className="flex flex-wrap gap-2 mt-6 w-full max-w-3xl justify-center"
                >
                  {suggestedPrompts.map((prompt, index) => (
                    <motion.button
                      key={index}
                      variants={itemVariants}
                      onClick={() => sendMessage(prompt.prompt)}
                      className="flex min-h-9 items-center gap-2 rounded-full border border-border/60 bg-card px-3.5 py-1.5 text-left text-sm outline-none transition-colors hover:border-border hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {prompt.icon && <span aria-hidden className="text-muted-foreground">{prompt.icon}</span>}
                      <span>{prompt.title}</span>
                    </motion.button>
                  ))}
                </motion.div>
                {!isEmbedded && (
                  <Link href="/#tools" className="mt-5 inline-flex min-h-9 items-center rounded-sm text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                    See everything you can ask
                  </Link>
                )}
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
                        <div className="group grid grid-cols-[24px_minmax(0,1fr)] items-start gap-3">
                          <Logo size="sm" className="mt-1 size-6 text-primary" />

                          <div className="min-w-0 space-y-3">
                            {message.search?.status === 'searching' || message.sources?.length ? (
                              <WebSearch
                                status={message.search?.status}
                                query={message.search?.query}
                                sources={message.sources ?? []}
                              />
                            ) : message.search && !message.error ? (
                              <p className="text-sm text-muted-foreground">
                                No recent web results for this one.
                              </p>
                            ) : null}

                            {isLoading && index === messages.length - 1 && !message.content && message.search?.status !== 'searching' && (
                              <p role="status" className="py-1 text-sm font-medium">
                                <span className="text-shimmer">
                                  {message.status ?? (message.sources?.length ? `Reading ${message.sources.length} sources…` : 'Thinking…')}
                                </span>
                              </p>
                            )}

                            {message.content && <ChatMarkdown sources={message.sources}>{message.content}</ChatMarkdown>}

                            {message.cards && <AssistantCards cards={message.cards} />}

                            {message.error && (
                              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3 py-2.5">
                                <p className="text-sm text-muted-foreground">{message.error}</p>
                                {message.signedOut ? (
                                  <Button asChild size="sm">
                                    <Link href={loginHref(`/trading-assistant?q=${encodeURIComponent(messages[index - 1]?.content ?? '')}`)}>Sign in</Link>
                                  </Button>
                                ) : index === messages.length - 1 && (
                                  <Button variant="outline" size="sm" onClick={() => retry(index)}>
                                    <RotateCcw />
                                    Try again
                                  </Button>
                                )}
                              </div>
                            )}

                            {message.content && !(isLoading && index === messages.length - 1) && (
                              <div className={cn(
                                "-ml-2 flex items-center gap-1 transition-opacity",
                                index !== messages.length - 1 && "pointer-fine:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                              )}>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={copiedIndex === index ? 'Copied' : 'Copy answer'}
                                  className="text-muted-foreground"
                                  onClick={() => handleCopy(message.content, index)}
                                >
                                  {copiedIndex === index ? <Check /> : <Copy />}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label="Good answer"
                                  aria-pressed={message.feedback === 'up'}
                                  className={message.feedback === 'up' ? "text-foreground" : "text-muted-foreground"}
                                  onClick={() => handleFeedback(message, 'up')}
                                >
                                  <ThumbsUp className={cn(message.feedback === 'up' && "fill-current")} />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label="Bad answer"
                                  aria-pressed={message.feedback === 'down'}
                                  className={message.feedback === 'down' ? "text-foreground" : "text-muted-foreground"}
                                  onClick={() => handleFeedback(message, 'down')}
                                >
                                  <ThumbsDown className={cn(message.feedback === 'down' && "fill-current")} />
                                </Button>
                              </div>
                            )}

                            {message.suggestions && !isLoading && index === messages.length - 1 && (
                              <div className="flex flex-col divide-y divide-border/60 border-t border-border/60">
                                {message.suggestions.map((suggestion) => (
                                  <button
                                    key={suggestion}
                                    type="button"
                                    onClick={() => sendMessage(suggestion)}
                                    className="group/next flex min-h-10 items-center justify-between gap-3 rounded-sm py-2 text-left text-sm text-foreground/85 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    {suggestion}
                                    <Plus aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-end">
                          <div className="max-w-[85%] rounded-2xl rounded-br-md bg-muted px-4 py-2.5">
                            <p className="whitespace-pre-wrap text-sm leading-relaxed wrap-break-word">{message.content}</p>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </>
            )}
          </div>
        </div>

        {/* Input Area - Only show when there are messages */}
        {!showWelcome && (
          <div className="shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto max-w-3xl">{composer}</div>
          </div>
        )}
      </div>
    </div>
    </MotionConfig>
  );
}

export default memo(TradingAssistantRedesigned);
