import { useState } from "react"
import { DemoState } from "./demo-state.tsx"
import { Pill } from "./pill.tsx"

const seasons = ["Musim 1", "Musim 2", "Musim 3", "Musim 4"]

export default function PillDemo() {
  const [chosen, setChosen] = useState("Musim 4")
  const row = (disabled: boolean) => (
    <div className="demo-state__row">
      {seasons.map((season) => (
        <Pill key={season} selected={season === chosen} disabled={disabled} onSelect={() => setChosen(season)}>
          {season}
        </Pill>
      ))}
    </div>
  )
  return (
    <>
      <DemoState name="Default dan terpilih">{row(false)}</DemoState>
      <DemoState name="Fokus" focus>
        {row(false)}
      </DemoState>
      <DemoState name="Nonaktif">{row(true)}</DemoState>
    </>
  )
}
