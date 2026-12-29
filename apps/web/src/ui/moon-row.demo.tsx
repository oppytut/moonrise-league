import { DemoState } from "./demo-state.tsx"
import { type MoonResult, MoonRow } from "./moon-row.tsx"

const results = (pattern: string): MoonResult[] => Array.from(pattern, (mark) => (mark === "w" ? "win" : "loss"))

export default function MoonRowDemo() {
  return (
    <>
      <DemoState name="Default: 16 laga, sedang berjalan">
        <MoonRow total={16} results={results("wwlwwwlwwl")} />
      </DemoState>
      <DemoState name="Belum dimulai">
        <MoonRow total={16} results={[]} />
      </DemoState>
      <DemoState name="Musim sempurna, 14 laga">
        <MoonRow total={14} results={results("wwwwwwwwwwwwww")} />
      </DemoState>
      <DemoState name="Lawan">
        <MoonRow total={16} results={results("lwlwwllwlwwlwlww")} side="opponent" label="Musim lawan" />
      </DemoState>
      <DemoState name="Bukan kontrol: tanpa fokus, nonaktif, atau terpilih">
        <p>Purnama hanya menampilkan hasil.</p>
      </DemoState>
    </>
  )
}
