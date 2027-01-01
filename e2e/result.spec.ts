import { readFileSync } from "node:fs"
import {
  type Action,
  type Catalog,
  digest,
  findPlayer,
  findTeam,
  type Mode,
  myTeam,
  predictTable,
  ROLES,
  type RunState,
  replay,
  type SeriesResult,
  seasonMvp,
  seasonStats,
  teamOvr10,
} from "@moonrise/engine"
import { expect, type Locator, type Page, test } from "@playwright/test"
import { broadcastCopy } from "../apps/web/src/copy/id/broadcast.ts"
import { result as copy } from "../apps/web/src/copy/id/result.ts"
import { matchName, seriesName } from "../apps/web/src/copy/id/stages.ts"
import { type BotName, bots, configFor, type PlayedRun, playRun } from "../packages/engine/balance/bots.ts"

const RUN_KEY = "moonrise.v1.run"
const HISTORY_KEY = "moonrise.v1.history"

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../packages/data/catalogs/sample.json", import.meta.url), "utf8"),
)

interface Case {
  readonly mode: Mode
  readonly seasonId: string
  readonly bot: BotName
}

const CASES: readonly Case[] = [
  { mode: "normal", seasonId: "s1", bot: "clue" },
  { mode: "normal", seasonId: "s3", bot: "clue" },
  { mode: "hard", seasonId: "s2", bot: "sharp" },
  { mode: "hard", seasonId: "s4", bot: "sharp" },
  { mode: "practice", seasonId: "s2", bot: "random" },
  { mode: "practice", seasonId: "s4", bot: "random" },
]

const played = (mode: Mode, seasonId: string, bot: BotName, seed = `result-${mode}-${seasonId}`): PlayedRun =>
  playRun(configFor(mode, seed, catalog), catalog, bots[bot], { seasonId })

const stagesOf = (actions: readonly Action[]) => actions.filter(({ t }) => t === "play").length

const playerName = (playerId: string) => findPlayer(catalog, playerId).name
const teamName = (teamId: string) => (teamId === "me" ? copy.myTeam : findTeam(catalog, teamId).name)
const tenths = (ovr10: number) => (ovr10 / 10).toFixed(1).replace(".", ",")
const signed = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `\u2212${-value}` : "0")
const scoreOf = (series: SeriesResult): readonly [number, number] => [
  series.games.filter(({ winner }) => winner === 0).length,
  series.games.filter(({ winner }) => winner === 1).length,
]

function seasonOf(state: RunState) {
  const season = catalog.seasons.find(({ id }) => id === state.seasonId)
  if (!season) throw new Error(`no season ${state.seasonId}`)
  return season
}

function factsOf({ config, actions, state }: PlayedRun) {
  const place = state.league.me
  const row = state.table.find(({ teamId }) => teamId === "me")
  if (!place || !row) throw new Error("the season is not over")
  const atStart = replay(config, actions.slice(0, actions.findIndex(({ t }) => t === "start") + 1), catalog)
  const predicted = predictTable(atStart, catalog)
  const mine = state.series.filter(({ teamIds }) => teamIds.includes("me"))
  const mvp = seasonMvp(state)
  return {
    place,
    eventPlace: state.event.me ?? null,
    won: row.won,
    lost: row.lost,
    ovr10: teamOvr10(myTeam(state), null, catalog),
    predicted: predicted.findIndex(({ teamId }) => teamId === "me") + 1,
    teams: predicted.length,
    tableRank: state.table.findIndex(({ teamId }) => teamId === "me") + 1,
    mine,
    moons: mine.filter(({ stageId }) => stageId.startsWith("w")).map((s) => s.teamIds[s.winner] === "me"),
    mvp: mvp && { name: playerName(mvp.playerId), games: mvp.mvps },
  }
}

