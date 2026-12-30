import { Skeleton, TrendingItemSkeleton } from "@/components/ui/skeleton"

export default function PortfolioLoading({ label }: { label: string }) {
  return (
    <div role="status" className="pt-28 pb-20 lg:pt-36">
      <p className="text-lg font-semibold text-muted-foreground">{label}</p>
      <Skeleton className="mt-2 h-12 w-72 max-w-full sm:h-18" />
      <Skeleton className="mt-5 h-5 w-96 max-w-full" />
      <div aria-hidden="true" className="mt-10 grid h-90 grid-cols-[3fr_1.4fr_1fr] grid-rows-[3fr_2fr] gap-0.5 lg:h-105">
        {["row-span-2", "", "", "", ""].map((span, i) => (
          <div key={i} className={`block-pulse rounded-[3px] bg-muted-foreground/40 ${span}`} style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </div>
      <div className="mt-16">
        {Array.from({ length: 5 }, (_, i) => (
          <TrendingItemSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}
