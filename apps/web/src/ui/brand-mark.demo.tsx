import { PRODUCT_NAME } from "../brand.ts"
import { BrandMark } from "./brand-mark.tsx"
import { DemoState } from "./demo-state.tsx"

export default function BrandMarkDemo() {
  return (
    <>
      <DemoState name="Semua ukuran">
        <div className="demo-state__row">
          {[16, 24, 32, 48, 96, 160].map((size) => (
            <BrandMark key={size} size={size} />
          ))}
        </div>
      </DemoState>
      <DemoState name="Dengan label">
        <BrandMark size={64} label={PRODUCT_NAME} />
      </DemoState>
    </>
  )
}
