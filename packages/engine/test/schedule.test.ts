import { describe, expect, test } from "vitest"
import { stream } from "../src/random.ts"
import { buildSchedule } from "../src/schedule.ts"

const ids = (count: number) => Array.from({ length: count }, (_, i) => `t${i + 1}`)

describe.each([
  { teams: 8, weeks: 7, series: 56, perRound: 4, singles: 0 },
  { teams: 9, weeks: 9, series: 72, perRound: 4, singles: 2 },
])("a season of $teams teams", ({ teams, weeks, series, perRound, singles }) => {
  const seeds = ["a", "b", "c", "d", "e"]
  const schedules = seeds.map((seed) => buildSchedule(ids(teams), "t3", seed))
  const league = [...ids(teams).filter((id) => id !== "t3"), "me"].sort()

  test("has the right weeks, ids and format", () => {
    for (const schedule of schedules) {
      expect(schedule.map((week) => week.stageId)).toEqual(Array.from({ length: weeks }, (_, i) => `w${i + 1}`))
      for (const { stageId, series: played } of schedule) {
        expect(played.map(({ id, index, bestOf }) => ({ id, index, bestOf }))).toEqual(
          Array.from({ length: 2 * perRound }, (_, index) => ({ id: `${stageId}-${index}`, index, bestOf: 3 })),
        )
        expect(played.every((entry) => entry.stageId === stageId)).toBe(true)
      }
    }
  })

  test("lets every pair meet twice with sides swapped, one half apart", () => {
    for (const schedule of schedules) {
      const pairs = schedule.flatMap((week) => week.series.map((entry) => entry.teamIds.join(" v ")))
      expect(pairs).toHaveLength(series)
      expect(new Set(pairs).size).toBe(teams * (teams - 1))
      const swapped = pairs.slice(0, series / 2).map((pair) => pair.split(" v ").reverse().join(" v "))
      expect(pairs.slice(series / 2)).toEqual(swapped)
    }
  })

  test("gives nobody two series in one round and the right byes", () => {
    for (const schedule of schedules) {
      const single = new Map(league.map((id) => [id, 0]))
      for (const week of schedule) {
        const rounds = [week.series.slice(0, perRound), week.series.slice(perRound)]
        for (const round of rounds) expect(new Set(round.flatMap((entry) => entry.teamIds)).size).toBe(2 * perRound)
        const all = week.series.flatMap((entry) => entry.teamIds)
        for (const id of league) {
          const count = all.filter((teamId) => teamId === id).length
          expect(count).toBeGreaterThan(0)
          if (count === 1) single.set(id, (single.get(id) ?? 0) + 1)
        }
      }
      expect([...single.values()]).toEqual(league.map(() => singles))
    }
  })
})

test("the first round pairs the shuffled teams from the outside in", () => {
  const order = stream("moonrise", "schedule").shuffle(["t1", "t2", "me", "t4", "t5", "t6", "t7", "t8"])
  const [week] = buildSchedule(ids(8), "t3", "moonrise")
  const at = (i: number) => order.at(i)
  expect(week?.series.map((entry) => entry.teamIds)).toEqual([
    [at(0), at(7)],
    [at(1), at(6)],
    [at(2), at(5)],
    [at(3), at(4)],
    [at(0), at(6)],
    [at(7), at(5)],
    [at(1), at(4)],
    [at(2), at(3)],
  ])
})

test("the order of the given ids does not matter, the seed and the replaced team do", () => {
  const base = buildSchedule(ids(9), "t3", "a")
  expect(buildSchedule(ids(9).reverse(), "t3", "a")).toEqual(base)
  expect(buildSchedule(ids(9), "t3", "b")).not.toEqual(base)
  const renamed = JSON.parse(
    JSON.stringify(base).replaceAll('"t4"', '"x"').replaceAll('"me"', '"t3"').replaceAll('"x"', '"me"'),
  )
  expect(buildSchedule(ids(9), "t4", "a")).toEqual(renamed)
})

test.each([
  { why: "7 teams", teamIds: ids(7), replaced: "t3" },
  { why: "10 teams", teamIds: ids(10), replaced: "t3" },
  { why: "an unknown replaced team", teamIds: ids(8), replaced: "t9" },
])("$why is rejected", ({ teamIds, replaced }) => {
  expect(() => buildSchedule(teamIds, replaced, "a")).toThrow(expect.objectContaining({ code: "BAD_CONFIG" }))
})
