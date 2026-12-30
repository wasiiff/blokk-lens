"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  type AnimationPlaybackControls,
  type Transition,
  type Variants,
} from "framer-motion";
import { cn } from "@/lib/utils";
import type { WebSource } from "@/lib/assistant-stream";

/*
 * The web-search block above an answer: a pill ("Searching “…”" with a
 * progress ring while results land, "Searched 12 sites" after) that opens a
 * grid of source cards. Ported from arsenaldotchat.
 *
 * Favicons: the source's own when the search returned one, else a lookup by
 * host, else a coloured initial - never a broken image.
 */

export type WebSearchStatus = "searching" | "done";


const COLUMNS = 4;
const IMAGES = 8;
// each result closes this share of the gap left, so the ring fills fast early and never hits the end on its own
const STEP = 0.3;
const START = 0.08;
const CREEP = 0.25;
const CREEP_SECONDS = 4;
const RING_HOLD = 0.45;
const STACK = 4;
// hover waits a beat before acting, so a pointer just passing through never triggers it
const SPREAD_DELAY = 150;
const LEAVE_DELAY = 150;

const SWAP: Transition = { type: "spring", duration: 0.55, bounce: 0.1 };
const POP: Transition = { type: "spring", duration: 0.5, bounce: 0.4 };
const SPREAD: Transition = { type: "spring", duration: 0.35, bounce: 0 };
const OPEN: Transition = { type: "spring", duration: 0.5, bounce: 0.08 };
const CARD: Transition = { type: "spring", duration: 0.5, bounce: 0.1 };
const STAGGER = 0.045;
const RING: Transition = { type: "spring", duration: 0.6, bounce: 0 };
const INSTANT: Transition = { duration: 0 };

// no blur on the label: a filter on an ancestor breaks background-clip:text (the shimmer) in Chromium
const swapVariants: Variants = {
  enter: { y: 6, opacity: 0 },
  center: { y: 0, opacity: 1 },
  exit: { y: -6, opacity: 0 },
};

const cardVariants: Variants = {
  enter: { opacity: 0, y: 8, scale: 0.97, filter: "blur(6px)" },
  center: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" },
  exit: { opacity: 0, scale: 0.97, filter: "blur(4px)" },
};

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const RING_CIRCLE = { ...STROKE, cx: 14, cy: 14, r: 13, strokeWidth: 1.5 };

const hash = (text: string) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

// developer.mozilla.org reads as "mozilla", the way people say it
export const siteName = (url: string) => {
  const parts = hostOf(url).split(".");
  return parts.length > 1 ? parts[parts.length - 2] : parts[0];
};

