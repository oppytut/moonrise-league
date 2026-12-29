import { Undo2 } from "lucide-react"
import { ActionBar } from "./action-bar.tsx"
import { Button } from "./button.tsx"
import { DemoState } from "./demo-state.tsx"

// Each bar sits in its own box, so its sticky bottom stays put inside the demo.
const bar = (disabled: boolean) => (
  <div>
    <ActionBar hint="Acak ulang tersisa 2">
      <Button disabled={disabled}>
        <Undo2 aria-hidden size={20} />
        Urungkan
      </Button>
      <Button variant="primary" disabled={disabled}>
        Putar roda
      </Button>
    </ActionBar>
  </div>
)

export default function ActionBarDemo() {
  return (
    <>
      <DemoState name="Default">{bar(false)}</DemoState>
      <DemoState name="Fokus" focus>
        {bar(false)}
      </DemoState>
      <DemoState name="Nonaktif">{bar(true)}</DemoState>
      <DemoState name="Terpilih: satu aksi, tanpa petunjuk">
        <div>
          <ActionBar>
            <Button aria-pressed>Sorotan</Button>
          </ActionBar>
        </div>
      </DemoState>
    </>
  )
}
