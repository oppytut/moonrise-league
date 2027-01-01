import { FormArrow } from "../ui/form-arrow.tsx"
import { Rating } from "../ui/rating.tsx"
import "./score.css"

/** A flat form is left out, because its line beside a rating reads as a minus sign. */
export function Score({ rating, form }: { rating: number; form: number }) {
  return (
    <span className="musim-score">
      {form !== 0 && <FormArrow steps={form} />}
      <Rating value={rating} />
    </span>
  )
}
