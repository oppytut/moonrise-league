import type { Slot } from "@moonrise/engine"
import { coachSkills } from "./coach.ts"
import { ui } from "./ui.ts"

export const practice = {
  title: "Latihan",
  home: "Beranda",
  intro: "Pilih siapa saja, tanpa roda dan tanpa harga. Hasil latihan tidak dicatat di riwayat.",

  team: "Tim kamu",
  pickFor: (slot: Slot | "COACH") => (slot === "COACH" ? "Pilih pelatih (opsional)" : `Pilih ${ui.slotName[slot]}`),
  change: "Ganti",

  ovr: "OVR",
  ovrHidden: "Rating baru terlihat setelah liga dimulai, jadi OVR masih \u201c??\u201d. Yang sudah pasti ada di bawah.",
  chemistry: "Chemistry",
  chemistryRule:
    "Setiap pasangan pemain inti dari organisasi yang sama bernilai 1 poin, atau 2 poin kalau satu tim dan musim. Paling banyak 6 poin, tiap poin +0,5 OVR.",
  penalty: "Penalti",
  penaltyUnit: "Dihitung dalam OVR: tiap 1 poin rating bernilai 0,2 OVR.",
  noPenalty: "Semua pemain inti ada di peran yang pas.",

  season: (number: number, leagueName: string | null) => `${leagueName ?? ui.season} ${number}`,
  league: "Liga",
  leagueSeason: "Musim liga",
  replaced: "Tim yang digantikan timmu",
  replacedHint: "Awalnya tim ini dipilih acak. Kamu boleh ganti.",

  slotsLeft: (count: number) => `Isi ${count} slot lagi`,
  start: "Mulai liga",
  coachOptional: "Pelatih boleh kosong.",
  ready: "Rating terbuka setelah liga mulai.",

  picker: {
    search: "Cari",
    searchPlaceholder: "Nama pemain, tim, atau musim",
    season: "Musim",
    allSeasons: "Semua musim",
    role: "Peran",
    allRoles: "Semua peran",
    players: (count: number) => `${count} pemain`,
    coaches: (count: number) => `${count} pelatih`,
    empty: "Tidak ada yang cocok.",
    widenPlayers: "Hapus kata pencarian, atau pilih Semua musim dan Semua peran.",
    widenCoaches: "Hapus kata pencarian, atau pilih Semua musim.",
    reset: "Longgarkan filter",
    takenBy: (slot: Slot) => `Sudah di timmu: ${ui.slotName[slot]}`,
    unavailable: "Tidak bisa dipakai",
    clearSlot: "Kosongkan slot",
    clearCoach: "Tanpa pelatih",
    anakDidik: "Semua pelatih punya Anak Didik: pemain inti yang pernah dilatihnya dapat form +1.",
  },

  skills: coachSkills,
  noSkill: "Tanpa keahlian",
  noSkillEffect: "Hanya Anak Didik.",

  status: {
    redirecting: "Membuka halaman yang pas\u2026",
    loading: "Memuat data pemain\u2026",
    failedTitle: "Data pemain gagal dimuat",
    failed: "Periksa koneksimu, lalu coba lagi.",
    retry: "Coba lagi",
    none: "Belum ada tim latihan yang sedang disusun.",
    begin: "Mulai Latihan",
  },
} as const
