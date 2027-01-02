import { DemoState } from "./demo-state.tsx"
import { type AvatarAccent, PlayerAvatar } from "./player-avatar.tsx"

const PLAYERS: readonly (readonly [string, AvatarAccent])[] = [
  ["Karcis", "EXP"],
  ["Cendawan", "JGL"],
  ["Blk52", "MID"],
  ["Gulali", "GOLD"],
  ["Mohinga", "ROAM"],
  ["Obeng8", "SUB"],
  ["Om Baskoro", "COACH"],
]
const SIZES = [20, 28, 36, 48, 72]

export default function PlayerAvatarDemo() {
  return (
    <>
      {SIZES.map((size) => (
        <DemoState key={size} name={`Warna slot ${size}px`}>
          <div className="demo-state__row">
            {PLAYERS.map(([name, accent]) => (
              <PlayerAvatar key={name} name={name} accent={accent} size={size} />
            ))}
          </div>
        </DemoState>
      ))}
      <DemoState name="Tanpa slot">
        <div className="demo-state__row">
          {PLAYERS.map(([name]) => (
            <PlayerAvatar key={name} name={name} />
          ))}
        </div>
      </DemoState>
    </>
  )
}
