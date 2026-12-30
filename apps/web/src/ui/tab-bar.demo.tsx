import { useState } from "react"
import { DemoState } from "./demo-state.tsx"
import { TabBar, tabIds } from "./tab-bar.tsx"

const broadcast = [
  { id: "map", label: "Peta" },
  { id: "table", label: "Klasemen" },
  { id: "others", label: "Hasil lain" },
  { id: "stats", label: "Statistik" },
  { id: "detail", label: "Detail" },
] as const

function Tabs({ idBase }: { idBase: string }) {
  const [active, setActive] = useState<(typeof broadcast)[number]["id"]>("map")
  const current = tabIds(idBase, active)
  return (
    <div>
      <TabBar label="Panel siaran" idBase={idBase} tabs={broadcast} active={active} onSelect={setActive} />
      <p role="tabpanel" id={current.panel} aria-labelledby={current.tab}>
        Panel {broadcast.find((tab) => tab.id === active)?.label}
      </p>
    </div>
  )
}

export default function TabBarDemo() {
  return (
    <>
      <DemoState name="Default dan terpilih">
        <Tabs idBase="default" />
      </DemoState>
      <DemoState name="Fokus" focus>
        <Tabs idBase="focus" />
      </DemoState>
    </>
  )
}
