import { cn } from "@/lib/utils"

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  )
}

function StatCardSkeleton() {
  return (
    <div className="glass-card-light border border-border rounded-xl p-5">
      <div className="flex items-start justify-between mb-4">
        <Skeleton className="w-12 h-12 rounded-xl" />
        <Skeleton className="w-16 h-6 rounded-md" />
      </div>
      <Skeleton className="w-24 h-4 mb-2" />
      <Skeleton className="w-20 h-8" />
    </div>
  )
}

function CoinCardSkeleton() {
  return (
    <div className="-mr-px -mb-px h-70 border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <Skeleton className="size-9 rounded-full" />
        <div className="flex-1">
          <Skeleton className="mb-2 h-4 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <Skeleton className="mt-6 h-7 w-32" />
      <Skeleton className="mt-6 h-14 w-full" />
      <Skeleton className="mt-6 h-9 w-full" />
    </div>
  )
}

function TableRowSkeleton() {
  return (
    <tr className="border-b border-border">
      <td className="py-4 px-4"><Skeleton className="h-4 w-6" /></td>
      <td className="py-4 px-4">
        <div className="flex items-center gap-3">
          <Skeleton className="w-8 h-8 rounded-full" />
          <div>
            <Skeleton className="h-4 w-24 mb-1" />
            <Skeleton className="h-3 w-12" />
          </div>
        </div>
      </td>
      <td className="py-4 px-4"><Skeleton className="h-4 w-20 ml-auto" /></td>
      <td className="py-4 px-4"><Skeleton className="h-4 w-16 ml-auto" /></td>
      <td className="py-4 px-4 hidden md:table-cell"><Skeleton className="h-4 w-20 ml-auto" /></td>
      <td className="py-4 px-4 hidden lg:table-cell"><Skeleton className="h-4 w-20 ml-auto" /></td>
    </tr>
  )
}

function TrendingItemSkeleton() {
  return (
    <div className="flex h-17 items-center gap-3 border-b border-border">
      <Skeleton className="size-8 rounded-full" />
      <div className="flex-1">
        <Skeleton className="mb-2 h-4 w-28" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="h-6 w-16 rounded-[3px]" />
    </div>
  )
}

function CoinDetailSkeleton() {
  const card = "rounded-2xl border border-border/60 bg-card p-4 sm:p-6"
  const rows = (count: number) =>
    Array.from({ length: count }, (_, i) => (
      <div key={i} className="flex justify-between">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-5 w-20" />
      </div>
    ))

  return (
    <div role="status" aria-label="Loading coin" className="w-full pb-12 pt-24 sm:pt-28">
      <Skeleton className="h-5 w-32" />
      <div className="mt-4 flex items-center gap-3 sm:gap-4">
        <Skeleton className="size-12 shrink-0 rounded-full sm:size-14" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-10 w-10 rounded-full sm:w-24" />
        <Skeleton className="h-10 w-10 rounded-full sm:w-24" />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-5">
        <div className="space-y-4 lg:space-y-5">
          <div className={card}>
            <Skeleton className="h-10 w-56 sm:h-12" />
            <Skeleton className="mt-3 h-5 w-44" />
            <Skeleton className="mt-5 h-[280px] w-full rounded-lg sm:h-[340px]" />
            <Skeleton className="mt-5 h-24 w-full" />
          </div>
          <div className={card}>
            <Skeleton className="h-6 w-40" />
            <Skeleton className="mt-4 h-12 w-full rounded-xl" />
          </div>
        </div>
        <div className="space-y-4 lg:space-y-5">
          <div className={`${card} space-y-3`}>{rows(8)}</div>
          <div className={`${card} space-y-3`}>{rows(4)}</div>
        </div>
      </div>
    </div>
  )
}

export { Skeleton, StatCardSkeleton, CoinCardSkeleton, TableRowSkeleton, TrendingItemSkeleton, CoinDetailSkeleton }
