import { DemoState } from "./demo-state.tsx"
import { SlotCard } from "./slot-card.tsx"

export default function SlotCardDemo() {
  return (
    <>
      <DemoState name="Default: terisi, kosong, cadangan, pelatih">
        <div className="slot-grid">
          <SlotCard slot="EXP" name="Pendar" rating={86} />
          <SlotCard slot="JGL" name="Kabut Senja" rating={91} />
          <SlotCard slot="MID" name="Sasmita" rating={null} />
          <SlotCard slot="GOLD" name={null} />
          <SlotCard slot="ROAM" name="Arunika Pratama" rating={78} penalty={-10} />
          <SlotCard slot="SUB" name="Tirta" roleId="ROAM" rating={81} />
          <SlotCard slot="COACH" name="Bagaskara" skill="Penentu" />
        </div>
      </DemoState>
      <DemoState name="Kosong semua">
        <div className="slot-grid">
          {(["EXP", "JGL", "MID", "GOLD", "ROAM", "SUB", "COACH"] as const).map((slot) => (
            <SlotCard key={slot} slot={slot} name={null} />
          ))}
        </div>
      </DemoState>
    </>
  )
}