function entryOf(run: PlayedRun, finishedAt = Date.now()) {
  const { config, actions, state } = run
  const facts = factsOf(run)
  const season = seasonOf(state)
  const league = catalog.leagues.find(({ id }) => id === season.leagueId)
  const roster = [...ROLES, "SUB" as const].map((slot) => {
    const player = findPlayer(catalog, state.slots[slot] ?? "")
    return { slot, name: player.name, team: findTeam(catalog, player.teamId).name }
  })
  const coached = catalog.teams.find(({ coach }) => coach.id === state.coachId)
  const coach = coached ? [{ slot: "COACH", name: coached.coach.name, team: coached.name }] : []
  return {
    v: 1,
    finishedAt,
    config,
    actions,
    name: "Uji",
    summary: {
      mode: config.mode,
      kind: catalog.kind,
      season: `${league?.name} ${season.number}`,
      place: facts.place,
      eventPlace: facts.eventPlace,
      won: facts.won,
      lost: facts.lost,
      ovr10: facts.ovr10,
      mvp: facts.mvp?.name ?? null,
      roster: [...roster, ...coach],
      moons: facts.moons,
      digest: digest({ series: state.series, table: state.table, league: state.league, event: state.event }),
    },
  }
}

interface Saved {
  readonly run?: PlayedRun
  readonly watched?: number
  readonly history?: readonly unknown[]
}

async function openResult(page: Page, { run, watched, history = [] }: Saved) {
  const items: [string, string][] = [[HISTORY_KEY, JSON.stringify(history)]]
  if (run) {
    const { config, actions } = run
    const saved = { v: 1, savedAt: Date.now(), config, actions, name: "Uji", watched: watched ?? stagesOf(actions) }
    items.push([RUN_KEY, JSON.stringify(saved)])
  }
  await page.addInitScript((entries) => {
    if (sessionStorage.getItem("seeded")) return
    sessionStorage.setItem("seeded", "1")
    for (const [key, value] of entries) localStorage.setItem(key, value)
  }, items)
  await page.goto("/#/hasil")
  await expect(page.getByRole("heading", { level: 1, name: copy.title })).toBeVisible()
}

const readSaved = (page: Page, key: string) =>
  page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? "null"), key)

async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
}

async function capture(page: Page, name: string, fullPage = true) {
  const prefix = process.env.CAPTURE_PREFIX
  const file = `${name}-${test.info().project.name}.png`
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({
    path: prefix ? `${prefix}-${file}` : test.info().outputPath(file),
    fullPage,
    animations: "disabled",
  })
}

const current = (page: Page) => page.locator(".result > .season")
const cells = (table: Locator) =>
  table
    .locator("tbody tr:not(.sheet-table__cut)")
    .evaluateAll((rows) => rows.map((row) => [...row.children].map((cell) => cell.textContent ?? "")))

async function openTab(season: Locator, name: string) {
  await season.getByRole("tab", { name, exact: true }).click()
  const panel = season.getByRole("tabpanel", { name, exact: true })
  await expect(panel).toBeVisible()
  return panel
}

async function checkHeadline(season: Locator, run: PlayedRun) {
  const facts = factsOf(run)
  const event = seasonOf(run.state).event.name
  await expect(season.locator(".verdict__league")).toHaveText(copy.leagueHeadline(facts.place))
  await expect(season.locator(".verdict__event")).toHaveText(copy.eventHeadline(facts.eventPlace, event))
  await expect(season.locator(".verdict__moons strong")).toHaveText(copy.recordValue(facts.won, facts.lost))
  const states = await season
    .locator(".verdict__moons .moon")
    .evaluateAll((moons) => moons.map((moon) => moon.getAttribute("data-state")))
  expect(states).toEqual(facts.moons.map((won) => (won ? "win" : "loss")))
  const list = season.locator(".facts")
  await expect(list).toContainText(tenths(facts.ovr10))
  await expect(list).toContainText(copy.rankValue(facts.tableRank, facts.teams))
  await expect(list).toContainText(copy.predicted(facts.predicted))
  await expect(list).toContainText(copy.trend(facts.predicted, facts.tableRank))
  if (facts.mvp) {
    await expect(list).toContainText(facts.mvp.name)
    await expect(list).toContainText(copy.mvpGames(facts.mvp.games))
  }
}

