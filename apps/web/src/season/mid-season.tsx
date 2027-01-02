import { findPlayer, findTeam, ME, type PlayerOption, price, ratingsVisible, type Slot } from "@moonrise/engine"
import { useCallback, useEffect, useRef, useState } from "react"
import { useMedia } from "../broadcast/use-media.ts"
import { season as copy } from "../copy/id/season.ts"
import { ui } from "../copy/id/ui.ts"
import { flickerCodes } from "../draft/spin.ts"
import { seasonNumber } from "../draft/team.ts"
import { TeamList } from "../draft/team-list.tsx"
import { Wheel } from "../draft/wheel.tsx"
import { ovrText } from "../format.ts"
import { StoreNotices } from "../store-notices.tsx"
import { ActionBar } from "../ui/action-bar.tsx"
import { Button } from "../ui/button.tsx"
import { PlayerFace } from "../ui/player-row.tsx"
import { Sheet } from "../ui/sheet.tsx"
import { SeasonHeader } from "./header.tsx"
import { Lineup } from "./lineup.tsx"
import { baseOvr10, positionOf, replaceChoices } from "./model.ts"
import type { SeasonViewProps } from "./season-flow.tsx"
import "../draft/panels.css"
import "./sheets.css"

export function MidSeason({ state, legal, run, catalog, dispatch }: SeasonViewProps) {
  const still = useMedia("(prefers-reduced-motion: reduce)")
  // Local on purpose: after a reload the offered team is already there and nothing spins again.
  const [revealing, setRevealing] = useState(false)
  const [chosen, setChosen] = useState<PlayerOption | null>(null)
  const stop = useCallback(() => setRevealing(false), [])
  const offered = state.offer === null ? null : findTeam(catalog, state.offer)
  const position = positionOf(state.table, ME)
  const isHard = state.config.mode === "hard" && ratingsVisible(state)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (state.phase === "midPick")
      root.current?.querySelector<HTMLElement>(revealing ? "[data-stop]" : "[data-focus]")?.focus()
  }, [revealing, state.phase])

  const spin = () => {
    setRevealing(!still)
    dispatch({ t: "midSpin" })
  }
  const skip = () => {
    setRevealing(false)
    dispatch({ t: "midSkip" })
  }

  const panel = () => {
    if (revealing && offered) {
      const codes = catalog.seasons.flatMap(({ teamIds }) => teamIds.map((id) => findTeam(catalog, id).short))
      return (
        <Wheel
          key={state.counters.mid}
          codes={flickerCodes(codes, offered.short)}
          result={{ code: offered.short, name: offered.name }}
          spinningLabel={copy.mid.spinning}
          onDone={stop}
        />
      )
    }
    if (state.phase === "midPick" && offered)
      return <TeamList catalog={catalog} teamId={offered.id} options={legal.options} onPick={setChosen} />
    return (
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must be reachable by keyboard
      <section className="musim-offer" tabIndex={0} aria-label={copy.mid.title}>
        <div className="musim-offer__text">
          <dl className="musim-stats">
            {position && (
              <div>
                <dt>{copy.stats.position}</dt>
                <dd>{copy.stats.positionValue(position.rank, position.of)}</dd>
              </div>
            )}
            {isHard && legal.budget !== null && (
              <div data-budget>
                <dt>{copy.mid.budget}</dt>
                <dd>{legal.budget}</dd>
              </div>
            )}
          </dl>
          <p>{copy.mid.offer}</p>
          <p className="musim-note">{copy.mid.penalty}</p>
          {isHard && <p className="musim-note">{copy.mid.hard}</p>}
        </div>
        <Lineup state={state} catalog={catalog} parts={[]} reserveForm={null} arePricesShown={isHard} />
      </section>
    )
  }

  return (
    <div ref={root} className="musim" data-view="mid" data-phase={state.phase}>
      <SeasonHeader title={copy.mid.title} owner={run.name} state={state} catalog={catalog} />
      <StoreNotices />
      <div className="musim__body musim__body--mid">
        <div className="musim-mid">{panel()}</div>
      </div>
      <p className="visually-hidden" role="status">
        {revealing
          ? copy.mid.spinning
          : offered && copy.mid.landed(offered.name, seasonNumber(catalog, offered.seasonId))}
      </p>
      <div className="musim__bar">
        <ActionBar
          hint={
            state.phase === "midPick" &&
            legal.budget !== null && (
              <span>
                {copy.mid.budget} <strong className="musim-budget__left num">{legal.budget}</strong>
              </span>
            )
          }
        >
          {revealing ? (
            <Button data-stop onClick={stop}>
              {copy.mid.stop}
            </Button>
          ) : (
            <>
              <Button onClick={skip}>{copy.mid.skip}</Button>
              {state.phase === "midOffer" && (
                <Button variant="primary" onClick={spin}>
                  {copy.mid.spin}
                </Button>
              )}
            </>
          )}
        </ActionBar>
      </div>
      <ReplaceSheet
        option={chosen}
        state={state}
        catalog={catalog}
        onClose={() => setChosen(null)}
        onReplace={(playerId, slot) => {
          setChosen(null)
          dispatch({ t: "midPick", playerId, slot })
        }}
      />
    </div>
  )
}

interface ReplaceSheetProps extends Pick<SeasonViewProps, "state" | "catalog"> {
  readonly option: PlayerOption | null
  readonly onClose: () => void
  readonly onReplace: (playerId: string, slot: Slot) => void
}

function ReplaceSheet({ option, state, catalog, onClose, onReplace }: ReplaceSheetProps) {
  const incoming = option && findPlayer(catalog, option.playerId)
  const before = option ? ovrText(baseOvr10(state, catalog)) : ""
  return (
    <Sheet
      open={option !== null}
      title={incoming ? copy.mid.replaceTitle(incoming.name) : ""}
      onClose={onClose}
      footer={
        <Button variant="quiet" onClick={onClose}>
          {copy.mid.cancel}
        </Button>
      }
    >
      {option && state.phase === "midPick" && (
        <div className="musim-replace">
          <p className="musim-note">{copy.mid.replaceNote}</p>
          {replaceChoices(state, catalog, option).map(({ slot, penalty, outId, ovr10, budget }) => {
            const outgoing = findPlayer(catalog, outId)
            return (
              <Button key={slot} block data-slot={slot} onClick={() => onReplace(option.playerId, slot)}>
                <PlayerFace name={outgoing.name} accent={slot} />
                <span className="musim-replace__who">
                  <strong>{outgoing.name}</strong>
                  <span className="musim-note">
                    {[ui.slotName[slot], budget !== null && ui.price(price(outgoing.rating))]
                      .filter(Boolean)
                      .join(" \u00b7 ")}
                  </span>
                  <span className="musim-note" data-penalty={penalty !== 0 || undefined}>
                    {penalty === 0 ? copy.mid.noPenalty : ui.penalty(penalty)}
                  </span>
                </span>
                <span className="musim-replace__ovr">
                  <span className="num">{copy.mid.ovrChange(before, ovrText(ovr10))}</span>
                  {budget !== null && <span className="musim-note">{copy.mid.budgetAfter(budget)}</span>}
                </span>
              </Button>
            )
          })}
        </div>
      )}
    </Sheet>
  )
}
