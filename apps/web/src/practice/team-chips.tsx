import { type Catalog, findPlayer, type OvrPart } from "@moonrise/engine"
import { practice } from "../copy/id/practice.ts"
import { ui } from "../copy/id/ui.ts"
import { signed10 } from "../format.ts"
import { StatChip } from "../ui/stat-chip.tsx"
import { hiddenOvr } from "./summary.ts"

export interface TeamChipsProps {
  catalog: Catalog
  parts: readonly OvrPart[]
}

export function TeamChips({ catalog, parts }: TeamChipsProps) {
  const { chemistry10, penalty10, penalties } = hiddenOvr(parts)
  const penaltyList = penalties.map(({ playerId, value10 }) => (
    <li key={playerId}>
      <span>{findPlayer(catalog, playerId).name}</span>
      <span className="num">{signed10(value10)}</span>
    </li>
  ))
  return (
    <div className="practice-chips">
      <StatChip label={practice.ovr} value={ui.hiddenRating}>
        <p>{practice.ovrHidden}</p>
        <ul className="practice-parts">
          <li>
            <span>{practice.chemistry}</span>
            <span className="num">{signed10(chemistry10)}</span>
          </li>
          <li>
            <span>{practice.penalty}</span>
            <span className="num">{signed10(penalty10)}</span>
          </li>
        </ul>
      </StatChip>
      <StatChip label={practice.chemistry} value={signed10(chemistry10)}>
        <p>{practice.chemistryRule}</p>
      </StatChip>
      <StatChip label={practice.penalty} value={signed10(penalty10)}>
        {penalties.length === 0 ? (
          <p>{practice.noPenalty}</p>
        ) : (
          <>
            <ul className="practice-parts">{penaltyList}</ul>
            <p>{practice.penaltyUnit}</p>
          </>
        )}
      </StatChip>
    </div>
  )
}
