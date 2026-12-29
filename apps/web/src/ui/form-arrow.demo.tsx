import { DemoState } from "./demo-state.tsx"
import { FormArrow } from "./form-arrow.tsx"

export default function FormArrowDemo() {
  return (
    <DemoState name="Default: naik, tetap, turun (bukan kontrol)">
      <div className="demo-state__row">
        {[4, 1, 0, -1, -4].map((steps) => (
          <FormArrow key={steps} steps={steps} />
        ))}
      </div>
    </DemoState>
  )
}
