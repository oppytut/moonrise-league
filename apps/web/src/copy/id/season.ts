import type { Mode, Place, Role } from "@moonrise/engine"
import { seriesName } from "./stages.ts"

const HARD_BUDGET_NOTE =
  "Mode Sulit: harga pemain baru paling mahal sisa budget ditambah harga pemain yang kamu lepas. Sisa budget sekarang"

const modes: Readonly<Record<Mode, string>> = { normal: "Normal", hard: "Sulit", practice: "Latihan" }

const place = ([best, worst]: Place): string => (best === worst ? `${best}` : `${best}\u2013${worst}`)

export const season = {
  title: "Musim berjalan",
  loading: "Memuat musim\u2026",
  redirecting: "Membuka halaman yang pas\u2026",
  failedTitle: "Data pemain gagal dimuat",
  failed: "Cek koneksimu, lalu coba lagi.",
  retry: "Coba lagi",
  home: "Beranda",
  myShort: "KAMU",
  myTeam: (owner: string) => `Tim ${owner}`,
  context: (league: string, number: number, mode: Mode) => `${league} ${number} \u00b7 ${modes[mode]}`,
  saved: "Tersimpan. Bisa dilanjutkan sampai 7 hari.",
  moons: "Pekan liga",
  stats: {
    position: "Peringkat",
    positionValue: (rank: number, teams: number) => `${rank} dari ${teams}`,
    record: "Menang\u2013kalah",
    ovr: "OVR",
    ovrHint: "Lihat rincian OVR",
    none: "\u2013",
  },
  next: {
    title: "Lawan berikutnya",
    none: "Timmu tidak bertanding di tahap ini. Pemenang tahap ini jadi calon lawanmu.",
    ovr: (value: string) => `OVR ${value}`,
    rank: (rank: number, won: number, lost: number) => `peringkat ${rank}, ${won}\u2013${lost}`,
    bestOf: (games: number) => `Bo${games}`,
  },
  play: {
    week: (stageId: string) => `Mainkan pekan ${stageId.slice(1)}`,
    playoffs: "Mainkan babak playoff",
    event: "Mainkan Purnama",
    watch: "Lihat tahap ini",
  },
  tabs: {
    label: "Menu musim",
    lineup: "Susunan",
    table: "Klasemen",
    bracket: "Bagan",
  },
  lineup: {
    title: "Susunan timmu",
    reserve: "Cadangan",
    form: "Panah = form untuk tahap berikutnya, menambah atau mengurangi rating (tanpa panah: tetap). Angka besar = rating dasar.",
    noForm: "Angka besar = rating dasar.",
    reserveLater: "Form cadangan terlihat mulai pekan 2, saat dia bisa dimainkan.",
    coach: (name: string, skill: string) => `Pelatih: ${name} \u00b7 ${skill}`,
    noSkill: "tanpa keahlian khusus",
    advice: "Lihat saran pergantian",
  },
  table: {
    title: "Klasemen liga",
    empty: "Klasemen muncul setelah pekan pertama dimainkan. Enam teratas lolos playoff.",
  },
  ovr: {
    title: (value: string) => `OVR ${value} untuk tahap berikutnya`,
    intro: "Rata-rata lima pemain inti (rating, penalti peran, form), ditambah chemistry dan efek pelatih.",
    chemistry: "Chemistry",
    coach: "Efek pelatih",
    form: (value: string) => `form ${value}`,
    penalty: (value: string) => `penalti ${value}`,
    coachNote: (value: string) => `pelatih ${value}`,
    cap: "dibatasi 40\u201399",
  },
  swap: {
    title: "Saran pergantian",
    intro: "Cadanganmu bisa menambah OVR di tahap berikutnya. Panah = form, sudah ikut dihitung.",
    chemistry: (value: string) => `Chemistry ${value} OVR`,
    coach: (value: string) => `Efek pelatih ${value} OVR`,
    incoming: "Masuk",
    outgoing: "Keluar",
    gain: (value: string) => `OVR +${value}`,
    action: "Tukar",
    actionFor: (player: string, role: Role) => `Tukar, ${player} main di ${role}`,
    keep: "Pertahankan susunan",
  },
  mid: {
    title: "Tawaran tengah musim",
    offer:
      "Timmu di luar enam besar, jadi kamu dapat satu putaran roda untuk mengganti satu pemain di kursi mana saja.",
    penalty:
      "Pemain di luar peran aslinya kena penalti rating: \u22121 untuk peran sampingan, \u221210 untuk peran lain.",
    hard: (left: number) => `${HARD_BUDGET_NOTE} ${left}.`,
    spin: "Putar roda",
    skip: "Lewati tawaran",
    spinning: "Roda berputar\u2026",
    stop: "Hentikan",
    landed: (team: string, number: number) => `Keluar: ${team}, musim ${number}.`,
    replaceTitle: (player: string) => `Ganti siapa dengan ${player}?`,
    replaceNote: "Pilih pemain yang dilepas. OVR dasar setelah pergantian tertulis di kanan.",
    ovrChange: (before: string, after: string) => `OVR ${before} \u2192 ${after}`,
    noPenalty: "Tanpa penalti",
    budgetAfter: (left: number) => `sisa budget ${left}`,
    cancel: "Batal",
    budget: "Sisa budget",
  },
  out: {
    title: "Perjalanan timmu selesai",
    missed: (rank: Place) =>
      `Timmu finis di peringkat ${place(rank)}, di luar enam besar. Sampai di sini musimmu, dan itu tetap cerita.`,
    playoffs: (rank: Place) => `Timmu tersingkir di playoff dan finis di peringkat ${place(rank)} liga.`,
    event: (rank: Place) =>
      `Timmu tersingkir di Kejuaraan Purnama di peringkat ${place(rank)}. Sudah sejauh itu, patut bangga.`,
    rest: "Tidak ada keputusan lagi. Sisa turnamen bisa langsung dihitung.",
    action: "Lihat ringkasan",
  },
  bracket: {
    playoffs: "Playoff liga",
    event: "Kejuaraan Purnama",
    playoffsNote: "Enam teratas lolos. Dua teratas langsung ke semifinal atas.",
    eventNote: "Dua finalis playoff melawan enam tim undangan. Kalah dua kali berarti tersingkir.",
    series: seriesName,
    stage: (stageId: string) => `Babak ${stageId.slice(1)}`,
    unknown: "Menunggu",
    next: "Berikutnya",
    mine: "Timmu",
    winner: "menang",
  },
  done: "Membuka hasil musim\u2026",
} as const
