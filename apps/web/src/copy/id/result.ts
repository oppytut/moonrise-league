import type { Mode, Place } from "@moonrise/engine"
import type { Verdict } from "../../result/verdict.ts"

const modes: Readonly<Record<Mode, string>> = { normal: "Normal", hard: "Sulit", practice: "Latihan" }

const span = ([best, worst]: Place): string => (best === worst ? `${best}` : `${best}\u2013${worst}`)

const verdicts: Readonly<Record<Verdict, string>> = {
  perfect: "Musim sempurna! Setiap seri liga jadi purnama. Ini yang dikejar semua orang.",
  winless: "Belum ada purnama kali ini. Musim berat memang ada, dan roda selalu bisa diputar lagi.",
  double: "Liga dan Kejuaraan Purnama sama-sama kamu bawa pulang. Langit malam ini milik timmu.",
  eventChampion: "Di panggung dunia, timmu yang berdiri paling akhir. Luar biasa.",
  champion: "Timmu juara liga. Malam ini purnama milikmu.",
  finalist: "Tinggal selangkah dari gelar liga. Timmu pantas bangga.",
  playoffs: "Lolos playoff dan sempat melawan yang terbaik. Sedikit lagi.",
  missed: "Belum tembus playoff. Susunan lain bisa jadi cerita yang beda.",
}

const trend = (predicted: number, actual: number): string => {
  if (actual === predicted) return "Sesuai perkiraan"
  return actual < predicted ? `Naik ${predicted - actual} dari perkiraan` : `Turun ${actual - predicted} dari perkiraan`
}

export const result = {
  title: "Hasil musim",
  back: "Beranda",
  loading: "Memuat musim\u2026",
  failedTitle: "Data pemain gagal dimuat",
  failed: "Cek koneksimu, lalu coba lagi.",
  retry: "Coba lagi",
  myTeam: "Timmu",
  eventName: "Kejuaraan Purnama",
  modes,
  span,
  leagueHeadline: (place: Place) => (place[1] === 1 ? "Juara liga" : `Peringkat ${span(place)} liga (akhir)`),
  eventHeadline: (place: Place | null, event: string) => {
    if (place === null) return `Tidak lolos ke ${event}`
    return place[1] === 1 ? `Juara ${event}` : `Peringkat ${span(place)} di ${event}`
  },
  verdicts,
  seasonLine: (season: string, mode: Mode) => `${season} \u00b7 ${modes[mode]}`,
  practiceNote: "Ini sesi Latihan, jadi hasilnya tidak masuk riwayat.",
  record: "Rekor liga",
  recordValue: (won: number, lost: number) => `${won} menang, ${lost} kalah`,
  moons: "Purnama musim ini",
  ovr: "OVR dasar tim",
  ovrHint: "Tanpa form dan efek pelatih.",
  mvp: "MVP musim",
  mvpGames: (games: number) => `${games} kali MVP game`,
  noMvp: "Belum ada",
  rank: "Klasemen reguler",
  rankValue: (rank: number, of: number) => `${rank} dari ${of}`,
  predicted: (rank: number) => `Perkiraan awal: ${rank}`,
  trend,
  again: "Main lagi",
  againHint: (mode: Mode) => `Musim baru, mode ${modes[mode]}`,
  editTeam: "Ubah tim",
  roster: "Susunan tim",
  rating: (rating: number) => `Rating ${rating}`,
  ratingHead: "Rating dasar",
  from: (team: string, season: number | undefined) =>
    season === undefined ? team : `${team} \u00b7 Musim\u00a0${season}`,
  noSkill: "Tanpa keahlian khusus",
  unwatched: {
    title: "Akhir musimmu masih rahasia",
    body: "Musim ini sudah dihitung, tapi belum kamu tonton sampai selesai. Lanjutkan dulu supaya hasilnya tidak bocor.",
    action: "Lanjutkan musim",
  },
  tabs: {
    label: "Rincian musim",
    table: "Klasemen",
    playoffs: "Playoff",
    event: "Purnama",
    stats: "Statistik",
    matches: "Laga",
    teams: "Semua tim",
  },
  table: {
    caption: "Klasemen reguler",
    cut: "Batas playoff: 6 besar lolos",
    rank: "#",
    team: "Tim",
    record: "M\u2013K",
    recordLong: "Menang dan kalah",
    diff: "Selisih",
    note: "M–K = seri menang dan kalah. Selisih = game menang dikurangi game kalah.",
  },
  places: (title: string) => `Posisi akhir ${title}`,
  league: "liga",
  won: "menang",
  lost: "kalah",
  series: (stage: string, bestOf: number) => `${stage} \u00b7 Bo${bestOf}`,
  stats: {
    mine: "Timmu",
    leaders: "MVP game terbanyak, semua tim",
    player: "Pemain",
    games: "Main",
    kda: "K/D/A",
    mvp: "MVP",
    note: "K/D/A = kill, mati, assist. MVP = berapa game jadi pemain terbaik.",
  },
  matches: {
    versus: (team: string) => `vs ${team}`,
    win: "Menang",
    loss: "Kalah",
    game: (no: number) => `Game ${no}`,
    mvp: (name: string) => `MVP ${name}`,
  },
  teams: {
    ovr: "OVR dasar",
    invited: "Undangan",
    league: (place: Place) => `Akhir liga: peringkat ${span(place)}`,
    event: (place: Place, event: string) => `${event}: peringkat ${span(place)}`,
  },
  history: {
    title: "Riwayat musim",
    jump: "Riwayat",
    device:
      "Riwayat disimpan di perangkat ini saja, paling banyak 20 musim. Kalau game ini tidak dibuka selama seminggu, sebagian browser bisa menghapus riwayat ini.",
    emptyTitle: "Langit masih kosong",
    empty: "Belum ada musim di riwayat. Selesaikan satu musim Normal atau Sulit, dan ceritanya tersimpan di sini.",
    start: "Pilih mode dan mulai",
    current: "Sedang ditampilkan",
    date: (finishedAt: number) =>
      new Date(finishedAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }),
    scoreLabel: "Menang-kalah",
    score: (won: number, lost: number) => `${won}\u2013${lost}`,
    changed:
      "Rincian musim ini tidak bisa dibuka lagi karena data pemain atau aturan game sudah berubah sejak musim itu. Yang masih ada ringkasannya, di bawah ini.",
    damaged: "Rincian musim ini tidak bisa dibaca. Yang masih ada ringkasannya, di bawah ini.",
    frozenTitle: "Hanya ringkasan",
    practice: "Pakai tim ini di Latihan",
    noTeam: "Sebagian pemain tim ini sudah tidak ada, jadi tidak bisa dipakai lagi.",
  },
  confirm: {
    title: "Ganti musim yang sedang berjalan?",
    body: "Musim yang tersimpan akan dihapus dan tidak bisa dikembalikan.",
    cancel: "Batal",
    replace: "Hapus, buka Latihan",
  },
} as const
