import { ROLES } from "@moonrise/engine"
import { ui } from "../copy/id/ui.ts"
import { Button } from "./button.tsx"
import { DemoState } from "./demo-state.tsx"
import { Pill } from "./pill.tsx"
import { RoleGlyph } from "./role-glyph.tsx"

const ignore = () => {}

export default function RoleGlyphDemo() {
  return (
    <>
      {[16, 24, 48].map((size) => (
        <DemoState key={size} name={`Default ${size}px`}>
          <div className="demo-state__row">
            {ROLES.map((role) => (
              <RoleGlyph key={role} roleId={role} size={size} label={ui.slotName[role]} />
            ))}
          </div>
        </DemoState>
      ))}
      <DemoState name="Dengan label">
        <div className="demo-state__row">
          {ROLES.map((role) => (
            <span key={role} className="demo-state__row">
              <RoleGlyph roleId={role} />
              {ui.slotName[role]}
            </span>
          ))}
        </div>
      </DemoState>
      <DemoState name="Terpilih">
        <div className="demo-state__row">
          <Pill selected onSelect={ignore}>
            <RoleGlyph roleId="JGL" />
            JGL
          </Pill>
        </div>
      </DemoState>
      <DemoState name="Fokus" focus>
        <div className="demo-state__row">
          <Button>
            <RoleGlyph roleId="MID" />
            MID
          </Button>
        </div>
      </DemoState>
      <DemoState name="Nonaktif">
        <div className="demo-state__row">
          <Button disabled>
            <RoleGlyph roleId="ROAM" />
            ROAM
          </Button>
        </div>
      </DemoState>
    </>
  )
}
