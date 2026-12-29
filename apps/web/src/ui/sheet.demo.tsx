import { useState } from "react"
import { Button } from "./button.tsx"
import { DemoState } from "./demo-state.tsx"
import { PlayerRow } from "./player-row.tsx"
import { Sheet } from "./sheet.tsx"

export default function SheetDemo() {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState("MID")
  const close = () => setOpen(false)
  return (
    <>
      <DemoState name="Default">
        <div className="demo-state__row">
          <Button onClick={() => setOpen(true)}>Buka lembar</Button>
        </div>
      </DemoState>
      <DemoState name="Fokus" focus>
        <div className="demo-state__row">
          <Button onClick={() => setOpen(true)}>Buka lembar dengan fokus</Button>
        </div>
      </DemoState>
      <DemoState name="Nonaktif">
        <div className="demo-state__row">
          <Button disabled>Buka lembar nonaktif</Button>
        </div>
      </DemoState>
      <DemoState name="Terpilih">
        <p>Baris terpilih di dalam lembar memakai tanda centang.</p>
      </DemoState>
      <Sheet
        open={open}
        title="Pilih slot"
        onClose={close}
        footer={
          <>
            <Button onClick={close}>Batal</Button>
            <Button variant="primary" onClick={close}>
              Pasang
            </Button>
          </>
        }
      >
        {(["EXP", "JGL", "MID", "GOLD", "ROAM"] as const).map((role) => (
          <PlayerRow
            key={role}
            roleId={role}
            name={`Slot ${role}`}
            rating={80}
            penalty={role === "MID" ? 0 : -10}
            selected={picked === role}
            onPick={() => setPicked(role)}
          />
        ))}
      </Sheet>
    </>
  )
}
