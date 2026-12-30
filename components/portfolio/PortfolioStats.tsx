import { usd, type Holding } from "./types"

/** How much sits on each network. */
export default function PortfolioStats({ balances, totalValue }: { balances: Holding[]; totalValue: number }) {
  const networks = new Map<string, number>()
  for (const { chainName, value } of balances) networks.set(chainName, (networks.get(chainName) ?? 0) + value)

  return (
    <section>
      <h2 className="border-b border-border pb-3 text-lg font-semibold">By network</h2>
      <ul>
        {[...networks].sort((a, b) => b[1] - a[1]).map(([name, value]) => {
          const share = totalValue > 0 ? (value / totalValue) * 100 : 0
          return (
            <li key={name} className="border-b border-border py-3 tabular-nums">
              <div className="flex justify-between gap-4">
                <span className="font-medium">{name}</span>
                <span>
                  <span className="font-medium">{usd(value)}</span>{" "}
                  <span className="inline-block w-14 text-right text-muted-foreground">{share > 0 && share < 0.1 ? "<0.1" : share.toFixed(1)}%</span>
                </span>
              </div>
              <div aria-hidden="true" className="mt-2 h-1.5 rounded-[2px] bg-muted">
                <div className="h-full rounded-[2px] bg-foreground" style={{ width: `${share}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