export const faviconFor = (url: string) => {
  try {
    return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`;
  } catch {
    return undefined;
  }
};

const linkTo = (url: string) => ({ href: url, target: "_blank", rel: "noreferrer noopener" });

// surfaces: the pill and cards sit on the muted tone and lift to the card tone on hover
const SURFACE = "border border-border/60 bg-muted/50 hover:border-border hover:bg-accent";

export type WebSearchProps = {
  sources: WebSource[];
  status?: WebSearchStatus;
  /** The query being searched, shown while searching. */
  query?: string;
  className?: string;
};

export function WebSearch({ sources, status = "done", query, className }: WebSearchProps) {
  const reduced = !!useReducedMotion();
  const [isOpen, setIsOpen] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [measureRef, labelWidth] = useSize<HTMLSpanElement>("width");

  const searching = status === "searching";
  const count = sources.length;
  const ring = count === 0 ? START : 1 - (1 - STEP) ** count;
  const text = searching
    ? query
      ? `Searching “${query}”`
      : "Searching the web"
    : `Searched ${count} ${count === 1 ? "site" : "sites"}`;

  // the last slot belongs to the more card from the fourth result on, so no card ever has to turn into it
  const overflow = !expanded && count >= COLUMNS;
  const shown = overflow ? sources.slice(0, COLUMNS - 1) : sources;
  const hidden = overflow ? sources.slice(COLUMNS - 1) : [];
  // empty slots keep the first row full while results are still landing
  const skeletons = searching && !overflow ? Math.max(0, COLUMNS - count) : 0;

  const swap = reduced ? INSTANT : SWAP;
  // after expanding, the stagger starts at the first card that was hidden
  const stagger = (i: number): Transition =>
    reduced ? INSTANT : { ...CARD, delay: Math.max(0, i - (expanded ? COLUMNS - 1 : 0)) * STAGGER };

  const cell = (key: string, i: number, child: ReactNode) => (
    <motion.li
      key={key}
      className="group/card min-w-0"
      layout={!reduced}
      variants={cardVariants}
      initial="enter"
      animate="center"
      exit="exit"
      transition={stagger(i)}
    >
      {child}
    </motion.li>
  );

  return (
    <div
      data-slot="web-search"
      data-status={status}
      data-open={isOpen || undefined}
      className={cn("@container flex w-full max-w-[600px] flex-col text-foreground", className)}
    >
      <button
        type="button"
        data-slot="web-search-trigger"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        className={cn(
          "group flex h-9 w-fit max-w-full cursor-pointer items-center gap-2.5 rounded-lg pl-1.5 pr-3 text-left outline-none transition-[background-color,border-color] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          SURFACE,
        )}
      >
        <GlobeTile searching={searching} progress={ring} reduced={reduced} />

        {/* the label springs between widths, so the icons beside it glide instead of jumping */}
        <motion.span
          aria-live="polite"
          className="relative grid min-w-0 overflow-x-clip"
          initial={false}
          animate={{ width: labelWidth ?? "auto" }}
          transition={swap}
        >
          <span
            ref={measureRef}
            aria-hidden
            className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap text-[13px] font-medium"
          >
            {text}
          </span>
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={text}
              variants={swapVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={swap}
              className="truncate whitespace-nowrap text-[13px] font-medium"
            >
              {searching ? <Shimmer reduced={reduced}>{text}</Shimmer> : text}
            </motion.span>
          </AnimatePresence>
        </motion.span>

        <FaviconStack sources={sources} reduced={reduced} />

        <motion.span
          className="-ml-0.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
          initial={false}
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={reduced ? INSTANT : OPEN}
        >
          <Chevron />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (count > 0 || searching) && (
          <Collapse key="sources" reduced={reduced}>
            <ImageStrip sources={sources} reduced={reduced} />
            <ol data-slot="web-search-sources" className="relative grid grid-cols-2 gap-2 pt-2.5 @md:grid-cols-4">
              <AnimatePresence mode="popLayout">
                {shown.map((source, i) => cell(source.url, i, <SourceCard source={source} index={i + 1} />))}
                {Array.from({ length: skeletons }, (_, i) => (
                  <motion.li
                    key={`skeleton-${count + i}`}
                    aria-hidden
                    layout={!reduced}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    transition={stagger(count + i)}
                  >
                    <SkeletonCard reduced={reduced} delay={i * 0.12} />
                  </motion.li>
                ))}
                {hidden.length > 0 &&
                  cell(
                    "more",
                    COLUMNS - 1,
                    <MoreCard sources={hidden} onClick={() => setExpanded(true)} reduced={reduced} />,
                  )}
                {expanded &&
                  count >= COLUMNS &&
                  cell(
                    "less",
                    count,
                    <button
                      type="button"
                      onClick={() => setExpanded(false)}
                      className={cn(
                        CARD_SHELL,
                        "group flex-row items-center justify-center gap-1.5 border-dashed bg-transparent text-[12.5px] font-semibold text-muted-foreground group-hover/card:translate-y-0 hover:text-foreground",
                      )}
                    >
                      <Chevron className="-ml-0.5 rotate-180 transition-transform duration-200 group-hover:-translate-y-px" />
                      Show less
                    </button>,
                  )}
              </AnimatePresence>
            </ol>
          </Collapse>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Pictures the search brought back, as a scrollable row of thumbnails above
 * the cards. A thumbnail that fails to load is removed, never left as a
 * broken frame; the strip itself disappears when none remain.
 */
function ImageStrip({
  sources,
  reduced,
}: {
  sources: WebSource[];
  reduced: boolean;
}) {
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const seen = new Set<string>();
  const pictures = sources.filter((s) => {
    if (!s.image || failed.has(s.image) || seen.has(s.image)) return false;
    seen.add(s.image);
    return true;
  }).slice(0, IMAGES);
  if (pictures.length === 0) return null;

  return (
    <ul
      data-slot="web-search-images"
      aria-label="Images from the results"
      className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pt-2.5"
    >
      <AnimatePresence initial={false}>
        {pictures.map((source, i) => {
          const image = source.image!;
          const frame =
            "group/thumb relative block h-[76px] w-[112px] shrink-0 snap-start overflow-hidden rounded-lg border border-border/60 bg-muted/50 outline-none transition-[border-color,translate] duration-200 hover:-translate-y-0.5 hover:border-border focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
          const picture = (
            <>
              <img
                src={image}
                alt={source.title}
                loading="lazy"
                decoding="async"
                draggable={false}
                referrerPolicy="no-referrer"
                onError={() => setFailed((prev) => new Set(prev).add(image))}
                className="size-full object-cover transition-transform duration-300 group-hover/thumb:scale-[1.04]"
              />
              {/* the site, so a picture is never anonymous */}
              <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-linear-to-t from-black/60 to-transparent px-1.5 pb-1 pt-3 text-[10px] font-medium text-white">
                <Favicon source={source} size={12} />
                <span className="truncate">{siteName(source.url)}</span>
              </span>
            </>
          );
          return (
            <motion.li
              key={image}
              layout={!reduced}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={reduced ? INSTANT : { ...CARD, delay: i * STAGGER }}
              className="shrink-0"
            >
              <a {...linkTo(source.url)} aria-label={`${source.title} (${siteName(source.url)})`} className={frame}>
                {picture}
              </a>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}

function Chevron({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={14} height={14} {...STROKE} strokeWidth={2.6} className={cn("block", className)}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function Collapse({ reduced, children }: { reduced: boolean; children: ReactNode }) {
  const [ref, height] = useSize<HTMLDivElement>("height");

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      // height auto only animates on mount, so the measured height carries every later change
      animate={{ height: height ?? "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={reduced ? INSTANT : { height: OPEN, opacity: { duration: 0.25 } }}
      className="-mx-1 overflow-hidden"
    >
      {/* the inset gives the hover lift and focus rings room before the clip */}
      <div ref={ref} className="px-1 pb-1">
        {children}
      </div>
    </motion.div>
  );
}

// the li takes the hover and the card inside lifts, so the lift can't slide the card out from under the pointer
// the hover shadow stays inside the 4px the collapse leaves around the cards, or its clip shows as a hard edge
const CARD_SHELL = cn(
  "flex h-[84px] w-full cursor-pointer flex-col rounded-lg p-2.5 text-left outline-none transition-[background-color,border-color,translate] duration-200 group-hover/card:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  SURFACE,
);

function SourceCard({ source, index }: { source: WebSource; index: number }) {
  return (
    <a
      data-slot="web-search-source"
      {...linkTo(source.url)}
      title={source.snippet ? `${source.title}\n\n${source.snippet}` : source.title}
      className={cn(CARD_SHELL, "group justify-between no-underline")}
    >
      <span className="line-clamp-2 text-[12.5px] font-semibold leading-[17px] text-foreground/85 transition-colors group-hover:text-foreground">
        {source.title}
      </span>
      <span className="flex items-center gap-1.5">
        <Favicon source={source} size={16} />
        <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium text-muted-foreground">{siteName(source.url)}</span>
        <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">{index}</span>
      </span>
    </a>
  );
}

function MoreCard({ sources, onClick, reduced }: { sources: WebSource[]; onClick: () => void; reduced: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Show ${sources.length} more sources`}
      // A container, so a narrow card (a phone, the Design studio's chat column)
      // says "2 more" instead of cutting "2 more sources" off at the edge.
      className={cn(CARD_SHELL, "group @container justify-between")}
    >
      <FaviconStack sources={sources} reduced={reduced} />
      <span className="flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold leading-[17px] text-foreground/85 transition-colors group-hover:text-foreground">
        <span className="relative inline-grid overflow-hidden tabular-nums">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={sources.length}
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "-100%", opacity: 0 }}
              transition={reduced ? INSTANT : SWAP}
            >
              {sources.length}
            </motion.span>
          </AnimatePresence>
        </span>
        more<span className="hidden @[6.5rem]:inline">{sources.length === 1 ? "source" : "sources"}</span>
      </span>
    </button>
  );
}

