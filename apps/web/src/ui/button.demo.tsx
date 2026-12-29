import { Play, RotateCw } from "lucide-react"
import { Button } from "./button.tsx"
import { DemoState } from "./demo-state.tsx"

const variants = (props: { disabled?: boolean; pressed?: boolean }) => (
  <div className="demo-state__row">
    <Button variant="primary" disabled={props.disabled} aria-pressed={props.pressed}>
      <Play aria-hidden size={20} />
      Mulai musim
    </Button>
    <Button disabled={props.disabled} aria-pressed={props.pressed}>
      <RotateCw aria-hidden size={20} />
      Putar ulang
    </Button>
    <Button variant="quiet" disabled={props.disabled} aria-pressed={props.pressed}>
      Lewati
    </Button>
  </div>
)

export default function ButtonDemo() {
  return (
    <>
      <DemoState name="Default">{variants({})}</DemoState>
      <DemoState name="Fokus" focus>
        {variants({})}
      </DemoState>
      <DemoState name="Nonaktif">{variants({ disabled: true })}</DemoState>
      <DemoState name="Terpilih">
        <div className="demo-state__row">
          <Button aria-pressed>2x</Button>
          <Button aria-pressed={false}>4x</Button>
        </div>
      </DemoState>
      <DemoState name="Selebar layar">
        <Button variant="primary" block>
          Main lagi
        </Button>
      </DemoState>
    </>
  )
}
