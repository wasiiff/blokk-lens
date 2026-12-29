"use client";

import { useState, useRef, useSyncExternalStore, memo } from 'react';
import { motion, useDragControls } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { X, Maximize2, Minimize2, GripHorizontal, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import TradingAssistantRedesigned from '@/components/trading-assistant/TradingAssistantRedesigned';
import { useRouter } from 'next/navigation';

const DESKTOP = '(min-width: 640px)';
const subscribeDesktop = (onChange: () => void) => {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

interface DraggableTradingAssistantProps {
  coinId: string;
  coinSymbol: string;
  isOpen: boolean;
  /** Bumped every time the page opens the chat; `text` is sent as a question. */
  request: { id: number; text?: string };
  onClose: () => void;
}

function DraggableTradingAssistant({ 
  coinId, 
  coinSymbol, 
  isOpen, 
  request,
  onClose 
}: DraggableTradingAssistantProps) {
  /* Shared state */
  const [isMinimized, setIsMinimized] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  // On phones the chat is a fixed sheet, so dragging is desktop only.
  const isDesktop = useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP).matches, () => true);
  const dragControls = useDragControls();
  const constraintsRef = useRef(null);
  const router = useRouter();

  // Asking from the page brings a minimized chat back.
  const [seenRequest, setSeenRequest] = useState(request.id);
  if (request.id !== seenRequest) {
    setSeenRequest(request.id);
    setIsMinimized(false);
  }

  const handleOpenFullChat = () => {
    const url = currentSessionId 
      ? `/trading-assistant?sessionId=${currentSessionId}` 
      : '/trading-assistant';
    router.push(url);
  };

  return (
    <>
      {/* Constraints Container - Full screen inset to keep component inside */}
      <div 
        ref={constraintsRef} 
        className="fixed inset-4 pointer-events-none z-0" 
      />

      <motion.div
        drag={isDesktop}
        dragControls={dragControls}
        dragConstraints={constraintsRef}
        dragListener={false} // Explicitly start drag on specific elements (Header)
        dragMomentum={false}
        dragElastic={0.1}
        initial={false}
        animate={isOpen ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
        className={cn(
          "fixed z-50 flex-col overflow-hidden border bg-background shadow-2xl",
          isOpen ? "flex" : "hidden",
          isMinimized
            ? "bottom-6 right-4 rounded-full sm:right-6"
            : "inset-x-0 bottom-0 top-16 rounded-t-2xl sm:left-auto sm:top-auto sm:bottom-6 sm:right-6 sm:h-[min(700px,calc(100dvh-7.5rem))] sm:max-h-[calc(100dvh-3rem)] sm:min-h-[400px] sm:w-[460px] sm:min-w-[340px] sm:max-w-[calc(100vw-3rem)] sm:resize sm:rounded-2xl"
        )}
        role="dialog"
        aria-label={`Ask about ${coinSymbol.toUpperCase()}`}
      >
        {/* Draggable Header / Chat Bubble */}
        <div 
          onPointerDown={(e) => dragControls.start(e)}
          className={cn(
            "flex shrink-0 touch-none select-none items-center justify-between bg-card py-1.5 pl-3 pr-1.5 sm:cursor-grab sm:active:cursor-grabbing",
            !isMinimized && "border-b border-border"
          )}
        >
          <div className="flex items-center gap-2">
            <GripHorizontal aria-hidden className="hidden size-4 text-muted-foreground/50 sm:block" />
            <h2 className="text-sm font-semibold">
              {isMinimized ? `${coinSymbol.toUpperCase()} chat` : 'BlokkLens AI'}
            </h2>
          </div>
          <div className="flex items-center gap-0.5 ml-3">
             {/* Open in Main App functionality */}
             {!isMinimized && (
               <Button
                variant="ghost"
                size="icon"
                onClick={handleOpenFullChat}
                aria-label="Open full chat"
              >
                <ExternalLink className="size-4" /> 
              </Button>
             )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMinimized(!isMinimized)}
              aria-label={isMinimized ? "Expand chat" : "Minimize chat"}
            >
              {isMinimized ? <Maximize2 className="size-4" /> : <Minimize2 className="size-4" />}
            </Button>
            {!isMinimized && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                aria-label="Close chat"
              >
                <X className="size-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Content Area */}
        {/* Hidden, not unmounted, so minimizing keeps the conversation */}
          <div className={cn("relative min-h-0 w-full flex-1 overflow-hidden", isMinimized && "hidden")}>
            <TradingAssistantRedesigned 
              coinId={coinId} 
              coinSymbol={coinSymbol} 
              isEmbedded={true}
              forceMobile={true}
              request={request}
              onSessionIdChange={setCurrentSessionId} 
            />
          </div>
      </motion.div>
    </>
  );
}

export default memo(DraggableTradingAssistant);
