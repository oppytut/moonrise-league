import { expect, test } from "vitest"
import { validateCatalog } from "../index.ts"
import { formatCatalog, makeSample } from "./generate.ts"

const seeds = Array.from({ length: 20 }, (_, i) => `sample-test-${i}`)
const samples = seeds.map((seed) => makeSample(seed))
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)
const mean = (values: readonly number[]) => sum(values) / values.length

type Sample = (typeof samples)[number]
const teamsOf = (sample: Sample, ids: readonly string[]) => sample.teams.filter((team) => ids.includes(team.id))
const leagueTeams = (sample: Sample) => sample.seasons.map((season) => teamsOf(sample, season.teamIds))
const starterRatings = (teams: Sample["teams"]) =>
  teams.flatMap((team) => team.players.filter((player) => player.starter).map((player) => player.rating))

test("every seed gives a valid catalog, so a new seed never needs a code change", () => {
  for (const sample of samples) expect(validateCatalog(formatCatalog(sample))).toMatchObject({ ok: true })
})

test("the same seed gives the same text and another seed does not", () => {
  expect(formatCatalog(makeSample("one"))).toBe(formatCatalog(makeSample("one")))
  expect(formatCatalog(makeSample("one"))).not.toBe(formatCatalog(makeSample("two")))
})

test("formatted text parses back to the same catalog and keeps every player on one line", () => {
  const sample = makeSample("format")
  const text = formatCatalog(sample)
  expect(JSON.parse(text)).toEqual(sample)
  expect(text.split("\n").filter((line) => line.includes('"rating"'))).toHaveLength(
    sum(sample.teams.map((team) => team.players.length)),
  )
})

test("4 seasons of 8, 8, 9 and 9 teams share 9 orgs", () => {
  const seasons = leagueTeams(makeSample("shape"))
  expect(seasons.map((teams) => teams.length)).toEqual([8, 8, 9, 9])
  const orgs = seasons.map((teams) => teams.map((team) => team.orgId).sort())
  expect(new Set(orgs.flat()).size).toBe(9)
  expect(orgs[3]).toEqual(expect.arrayContaining(orgs[0] ?? []))
})

test("the order of the teams does not give their strength away", () => {
  const firstTeams = samples.map((sample) => mean(starterRatings(leagueTeams(sample)[3]?.slice(0, 1) ?? [])))
  expect(mean(firstTeams)).toBeLessThan(86)
})

test("starter ratings follow the strengths of the prototype", () => {
  const league = samples.flatMap((sample) => starterRatings(leagueTeams(sample)[3] ?? []))
  expect(mean(league)).toBeGreaterThan(82.8)
  expect(mean(league)).toBeLessThan(83.8)
  const invited = samples.flatMap((sample) =>
    starterRatings(sample.seasons.flatMap((season) => teamsOf(sample, season.event.inviteeIds))),
  )
  expect(mean(invited)).toBeGreaterThan(85.2)
  expect(mean(invited)).toBeLessThan(85.8)
  expect(Math.min(...invited)).toBe(79)
  expect(Math.max(...invited)).toBe(92)
})

test("about 60% of the players stay with their org for the next season", () => {
  const stayed = samples.flatMap((sample) => {
    const seasons = leagueTeams(sample)
    return seasons.slice(1).flatMap((teams, i) =>
      (seasons[i] ?? []).flatMap((before) => {
        const after = teams.find((team) => team.orgId === before.orgId)
        return before.players.map((player) =>
          after?.players.some((other) => other.personId === player.personId) ? 1 : 0,
        )
      }),
    )
  })
  expect(mean(stayed)).toBeGreaterThan(0.57)
  expect(mean(stayed)).toBeLessThan(0.63)
})

test("a name always means the same person, in one team per season", () => {
  for (const sample of samples) {
    const people = sample.teams.flatMap((team) => [...team.players, team.coach])
    const names = new Set(people.map((person) => person.name))
    expect(new Set(people.map((person) => person.personId)).size).toBe(names.size)
    expect(new Set(people.map((person) => `${person.personId} ${person.name}`)).size).toBe(names.size)
    for (const season of sample.seasons) {
      const playing = teamsOf(sample, [...season.teamIds, ...season.event.inviteeIds])
      const ids = playing.flatMap((team) => [...team.players, team.coach].map((person) => person.personId))
      expect(new Set(ids).size).toBe(ids.length)
    }
  }
})

test("each skill is held 3 or 4 times in the league and some coaches have none", () => {
  const skills = leagueTeams(makeSample("skills"))
    .flat()
    .map((team) => team.coach.skill)
  const counts = new Map(skills.map((skill) => [skill, skills.filter((other) => other === skill).length]))
  expect(counts.size).toBe(9)
  for (const count of counts.values()) expect([3, 4]).toContain(count)
})

test("coaches meet their old players again in another season", () => {
  for (const sample of samples) {
    const league = leagueTeams(sample).flat()
    const reunions = league.flatMap((team) => {
      const coachedBefore = league.filter(
        (other) => other.seasonId !== team.seasonId && other.coach.personId === team.coach.personId,
      )
      const pupils = new Set(coachedBefore.flatMap((other) => other.players.map((player) => player.personId)))
      const elsewhere = league.filter((other) => other.id !== team.id && !coachedBefore.includes(other))
      return elsewhere.flatMap((other) => other.players).filter((player) => pupils.has(player.personId))
    })
    expect(reunions.length).toBeGreaterThan(0)
    expect(league.some((team) => league.some((other) => movedCoach(team, other)))).toBe(true)
  }
})

const movedCoach = (a: Sample["teams"][number], b: Sample["teams"][number]) =>
  a.coach.personId === b.coach.personId && a.orgId !== b.orgId && a.seasonId !== b.seasonId

test("league records come from a full double round robin", () => {
  for (const teams of leagueTeams(makeSample("records"))) {
    const records = teams.map((team) => team.record ?? { w: 0, l: 0 })
    for (const record of records) expect(record.w + record.l).toBe(2 * (teams.length - 1))
    expect(sum(records.map((record) => record.w))).toBe(sum(records.map((record) => record.l)))
  }
})
