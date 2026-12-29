import { BarChart3, Map as MapIcon, Trophy } from "lucide-react"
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

const withIcons = [
  { id: "map", label: "Peta", icon: MapIcon },
  { id: "table", label: "Klasemen", icon: Trophy },
  { id: "stats", label: "Statistik", icon: BarChart3, disabled: true },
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
  const [active, setActive] = useState<(typeof withIcons)[number]["id"]>("table")
  return (
    <>
      <DemoState name="Default dan terpilih">
        <Tabs idBase="default" />
      </DemoState>
      <DemoState name="Fokus" focus>
        <Tabs idBase="focus" />
      </DemoState>
      <DemoState name="Dengan ikon dan satu nonaktif">
        <TabBar label="Panel hasil" idBase="icons" tabs={withIcons} active={active} onSelect={setActive} />
        <p role="tabpanel" id={tabIds("icons", active).panel} aria-labelledby={tabIds("icons", active).tab}>
          Panel {withIcons.find((tab) => tab.id === active)?.label}
        </p>
      </DemoState>
    </>
  )
}
