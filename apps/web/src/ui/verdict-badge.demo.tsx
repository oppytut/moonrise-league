import { result } from "../copy/id/result.ts"
import type { Verdict } from "../result/verdict.ts"
import { DemoState } from "./demo-state.tsx"
import { MvpBadge, RankBadge, VerdictBadge } from "./verdict-badge.tsx"

const VERDICTS: readonly Verdict[] = [
  "perfect",
  "double",
  "eventChampion",
  "champion",
  "finalist",
  "playoffs",
  "missed",
  "winless",
]
const RANKS = [1, 2, 3, 4, 6, 7, 16]

export default function VerdictBadgeDemo() {
  return (
    <>
      {[96, 48, 28].map((size) => (
        <DemoState key={size} name={`Hasil akhir ${size}px`}>
          <div className="demo-state__row">
            {VERDICTS.map((verdict) => (
              <VerdictBadge key={verdict} verdict={verdict} size={size} label={result.verdicts[verdict]} />
            ))}
          </div>
        </DemoState>
      ))}
      <DemoState name="MVP">
        <div className="demo-state__row">
          {[20, 28, 48, 96].map((size) => (
            <MvpBadge key={size} size={size} />
          ))}
        </div>
      </DemoState>
      {[20, 28, 48].map((size) => (
        <DemoState key={size} name={`Peringkat ${size}px`}>
          <div className="demo-state__row">
            {RANKS.map((rank) => (
              <RankBadge key={rank} rank={rank} of={16} size={size} />
            ))}
          </div>
        </DemoState>
      ))}
    </>
  )
}