function SkeletonCard({ reduced, delay }: { reduced: boolean; delay: number }) {
  const bar = "rounded-full bg-foreground/[0.06]";
  return (
    <div className="relative flex h-[84px] flex-col justify-between overflow-hidden rounded-lg border border-border/60 bg-muted/50 p-2.5">
      <span className="flex flex-col gap-1.5 pt-0.5">
        <span className={cn(bar, "h-2.5 w-[88%]")} />
        <span className={cn(bar, "h-2.5 w-[60%]")} />
      </span>
      <span className="flex items-center gap-1.5">
        <span className={cn(bar, "size-3.5")} />
        <span className={cn(bar, "h-2 w-12")} />
      </span>
      {!reduced && (
        <motion.span
          className="absolute inset-0 bg-linear-to-r from-transparent via-background/60 to-transparent dark:via-foreground/[0.06]"
          initial={{ x: "-100%" }}
          animate={{ x: "100%" }}
          transition={{ duration: 1.3, ease: "easeInOut", repeat: Infinity, delay }}
        />
      )}
    </div>
  );
}

function useSize<T extends HTMLElement>(side: "width" | "height") {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<number | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    // offsetWidth rounds down, which is enough to tip the label into an ellipsis
    const observer = new ResizeObserver(() => setSize(Math.ceil(node.getBoundingClientRect()[side])));
    observer.observe(node);
    return () => observer.disconnect();
  }, [side]);

  return [ref, size] as const;
}

