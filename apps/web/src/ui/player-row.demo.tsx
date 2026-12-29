import { useState } from "react"
import { DemoState } from "./demo-state.tsx"
import { PlayerRow } from "./player-row.tsx"

const ignore = () => {}

export default function PlayerRowDemo() {
  const [picked, setPicked] = useState(true)
  return (
    <>
      <DemoState name="Default: rating terlihat, harga, form">
        <div>
          <PlayerRow roleId="EXP" name="Pendar" meta="GRH · Musim 4" rating={86} price={6} onPick={ignore} />
          <PlayerRow roleId="JGL" name="Kabut Senja" meta="TRT · Musim 4" rating={91} form={2} onPick={ignore} />
          <PlayerRow roleId="MID" name="Sasmita" meta="WRB · Musim 3" rating={78} penalty={-1} form={-3} />
        </div>
      </DemoState>
      <DemoState name="Rating tersembunyi dengan label kekuatan">
        <div>
          <PlayerRow
            roleId="GOLD"
            name="Langitjingga"
            meta="NWA · Musim 4"
            rating={null}
            strength="top"
            onPick={ignore}
          />
          <PlayerRow roleId="ROAM" name="Tirta" meta="GRH · Musim 2" rating={null} strength="mid" onPick={ignore} />
          <PlayerRow roleId="EXP" name="Arunika Pratama" rating={null} strength="base" penalty={-10} onPick={ignore} />
        </div>
      </DemoState>
      <DemoState name="Terpilih">
        <PlayerRow
          roleId="JGL"
          name="Wirabumi"
          meta="TRT · Musim 4"
          rating={84}
          price={4}
          selected={picked}
          onPick={() => setPicked((now) => !now)}
        />
      </DemoState>
      <DemoState name="Fokus" focus>
        <PlayerRow roleId="MID" name="Sasmita" meta="WRB · Musim 3" rating={82} price={3} onPick={ignore} />
      </DemoState>
      <DemoState name="Nonaktif dengan alasan">
        <div>
          <PlayerRow
            roleId="GOLD"
            name="Candrakirana"
            rating={95}
            price={23}
            disabledReason="Sisa bujet tidak cukup"
            onPick={ignore}
          />
          <PlayerRow
            roleId="ROAM"
            name="Tirta"
            rating={null}
            strength="mid"
            disabledReason="Orang ini sudah ada di timmu"
            onPick={ignore}
          />
        </div>
      </DemoState>
    </>
  )
}