async function checkRoster(season: Locator, { state }: PlayedRun) {
  const rows = season.locator(".roster li")
  const ids = [...ROLES, "SUB" as const].map((slot) => state.slots[slot] ?? "")
  await expect(rows).toHaveCount(ids.length + (state.coachId ? 1 : 0))
  for (const [index, id] of ids.entries()) {
    const player = findPlayer(catalog, id)
    await expect(rows.nth(index).locator("strong")).toHaveText(player.name)
    await expect(rows.nth(index).locator(".roster__rating [aria-hidden]")).toHaveText(`${player.rating}`)
  }
}

async function checkStandings(season: Locator, { state }: PlayedRun) {
  const panel = await openTab(season, copy.tabs.table)
  await expect(panel.getByText(copy.table.note)).toBeVisible()
  const rows = await cells(panel.locator("table"))
  expect(rows).toHaveLength(state.table.length)
  for (const [index, { teamId, won, lost, gameDiff }] of state.table.entries()) {
    const [rank, name, record, diff] = rows[index] ?? []
    expect([rank, record, diff]).toEqual([`${index + 1}`, `${won}\u2013${lost}`, signed(gameDiff)])
    const below = state.table[index + 1]
    const isTied = below !== undefined && below.decidedBy !== "wins"
    if (isTied) expect(won).toBe(below.won)
    expect(name).toBe(`${teamName(teamId)}${isTied ? broadcastCopy.ahead(below.decidedBy) : ""}`)
  }
}

async function checkBracket(panel: Locator, series: readonly SeriesResult[], places: RunState["league"]) {
  const shown = await panel
    .locator(".bracket__series")
    .evaluateAll((items) =>
      items.map((item) =>
        [...item.children].map((part) =>
          part.classList.contains("bracket__name")
            ? part.textContent
            : [part.firstElementChild?.firstChild?.textContent, part.lastElementChild?.textContent],
        ),
      ),
    )
  expect(shown).toEqual(
    series.map((entry) => [
      seriesName(entry.id),
      ...entry.teamIds.map((teamId, side) => [teamName(teamId), `${scoreOf(entry)[side]}`]),
    ]),
  )
  const listed = await panel
    .locator(".places li")
    .evaluateAll((items) => items.map((item) => [...item.children].map((part) => part.textContent)))
  const expected = Object.entries(places)
    .sort(([, a], [, b]) => a[0] - b[0])
    .map(([teamId, place]) => [copy.span(place), teamName(teamId)])
  expect(listed).toEqual(expected)
}

async function checkStats(season: Locator, { state }: PlayedRun) {
  const panel = await openTab(season, copy.tabs.stats)
  const mine = seasonStats(state).filter(({ teamId }) => teamId === "me")
  const rows = await cells(panel.locator("table").first())
  expect(rows.map((row) => row.join("|")).sort()).toEqual(
    mine.map((s) => [playerName(s.playerId), s.games, `${s.kills}/${s.deaths}/${s.assists}`, s.mvps].join("|")).sort(),
  )
  const most = Math.max(...seasonStats(state).map(({ mvps }) => mvps))
  const leaders = await cells(panel.locator("table").nth(1))
  expect(leaders[0]?.[3]).toBe(`${most}`)
}

async function checkMatches(season: Locator, run: PlayedRun) {
  const panel = await openTab(season, copy.tabs.matches)
  const { mine } = factsOf(run)
  const cards = panel.locator(".match")
  await expect(cards).toHaveCount(mine.length)
  const shown = await cards.evaluateAll((items) =>
    items.map((item) => ({
      stage: item.querySelector(".match__stage")?.textContent,
      opponent: item.querySelector(".match__opponent")?.textContent,
      score: item.querySelector(".match__score")?.textContent,
      mvps: [...item.querySelectorAll(".match__games li")].map(
        (game) => game.querySelector(".match__mvp")?.textContent,
      ),
    })),
  )
  expect(shown).toEqual(
    mine.map((series) => {
      const side = series.teamIds.indexOf("me")
      const score = scoreOf(series)
      return {
        stage: copy.series(matchName(series.id), series.bestOf),
        opponent: copy.matches.versus(teamName(series.teamIds[side === 0 ? 1 : 0])),
        score: `${score[side]}\u2013${score[side === 0 ? 1 : 0]}`,
        mvps: series.games.map(({ winner, mvp }) => copy.matches.mvp(playerName(series.lineups[winner][mvp]))),
      }
    }),
  )
}

