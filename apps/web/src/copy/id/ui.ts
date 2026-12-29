import type { PlayerOption, Slot } from "@moonrise/engine"

type SlotKey = Slot | "COACH"
type Strength = NonNullable<PlayerOption["label"]>

const slotName: Readonly<Record<SlotKey, string>> = {
  EXP: "EXP Lane",
  JGL: "Jungler",
  MID: "Mid Lane",
  GOLD: "Gold Lane",
  ROAM: "Roamer",
  SUB: "Cadangan",
  COACH: "Pelatih",
}

const slotShort: Readonly<Record<SlotKey, string>> = {
  EXP: "EXP",
  JGL: "JGL",
  MID: "MID",
  GOLD: "GOLD",
  ROAM: "ROAM",
  SUB: "CAD",
  COACH: "Pelatih",
}

const strength: Readonly<Record<Strength, string>> = { top: "Unggulan", mid: "Mapan", base: "Pelapis" }

const signed = (value: number) => (value > 0 ? `+${value}` : `\u2212${Math.abs(value)}`)

export const ui = {
  slotName,
  slotShort,
  strength,
  signed,
  hiddenRating: "??",
  hiddenRatingSpoken: "Rating tersembunyi",
  price: (price: number) => `Harga ${price}`,
  penalty: (penalty: number) => `Penalti ${signed(penalty)}`,
  formUp: (steps: number) => `Form naik ${steps}`,
  formDown: (steps: number) => `Form turun ${steps}`,
  formFlat: "Form tetap",
  empty: "Kosong",
  close: "Tutup",
  season: "Musim",
  moons: (won: number, lost: number, left: number) => `${won} menang, ${lost} kalah, ${left} belum dimainkan`,
} as const
