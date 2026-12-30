import type { Mode, Place } from "@moonrise/engine"
import type { NoticeCode } from "../../store/contract.ts"

const modes: Readonly<Record<Mode, { readonly name: string; readonly line: string }>> = {
  normal: { name: "Normal", line: "Rating disembunyikan sampai timmu lengkap." },
  hard: { name: "Sulit", line: "Rating terlihat, tapi belanja pemain cuma 40 poin." },
  practice: { name: "Latihan", line: "Pilih siapa saja. Hasilnya tidak masuk riwayat." },
}

const notices: Readonly<Record<NoticeCode, { readonly title: string; readonly body: string }>> = {
  "not-saved": {
    title: "Progresmu belum tersimpan",
    body: "Browser ini menolak menyimpan. Kamu tetap bisa main, tapi musimnya hilang kalau halaman ditutup.",
  },
  "newer-version": {
    title: "Ada data dari versi yang lebih baru",
    body: "Data itu tidak diubah. Progres di versi ini tidak akan disimpan. Coba muat ulang halaman.",
  },
  "other-tab": {
    title: "Musim ini dibuka di tab lain",
    body: "Tab ini berhenti menyimpan. Lanjutkan di tab yang baru, atau muat ulang halaman ini.",
  },
  "run-expired": {
    title: "Musim tersimpan sudah kedaluwarsa",
    body: "Musim hanya disimpan 7 hari, jadi yang lama tidak bisa dilanjutkan. Mulai musim baru kapan saja.",
  },
  "run-discarded": {
    title: "Musim tersimpan rusak",
    body: "Isinya tidak bisa dibaca, jadi tidak dipakai. Silakan mulai musim baru.",
  },
  "history-discarded": {
    title: "Sebagian riwayat rusak",
    body: "Musim yang tidak bisa dibaca tidak ditampilkan.",
  },
  "settings-discarded": {
    title: "Pengaturan kembali ke awal",
    body: "Pengaturan tersimpan tidak bisa dibaca, jadi dipakai pengaturan bawaan.",
  },
}

const place = ([best, worst]: Place): string => (best === worst ? `${best}` : `${best}\u2013${worst}`)

const DEFAULT_NAME = "Kamu"

export const home = {
  tagline: "Susun lima pemain. Kejar enam belas purnama.",
  modes,
  notices,
  reload: "Muat ulang",
  back: "Beranda",
  best: {
    title: "Musim terbaik",
    empty: "Purnamamu masih menunggu.",
    line: (leaguePlace: Place, won: number, lost: number, mode: Mode) =>
      `Peringkat ${place(leaguePlace)} liga \u00b7 ${won} menang, ${lost} kalah \u00b7 ${modes[mode].name}`,
  },
  resume: {
    title: "Musim berjalan",
    action: "Lanjutkan",
    owner: (mode: Mode, name: string) =>
      name === DEFAULT_NAME ? `Mode ${modes[mode].name}` : `Mode ${modes[mode].name} \u00b7 ${name}`,
    drafting: "Tim belum lengkap.",
    complete: "Tim siap, liga belum dimulai.",
    started: "Pekan 1 siap dimainkan.",
    unwatched: "Siaran pekan 1 belum selesai ditonton.",
    watched: (stages: number) => `Sudah ditonton ${stages} tahap.`,
    age: (days: number) => (days === 0 ? "Disimpan kurang dari sehari lalu." : `Disimpan ${days} hari lalu.`),
  },
  mismatch: {
    title: "Musim tersimpan tidak bisa dilanjutkan",
    body: "Aturan atau data pemain sudah berubah sejak musim itu disimpan, jadi hasilnya tidak bisa dihitung ulang dengan sama. Riwayat musim yang sudah selesai tetap bisa dibaca.",
    next: "Mulai musim baru di bawah.",
    nextWithTeam: "Mulai musim baru di bawah, atau mainkan lagi tim yang sama di Latihan.",
    practice: "Pakai tim ini di Latihan",
  },
  start: "Mulai musim baru",
  name: {
    label: "Namamu",
    placeholder: "Boleh kosong, maks. 16 huruf",
    fallback: DEFAULT_NAME,
  },
  confirm: {
    title: "Ganti musim tersimpan?",
    body: "Musim yang tersimpan akan dihapus dan tidak bisa dikembalikan.",
    cancel: "Batal",
    replace: (mode: Mode) => `Hapus, mulai ${modes[mode].name}`,
  },
  catalog: {
    loading: "Memuat data pemain\u2026",
    failedTitle: "Data pemain gagal dimuat",
    failed: "Cek koneksimu, lalu coba lagi.",
    retry: "Coba lagi",
  },
  links: {
    label: "Lainnya",
    history: "Riwayat musim",
    how: "Cara main",
    about: "Tentang",
  },
} as const
