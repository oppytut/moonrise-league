import { draft } from "../copy/id/draft.ts"

export default function Draft() {
  return (
    <div className="screen">
      <h1>{draft.title}</h1>
    </div>
  )
}
