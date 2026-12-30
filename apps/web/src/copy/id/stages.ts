/** Neutral names, because one stage can hold series of both brackets. */
const stageNames: Readonly<Record<string, string>> = {
  p1: "Playoff babak 1",
  p2: "Playoff babak 2",
  p3: "Playoff babak 3",
  p4: "Playoff babak 4",
  p5: "Grand final playoff",
  e1: "Purnama babak 1",
  e2: "Purnama babak 2",
  e3: "Purnama babak 3",
  e4: "Purnama babak 4",
  e5: "Purnama babak 5",
  e6: "Grand final Purnama",
}

const seriesNames: Readonly<Record<string, string>> = {
  "p1-0": "Babak pertama",
  "p1-1": "Babak pertama",
  "p2-0": "Semifinal atas",
  "p2-1": "Semifinal atas",
  "p3-0": "Final atas",
  "p3-1": "Semifinal bawah",
  "p4-0": "Final bawah",
  "p5-0": "Grand final",
  "e1-0": "Perempat final",
  "e1-1": "Perempat final",
  "e1-2": "Perempat final",
  "e1-3": "Perempat final",
  "e2-0": "Semifinal atas",
  "e2-1": "Semifinal atas",
  "e2-2": "Bawah ronde 1",
  "e2-3": "Bawah ronde 1",
  "e3-0": "Bawah ronde 2",
  "e3-1": "Bawah ronde 2",
  "e4-0": "Final atas",
  "e4-1": "Semifinal bawah",
  "e5-0": "Final bawah",
  "e6-0": "Grand final",
}

export const stageName = (stageId: string): string => stageNames[stageId] ?? `Pekan ${stageId.slice(1)}`

export const seriesName = (seriesId: string): string => seriesNames[seriesId] ?? seriesId

/** The series within its stage, or null where the name of the stage says it all. */
export function seriesWithin(seriesId: string): string | null {
  const [stageId = ""] = seriesId.split("-")
  return stageId.startsWith("w") || stageId === "p5" || stageId === "e6" ? null : seriesName(seriesId)
}

export function matchName(seriesId: string): string {
  const [stageId = ""] = seriesId.split("-")
  return [stageName(stageId), seriesWithin(seriesId)].filter(Boolean).join(" \u00b7 ")
}
