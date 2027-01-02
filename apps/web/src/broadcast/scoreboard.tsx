import { Pause, Play, SkipForward } from "lucide-react"
import type { RefObject } from "react"
import { broadcastCopy as copy } from "../copy/id/broadcast.ts"
import { ovrText } from "../format.ts"
import { SeasonCrest } from "../season/season-crest.tsx"
import { Button } from "../ui/button.tsx"
import { type BroadcastNames, type BroadcastSettings, type Side, type Speed, teamName } from "./model.ts"

const SPEEDS: readonly Speed[] = [1, 2, 4]

export interface ScoreboardProps {
  readonly names: BroadcastNames
  readonly teamIds: readonly [string, string]
  readonly ovr10: readonly [number, number]
  readonly mine: Side
  readonly kills: readonly [number, number]
  readonly clock: RefObject<HTMLElement | null>
}

function TeamBlock({ side, isMine, names, teamIds, ovr10 }: ScoreboardProps & { side: Side; isMine: boolean }) {
  const teamId = teamIds[side]
  const { name, short } = teamName(names, teamId)
  return (
    <div className="bc-team" data-mine={isMine}>
      <SeasonCrest teamId={teamId} names={names} size={36} />
      <p className="bc-team__name">
        <abbr title={name}>{short}</abbr>
        <span className="bc-team__full">{name}</span>
        <span className="visually-hidden">{isMine ? copy.you : copy.opponent}</span>
      </p>
      <p className="bc-team__ovr num">{copy.ovr(ovrText(ovr10[side]))}</p>
      {teamId !== "me" && <p className="bc-team__cohesion">{copy.cohesion}</p>}
    </div>
  )
}

export function Scoreboard(props: ScoreboardProps) {
  const { mine, kills, clock } = props
  const theirs: Side = mine === 0 ? 1 : 0
  return (
    <section className="bc-score" aria-label={copy.scoreboard}>
      <TeamBlock {...props} side={mine} isMine />
      <div className="bc-score__center">
        <p className="bc-score__kills num" data-testid="kills">
          <span className="visually-hidden">{copy.killScore} </span>
          <span data-mine="true">{kills[mine]}</span>
          <span aria-hidden="true">–</span>
          <span data-mine="false">{kills[theirs]}</span>
        </p>
        <p className="bc-score__clock num">
          <span className="visually-hidden">{copy.clock} </span>
          <span
            data-testid="clock"
            ref={(node) => {
              clock.current = node
            }}
          />
        </p>
      </div>
      <TeamBlock {...props} side={theirs} isMine={false} />
    </section>
  )
}

export interface ControlsProps {
  readonly playing: boolean
  readonly done: boolean
  readonly settings: BroadcastSettings
  readonly onToggle: () => void
  readonly onSkip: () => void
  readonly onSettingsChange: (settings: BroadcastSettings) => void
  readonly onContinue: (() => void) | undefined
}

export function Controls(props: ControlsProps) {
  const { playing, done, settings, onToggle, onSkip, onSettingsChange, onContinue } = props
  return (
    <div className="bc-controls">
      <Button className="bc-controls__play" aria-label={playing ? copy.pause : copy.play} onClick={onToggle}>
        {playing ? <Pause aria-hidden size={20} /> : <Play aria-hidden size={20} />}
      </Button>
      <fieldset className="bc-speeds">
        <legend className="visually-hidden">{copy.speed}</legend>
        {SPEEDS.map((speed) => (
          <Button
            key={speed}
            aria-pressed={settings.speed === speed}
            onClick={() => onSettingsChange({ ...settings, speed })}
          >
            {copy.speedName(speed)}
          </Button>
        ))}
      </fieldset>
      <Button
        className="bc-controls__highlights"
        aria-pressed={settings.highlights}
        title={copy.highlightsHint}
        onClick={() => onSettingsChange({ ...settings, highlights: !settings.highlights })}
      >
        {copy.highlights}
      </Button>
      {done && onContinue ? (
        <Button variant="primary" className="bc-controls__skip" onClick={onContinue}>
          {copy.continue}
        </Button>
      ) : (
        <Button className="bc-controls__skip" disabled={done} onClick={onSkip}>
          <SkipForward aria-hidden size={16} />
          {copy.skip}
        </Button>
      )}
    </div>
  )
}
