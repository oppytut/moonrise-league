import { ArrowDown, ArrowUp, Minus } from "lucide-react"
import { ui } from "../copy/id/ui.ts"
import "./form-arrow.css"

export interface FormArrowProps {
  steps: number
}

export function FormArrow({ steps }: FormArrowProps) {
  const [direction, Icon, spoken] =
    steps > 0
      ? (["up", ArrowUp, ui.formUp(steps)] as const)
      : steps < 0
        ? (["down", ArrowDown, ui.formDown(-steps)] as const)
        : (["flat", Minus, ui.formFlat] as const)
  return (
    <span className="form-arrow num" data-direction={direction} role="img" aria-label={spoken}>
      <Icon aria-hidden size="1em" strokeWidth={3} />
      {steps !== 0 && Math.abs(steps)}
    </span>
  )
}