async function checkTeams(season: Locator, { state }: PlayedRun) {
  const panel = await openTab(season, copy.tabs.teams)
  const { event, teamIds } = seasonOf(state)
  const cards = panel.locator(".team")
  await expect(cards).toHaveCount(teamIds.length + event.inviteeIds.length)
  const predicted = predictTable(state, catalog)
  const invited = event.inviteeIds.map((teamId) => {
    const starters = findTeam(catalog, teamId).players.filter(({ starter }) => starter)
    return { teamId, ovr10: 2 * starters.reduce((sum, { rating }) => sum + rating, 0) + 10 }
  })
  for (const { teamId, ovr10 } of [...predicted, ...invited]) {
    const card = cards.filter({ has: season.page().getByRole("heading", { name: teamName(teamId), exact: true }) })
    await expect(card.locator(".team__ovr strong")).toHaveText(tenths(ovr10))
    const league = state.league[teamId]
    if (league) await expect(card).toContainText(copy.teams.league(league))
    const place = state.event[teamId]
    if (place) await expect(card).toContainText(copy.teams.event(place, event.name))
    await expect(card.locator(".team__starters li")).toHaveCount(ROLES.length)
  }
}

for (const { mode, seasonId, bot } of CASES) {
  const teams = catalog.seasons.find(({ id }) => id === seasonId)?.teamIds.length
  test(`a finished ${mode} season ${seasonId} of ${teams} teams shows what the engine computed`, async ({ page }) => {
    const run = played(mode, seasonId, bot)
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()))
    await openResult(page, { run })
    const season = current(page)
    await checkHeadline(season, run)
    await expect(season.locator(".verdict__moons .moon")).toHaveCount(teams === 8 ? 14 : 16)
    await noSidewaysScroll(page)
    await capture(page, `${mode}-${seasonId}-fold`, false)
    await capture(page, `${mode}-${seasonId}`)

    await checkRoster(season, run)
    await checkStandings(season, run)
    await checkBracket(
      await openTab(season, copy.tabs.playoffs),
      run.state.series.filter(({ stageId }) => stageId.startsWith("p")),
      run.state.league,
    )
    await noSidewaysScroll(page)
    if (mode === "normal" && seasonId === "s3") await capture(page, "tab-playoffs")
    await checkBracket(
      await openTab(season, copy.tabs.event),
      run.state.series.filter(({ stageId }) => stageId.startsWith("e")),
      run.state.event,
    )
    await noSidewaysScroll(page)
    if (mode === "normal" && seasonId === "s3") await capture(page, "tab-event")
    await checkStats(season, run)
    await noSidewaysScroll(page)
    if (mode === "normal" && seasonId === "s3") await capture(page, "tab-stats")
    await checkMatches(season, run)
    await noSidewaysScroll(page)
    if (mode === "normal" && seasonId === "s3") await capture(page, "tab-matches")
    await checkTeams(season, run)
    await noSidewaysScroll(page)
    if (mode === "normal" && seasonId === "s3") await capture(page, "tab-teams")

    await expect(page.getByText(copy.history.device)).toBeVisible()
    expect(errors).toEqual([])
    if (mode === "practice") {
      await expect(season.getByText(copy.practiceNote)).toBeVisible()
      await expect(page.locator(".entry")).toHaveCount(0)
      expect(await readSaved(page, HISTORY_KEY)).toEqual([])
    } else {
      await expect(page.locator(".entry")).toHaveCount(1)
      await expect(page.locator(".entry")).toContainText(copy.history.current)
      const [filed] = await readSaved(page, HISTORY_KEY)
      expect(filed.summary).toEqual(entryOf(run).summary)
    }
  })
}

