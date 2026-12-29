import { useState } from "react"
import { Button } from "./button.tsx"
import { DemoState } from "./demo-state.tsx"
import { Notice } from "./notice.tsx"

export default function NoticeDemo() {
  const [shown, setShown] = useState(true)
  return (
    <>
      <DemoState name="Default: info dan peringatan">
        <Notice>Data contoh: semua pemain dan tim di sini rekaan.</Notice>
        {shown && (
          <Notice tone="warning" title="Progres tidak tersimpan" onDismiss={() => setShown(false)}>
            Penyimpanan di perangkat ini tidak tersedia. Kamu masih bisa main sampai tab ditutup.
          </Notice>
        )}
      </DemoState>
      <DemoState name="Fokus" focus>
        <Notice title="Katalog gagal dimuat" action={<Button>Coba lagi</Button>}>
          Periksa koneksimu.
        </Notice>
      </DemoState>
      <DemoState name="Nonaktif">
        <Notice title="Sedang memuat" action={<Button disabled>Coba lagi</Button>}>
          Tunggu sebentar.
        </Notice>
      </DemoState>
      <DemoState name="Terpilih">
        <p>Pemberitahuan bukan pilihan, jadi tidak punya keadaan terpilih.</p>
      </DemoState>
    </>
  )
}
