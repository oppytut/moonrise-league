import {
  type Catalog,
  findPlayer,
  findTeam,
  type OvrPart,
  type PlayerEntry,
  type Role,
  type RunState,
} from "@moonrise/engine"
import { useEffect, useMemo, useRef } from "react"
import { season as copy } from "../copy/id/season.ts"
import { ui } from "../copy/id/ui.ts"
import { ovrText, signed10 } from "../format.ts"
import { Button } from "../ui/button.tsx"
import { accentStyle, PlayerFace } from "../ui/player-row.tsx"
import { RoleGlyph } from "../ui/role-glyph.tsx"
import { Sheet } from "../ui/sheet.tsx"
import { formOf, type SwapOffer, swapReasons } from "./model.ts"
import { Score } from "./score.tsx"
import "./sheets.css"

export interface CheckpointSheetProps {
  readonly open: boolean
  readonly offers: readonly SwapOffer[]
  readonly state: RunState
  readonly catalog: Catalog
  readonly parts: readonly OvrPart[]
  readonly onSwap: (role: Role) => void
  readonly onKeep: () => void
}

export function CheckpointSheet(props: CheckpointSheetProps) {
  const { open, offers, state, catalog, parts, onSwap, onKeep } = props
  const explained = useMemo(
    () => (open ? offers.map((offer) => ({ offer, reasons: swapReasons(state, catalog, offer) })) : []),
    [open, offers, state, catalog],
  )
  const body = useRef<HTMLDivElement>(null)

  // The sheet opens by itself, so the focus starts at what it says and not at the button that closes it.
  useEffect(() => {
    const title = open ? body.current?.closest("dialog")?.querySelector("h2") : null
    if (!title) return
    title.tabIndex = -1
    title.focus()
  }, [open])

  return (
    <Sheet
      open={open}
      title={copy.swap.title}
      onClose={onKeep}
      footer={
        <Button block onClick={onKeep}>
          {copy.swap.keep}
        </Button>
      }
    >
      <div ref={body} className="musim-swaps">
        <p>{copy.swap.intro}</p>
        <ul>
          {explained.map(({ offer: { role, inId, outId, gain10 }, reasons }) => {
            const { inForm, inPenalty, outPenalty, chemistry10, coach10 } = reasons
            const incoming = findPlayer(catalog, inId)
            const outgoing = findPlayer(catalog, outId)
            return (
              <li key={role} className="musim-swap" style={accentStyle(role)}>
                <p className="musim-swap__head">
                  <RoleGlyph roleId={role} size={20} />
                  <span>{ui.slotName[role]}</span>
                  <strong className="num">{copy.swap.gain(ovrText(gain10))}</strong>
                </p>
                <p className="musim-swap__player" data-way="in">
                  <Player
                    way={copy.swap.incoming}
                    player={incoming}
                    role={role}
                    penalty={inPenalty}
                    catalog={catalog}
                  />
                  <Score rating={incoming.rating} form={inForm} />
                </p>
                <p className="musim-swap__player" data-way="out">
                  <Player
                    way={copy.swap.outgoing}
                    player={outgoing}
                    role={role}
                    penalty={outPenalty}
                    catalog={catalog}
                  />
                  <Score rating={outgoing.rating} form={formOf(parts, outId)} />
                </p>
                {chemistry10 !== 0 && <p className="musim-note">{copy.swap.chemistry(signed10(chemistry10))}</p>}
                {coach10 !== 0 && <p className="musim-note">{copy.swap.coach(signed10(coach10))}</p>}
                <Button
                  variant="primary"
                  block
                  aria-label={copy.swap.actionFor(incoming.name, role)}
                  onClick={() => onSwap(role)}
                >
                  {copy.swap.action}
                </Button>
              </li>
            )
          })}
        </ul>
      </div>
    </Sheet>
  )
}

interface PlayerProps {
  readonly way: string
  readonly player: PlayerEntry
  readonly role: Role
  readonly penalty: 0 | -1 | -10
  readonly catalog: Catalog
}

function Player({ way, player, role, penalty, catalog }: PlayerProps) {
  const team = findTeam(catalog, player.teamId)
  return (
    <>
      <PlayerFace name={player.name} accent={role} team={team.short} size={40} />
      <span className="musim-swap__who">
        <span className="musim-swap__way">{way}</span>
        <strong>{player.name}</strong>
        <span className="visually-hidden">{copy.from(team.name)}</span>
        {penalty !== 0 && <span className="musim-swap__penalty">{ui.penalty(penalty)}</span>}
      </span>
    </>
  )
}