test("an older season opens in place with its replayed detail", async ({ page }) => {
  const newer = played("normal", "s1", "clue")
  const older = played("hard", "s4", "sharp")
  await openResult(page, { history: [entryOf(newer), entryOf(older, Date.now() - 86_400_000)] })
  const entries = page.locator(".entry")
  await expect(entries).toHaveCount(2)
  await expect(page.locator(".result > .season")).toHaveCount(0)
  await noSidewaysScroll(page)
  await capture(page, "history")

  const second = entries.nth(1)
  await second.locator("button.entry__head").click()
  await expect(second.locator("button.entry__head")).toHaveAttribute("aria-expanded", "true")
  const season = second.locator(".season")
  await checkHeadline(season, older)
  await checkStandings(season, older)
  await noSidewaysScroll(page)
  await capture(page, "history-open")

  await entries.first().locator("button.entry__head").click()
  await expect(second.locator(".season")).toHaveCount(0)
  await checkHeadline(entries.first().locator(".season"), newer)
})

test("a season from another catalog version shows its summary and says why", async ({ page }) => {
  const run = played("hard", "s2", "sharp")
  const entry = entryOf(run)
  await openResult(page, { history: [{ ...entry, config: { ...entry.config, catalogVersion: "00000000" } }] })
  await page.locator("button.entry__head").click()
  const body = page.locator(".entry__body")
  await expect(body.getByText(copy.history.changed)).toBeVisible()
  await expect(body.locator(".verdict__league")).toHaveText(copy.leagueHeadline(entry.summary.place))
  await expect(body.locator(".verdict__moons .moon")).toHaveCount(entry.summary.moons.length)
  await expect(body.locator(".facts")).toContainText(tenths(entry.summary.ovr10))
  await expect(body.locator(".roster li")).toHaveCount(entry.summary.roster.length)
  await expect(body.getByRole("tablist")).toHaveCount(0)
  await noSidewaysScroll(page)
  await capture(page, "old-version")

  await body.getByRole("button", { name: copy.history.practice }).click()
  await expect(page).toHaveURL(/#\/latihan$/)
  const saved = await readSaved(page, RUN_KEY)
  expect(saved.config.mode).toBe("practice")
  const sets = saved.actions.filter(({ t }: Action) => t === "set")
  expect(sets).toEqual(
    ROLES.concat("SUB" as never).map((slot) => ({ t: "set", slot, playerId: run.state.slots[slot] })),
  )
})

test("Practice from an old season asks before it replaces a running season", async ({ page }) => {
  const finished = played("hard", "s2", "sharp")
  const entry = entryOf(finished)
  const running = playRun(configFor("normal", "result-running", catalog), catalog, bots.clue, { until: "between" })
  await openResult(page, {
    run: running,
    watched: 0,
    history: [{ ...entry, config: { ...entry.config, catalogVersion: "00000000" } }],
  })
  await page.locator("button.entry__head").click()
  await page.getByRole("button", { name: copy.history.practice }).click()
  const dialog = page.getByRole("dialog", { name: copy.confirm.title })
  await expect(dialog).toBeVisible()
  expect((await readSaved(page, RUN_KEY)).config).toEqual(running.config)
  await dialog.getByRole("button", { name: copy.confirm.cancel }).click()
  await expect(dialog).toBeHidden()
  expect((await readSaved(page, RUN_KEY)).config).toEqual(running.config)
})

test("an ending that was not watched stays hidden", async ({ page }) => {
  const run = played("normal", "s3", "clue")
  const facts = factsOf(run)
  await openResult(page, { run, watched: stagesOf(run.actions) - 1, history: [entryOf(run)] })
  await expect(page.getByRole("heading", { name: copy.unwatched.title })).toBeVisible()
  await expect(page.locator(".season, .entry, .verdict, .moon-row")).toHaveCount(0)
  await expect(page.locator("main")).not.toContainText(copy.leagueHeadline(facts.place))
  await expect(page.locator("main")).not.toContainText(copy.recordValue(facts.won, facts.lost))
  await noSidewaysScroll(page)
  await capture(page, "unwatched")
  await page.getByRole("button", { name: copy.unwatched.action }).click()
  await expect(page).toHaveURL(/#\/musim$/)
})

for (const mode of ["normal", "hard", "practice"] as const) {
  test(`one tap starts a new ${mode} season`, async ({ page }) => {
    const run = played(mode, "s1", mode === "hard" ? "sharp" : "clue")
    await openResult(page, { run })
    await page.getByRole("button", { name: copy.again }).click()
    await expect(page).toHaveURL(mode === "practice" ? /#\/latihan$/ : /#\/draft$/)
    const saved = await readSaved(page, RUN_KEY)
    expect(saved.config.mode).toBe(mode)
    expect(saved.config.seasonSeed).not.toBe(run.config.seasonSeed)
    expect(saved.actions).toEqual([])
  })
}

test("the history is one tap away below a long season", async ({ page }) => {
  test.skip(test.info().project.name === "laptop", "the history stands beside the season there")
  const run = played("normal", "s1", "clue")
  await openResult(page, { run })
  await page.getByRole("button", { name: copy.history.jump, exact: true }).click()
  await expect(page.getByRole("heading", { name: copy.history.title })).toBeInViewport()
})

test("after Practice the team can be edited", async ({ page }) => {
  const run = played("practice", "s3", "random")
  await openResult(page, { run })
  await page.getByRole("button", { name: copy.editTeam }).click()
  await expect(page).toHaveURL(/#\/latihan$/)
  const saved = await readSaved(page, RUN_KEY)
  const state = replay(saved.config, saved.actions, catalog)
  expect(state.slots).toEqual(run.state.slots)
  expect(state.coachId).toBe(run.state.coachId)
})

test("an empty history offers a way to start", async ({ page }) => {
  await openResult(page, {})
  await expect(page.getByRole("heading", { name: copy.history.emptyTitle })).toBeVisible()
  await expect(page.getByText(copy.history.device)).toBeVisible()
  await noSidewaysScroll(page)
  await capture(page, "empty")
  await page.getByRole("button", { name: copy.history.start }).click()
  await expect(page.getByRole("button", { name: /^Normal/ })).toBeVisible()
})

async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible()
  for (let presses = 0; presses < 80; presses++) {
    if (await target.evaluate((element) => element === document.activeElement)) return
    await page.keyboard.press("Tab")
  }
  throw new Error(`the keyboard never reached ${target}`)
}

test("the result works with the keyboard alone", async ({ page }) => {
  const run = played("normal", "s1", "clue")
  const older = played("hard", "s4", "sharp")
  await openResult(page, { run, history: [entryOf(run), entryOf(older, Date.now() - 86_400_000)] })
  const season = current(page)

  await tabTo(page, season.getByRole("tab", { name: copy.tabs.table }))
  await page.keyboard.press("ArrowRight")
  await expect(season.getByRole("tab", { name: copy.tabs.playoffs })).toBeFocused()
  await expect(season.getByRole("tabpanel", { name: copy.tabs.playoffs })).toBeVisible()
  await page.keyboard.press("End")
  await expect(season.getByRole("tabpanel", { name: copy.tabs.teams })).toBeVisible()
  await capture(page, "focus", false)

  const entry = page.locator("button.entry__head")
  await tabTo(page, entry)
  await page.keyboard.press("Enter")
  await expect(entry).toHaveAttribute("aria-expanded", "true")

  await page.goto("/#/hasil")
  await page.reload()
  await tabTo(page, page.getByRole("button", { name: copy.again }))
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(/#\/draft$/)
})
