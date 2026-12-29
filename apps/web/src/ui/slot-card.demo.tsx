import { useState } from "react"
import { DemoState } from "./demo-state.tsx"
import { SlotCard } from "./slot-card.tsx"

const ignore = () => {}

export default function SlotCardDemo() {
  const [selected, setSelected] = useState(true)
  return (
    <>
      <DemoState name="Default: terisi, kosong, cadangan, pelatih">
        <div className="slot-grid">
          <SlotCard slot="EXP" name="Pendar" rating={86} onSelect={ignore} />
          <SlotCard slot="JGL" name="Kabut Senja" rating={91} form={2} onSelect={ignore} />
          <SlotCard slot="MID" name="Sasmita" rating={null} strength="mid" onSelect={ignore} />
          <SlotCard slot="GOLD" name={null} onSelect={ignore} />
          <SlotCard slot="ROAM" name="Arunika Pratama" rating={78} penalty={-10} onSelect={ignore} />
          <SlotCard slot="SUB" name="Tirta" roleId="ROAM" rating={81} onSelect={ignore} />
          <SlotCard slot="COACH" name="Bagaskara" skill="Penentu" onSelect={ignore} />
        </div>
      </DemoState>
      <DemoState name="Kosong semua, hanya tampilan">
        <div className="slot-grid">
          {(["EXP", "JGL", "MID", "GOLD", "ROAM", "SUB", "COACH"] as const).map((slot) => (
            <SlotCard key={slot} slot={slot} name={null} />
          ))}
        </div>
      </DemoState>
      <DemoState name="Terpilih">
        <div className="slot-grid">
          <SlotCard
            slot="MID"
            name="Sasmita"
            rating={82}
            selected={selected}
            onSelect={() => setSelected((now) => !now)}
          />
        </div>
      </DemoState>
      <DemoState name="Fokus" focus>
        <div className="slot-grid">
          <SlotCard slot="JGL" name="Wirabumi" rating={84} onSelect={ignore} />
          <SlotCard slot="GOLD" name={null} onSelect={ignore} />
        </div>
      </DemoState>
      <DemoState name="Nonaktif">
        <div className="slot-grid">
          <SlotCard slot="EXP" name="Pendar" rating={86} disabled onSelect={ignore} />
          <SlotCard slot="SUB" name={null} disabled onSelect={ignore} />
        </div>
      </DemoState>
    </>
  )
}
