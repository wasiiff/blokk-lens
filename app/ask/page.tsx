import PageShell, { sectionClass } from "@/components/layout/PageShell"
import ToolWall from "@/components/layout/ToolWall"

export const metadata = {
  title: "What you can ask | BLOKK LENS",
  description: "Everything the AI assistant can do, each with a question to try",
}

export default function AskPage() {
  return (
    <PageShell className={`${sectionClass} pb-14 lg:pb-20`}>
      <ToolWall />
    </PageShell>
  )
}