function useHoverIntent(enterDelay: number) {
  const [active, setActive] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const set = (next: boolean, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setActive(next), delay);
  };

  // touch has no hover, so a tap never leaves anything stuck open
  const hover = {
    onPointerEnter: (event: ReactPointerEvent) => event.pointerType === "mouse" && set(true, enterDelay),
    onPointerLeave: () => set(false, LEAVE_DELAY),
  };

  return { active, set, hover };
}

function FaviconStack({ sources, reduced, size = 20 }: { sources: WebSource[]; reduced: boolean; size?: number }) {
  // only the icons themselves spread on hover, not the pill or card around them
  const { active: spread, hover } = useHoverIntent(SPREAD_DELAY);
  const shown = sources.slice(0, STACK);
  // the 2px plate around each icon counts in the layout, so the overlap makes room for it
  const overlap = Math.round(size * 0.3) + 4;
  // icons slide on transforms, which move in subpixels, and one padding change makes room for them
  const shift = spread ? overlap - 2 : 0;

  return (
    <motion.span
      data-slot="web-search-stack"
      {...hover}
      className="flex w-fit shrink-0 items-center"
      initial={false}
      animate={{ paddingRight: shift * Math.max(0, shown.length - 1) }}
      transition={reduced ? INSTANT : SPREAD}
    >
      <AnimatePresence initial={false}>
        {shown.map((source, i) => (
          <motion.span
            key={source.url}
            // the separator is a plate in the surface colour, so the icon's soft edge blends into it instead of leaving a seam
            className="relative rounded-[7px] bg-muted p-[2px] transition-colors group-hover:bg-accent"
            style={{ zIndex: STACK - i, marginLeft: i === 0 ? 0 : -overlap }}
            initial={{ scale: 0, opacity: 0, x: shift * i }}
            animate={{ scale: 1, opacity: 1, x: shift * i }}
            exit={{ scale: 0, opacity: 0 }}
            transition={reduced ? INSTANT : { default: POP, x: SPREAD }}
          >
            <Favicon source={source} size={size} />
          </motion.span>
        ))}
      </AnimatePresence>
    </motion.span>
  );
}

export function Favicon({ source, size }: { source: Pick<WebSource, "url" | "favicon">; size: number }) {
  // the source's own icon first, then a lookup by host, then the initial
  const candidates = [source.favicon, faviconFor(source.url)].filter((c): c is string => !!c);
  const [attempt, setAttempt] = useState(0);
  const image = candidates[attempt];
  const name = siteName(source.url);
  const hue = hash(name) % 360;

  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-[5px] font-bold uppercase leading-none text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.5,
        background: image ? undefined : `linear-gradient(135deg, oklch(0.72 0.15 ${hue}), oklch(0.58 0.17 ${(hue + 30) % 360}))`,
      }}
    >
      {image ? (
        <img
          key={image}
          src={image}
          alt=""
          draggable={false}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setAttempt((a) => a + 1)}
          className="size-full object-cover"
        />
      ) : (
        name.charAt(0)
      )}
    </span>
  );
}

function GlobeTile({ searching, progress, reduced }: { searching: boolean; progress: number; reduced: boolean }) {
  const fill = useMotionValue(searching ? 0 : 1);

  useEffect(() => {
    const target = searching ? progress : 1;
    if (reduced) {
      fill.jump(target);
      return;
    }
    let creep: AnimationPlaybackControls | undefined;
    const settle = animate(fill, target, RING);
    // between results the ring keeps edging toward the next step, so it never looks stuck
    if (searching) {
      settle.then(() => {
        creep = animate(fill, target + (1 - target) * CREEP, { duration: CREEP_SECONDS, ease: "easeOut" });
      });
    }
    return () => {
      settle.stop();
      creep?.stop();
    };
  }, [searching, progress, reduced, fill]);

  return (
    <span className="relative flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
      <svg aria-hidden viewBox="0 0 24 24" width={13} height={13} {...STROKE} strokeWidth={2}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
      </svg>
      <motion.svg
        aria-hidden
        viewBox="0 0 28 28"
        className="absolute -inset-0.5 size-[calc(100%+4px)] -rotate-90 text-primary"
        initial={false}
        animate={{ opacity: searching ? 1 : 0 }}
        // a finished search holds the full ring for a beat before it fades
        transition={reduced ? INSTANT : { duration: 0.3, delay: searching ? 0 : RING_HOLD }}
      >
        <circle {...RING_CIRCLE} className="opacity-20" />
        <motion.circle {...RING_CIRCLE} style={{ pathLength: fill }} />
      </motion.svg>
    </span>
  );
}

function Shimmer({ reduced, children }: { reduced: boolean; children: string }) {
  if (reduced) return <span className="text-muted-foreground">{children}</span>;
  return <span className="text-shimmer">{children}</span>;
}
