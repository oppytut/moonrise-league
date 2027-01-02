import { DemoState } from "./demo-state.tsx"
import { TeamCrest } from "./team-crest.tsx"

const SHORTS = "AKS BKJ BSL CRZ GRU INH KLS LYS PSR QEL QPU RSB RTJ STW TLH TNL TWU".split(" ")
const SIZES = [20, 28, 36, 48]

export default function TeamCrestDemo() {
  return (
    <>
      {SIZES.map((size) => (
        <DemoState key={size} name={`Tim lain ${size}px`}>
          <div className="demo-state__row">
            {SHORTS.map((short) => (
              <TeamCrest key={short} short={short} tone="neutral" size={size} />
            ))}
          </div>
        </DemoState>
      ))}
      <DemoState name="Lawan">
        <div className="demo-state__row">
          {SIZES.map((size) => (
            <TeamCrest key={size} short="PSR" tone="opponent" size={size} />
          ))}
        </div>
      </DemoState>
      <DemoState name="Timmu">
        <div className="demo-state__row">
          {SIZES.map((size) => (
            <TeamCrest key={size} short="TARI" tone="you" size={size} />
          ))}
          <TeamCrest short="AB" tone="you" size={48} />
          <TeamCrest short="KMU" tone="you" size={48} />
        </div>
      </DemoState>
    </>
  )
}
