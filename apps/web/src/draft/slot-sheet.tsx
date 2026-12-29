import type { PlayerEntry, PlayerOption, Slot } from "@moonrise/engine"
import { Armchair } from "lucide-react"
import { draft } from "../copy/id/draft.ts"
import { ui } from "../copy/id/ui.ts"
import { Button } from "../ui/button.tsx"
import { RoleGlyph } from "../ui/role-glyph.tsx"
import { Sheet } from "../ui/sheet.tsx"

export interface SlotChoice {
  readonly player: PlayerEntry
  readonly option: PlayerOption
}

export interface SlotSheetProps {
  readonly choice: SlotChoice | null
  readonly onChoose: (playerId: string, slot: Slot) => void
  readonly onClose: () => void
}

export function SlotSheet({ choice, onChoose, onClose }: SlotSheetProps) {
  return (
    <Sheet
      open={choice !== null}
      title={choice ? draft.slot.title(choice.player.name) : ""}
      onClose={onClose}
      footer={
        <Button variant="quiet" onClick={onClose}>
          {draft.slot.cancel}
        </Button>
      }
    >
      {choice && (
        <div className="slot-sheet">
          <p>{draft.slot.note(ui.slotName[choice.player.role])}</p>
          {choice.option.slots.map(({ slot, penalty }) => (
            <Button key={slot} block className="slot-sheet__slot" onClick={() => onChoose(choice.player.id, slot)}>
              {slot === "SUB" ? <Armchair aria-hidden size={20} /> : <RoleGlyph roleId={slot} size={20} />}
              <span>{ui.slotName[slot]}</span>
              <span className="slot-sheet__penalty" data-penalty={penalty !== 0 || undefined}>
                {penalty === 0 ? draft.slot.free : ui.penalty(penalty)}
              </span>
            </Button>
          ))}
        </div>
      )}
    </Sheet>
  )
}
