import { ui } from "../copy/id/ui.ts"

export function Rating({ value }: { value: number | null }) {
  if (value !== null) return <span className="rating num">{value}</span>
  return (
    <span className="rating num">
      <span aria-hidden="true">{ui.hiddenRating}</span>
      <span className="visually-hidden">{ui.hiddenRatingSpoken}</span>
    </span>
  )
}
