import { DemoState } from "./demo-state.tsx"
import { StatChip } from "./stat-chip.tsx"

const chips = (
  <div className="demo-state__row">
    <StatChip label="OVR" value="84,2">
      <p>Jumlah kekuatan lima pemain inti dikali dua, ditambah chemistry dan bonus pelatih.</p>
    </StatChip>
    <StatChip label="Chemistry" value="+3">
      <p>Dua pemain inti dari organisasi yang sama memberi 1, dari tim yang sama memberi 2. Paling besar 6.</p>
    </StatChip>
    <StatChip label="Bujet" value="17">
      <p>Sisa dari 40 setelah harga semua pemain di timmu.</p>
    </StatChip>
  </div>
)

export default function StatChipDemo() {
  return (
    <>
      <DemoState name="Default: ketuk untuk penjelasan">{chips}</DemoState>
      <DemoState name="Fokus" focus>
        {chips}
      </DemoState>
      <DemoState name="Terpilih">
        <p>Chip yang penjelasannya terbuka tampil dengan latar terangkat.</p>
      </DemoState>
    </>
  )
}
