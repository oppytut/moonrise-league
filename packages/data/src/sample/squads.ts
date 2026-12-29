import { ROLES, type Role, type Stream, stream } from "@moonrise/engine"
import type { Club } from "./clubs.ts"

export interface Person {
  readonly name: string
  readonly role: Role
  readonly alt: readonly Role[]
}

export interface Member {
  readonly person: Person
  readonly starter: boolean
}

export interface Circuit {
  readonly seed: string
  readonly name: string
  /** The clubs that play in each season. */
  readonly seasons: readonly (readonly Club[])[]
  readonly maxReserves: number
}

const STAY_PERCENT = 61
const TRANSFER_PERCENT = 50

export function pick<T>(items: readonly T[], rng: Stream): T {
  const item = items[rng.int(items.length)]
  if (item === undefined) throw new RangeError("cannot pick from an empty list")
  return item
}

export function buildSquads({ seed, name, seasons, maxReserves }: Circuit): ReadonlyMap<Club, readonly Member[]>[] {
  const clubs = [...new Set(seasons.flat())]
  const unused = new Map(
    clubs.map((club) => [club, stream(seed, name, "names", club.short).shuffle(club.nicknames)] as const),
  )
  const latest = new Map<Club, readonly Member[]>()
  let market: { readonly person: Person; readonly from: Club }[] = []

  const rookie = (club: Club, role: Role, rng: Stream): Person => {
    const names = [club, ...clubs].map((source) => unused.get(source) ?? []).find((list) => list.length > 0)
    const nickname = names?.pop()
    if (nickname === undefined) throw new Error(`no nickname left in the ${name} circuit`)
    const second = rng.int(5) === 0 ? pick(ROLES, rng) : role
    return { name: nickname, role, alt: second === role ? [] : [second] }
  }

  const sign = (club: Club, role: Role, rng: Stream): Person => {
    const agent = market.find((candidate) => candidate.person.role === role && candidate.from !== club)
    if (!agent || rng.int(100) >= TRANSFER_PERCENT) return rookie(club, role, rng)
    market = market.filter((candidate) => candidate !== agent)
    return agent.person
  }

  return seasons.map((playing, season) => {
    const rng = stream(seed, name, "moves", season)
    const kept = new Map<Club, readonly Member[]>()
    for (const club of playing) {
      const squad = (latest.get(club) ?? []).map((member) => ({ member, stays: rng.int(100) < STAY_PERCENT }))
      kept.set(
        club,
        squad.filter(({ stays }) => stays).map(({ member }) => member),
      )
      market.push(...squad.filter(({ stays }) => !stays).map(({ member }) => ({ person: member.person, from: club })))
    }
    market = rng.shuffle(market)

    return new Map(
      playing.map((club) => {
        const staying = kept.get(club) ?? []
        const starters = ROLES.map((role) => {
          const sameRole = staying.filter(({ person }) => person.role === role)
          const holder = sameRole.find((member) => member.starter) ?? sameRole[0]
          return holder?.person ?? sign(club, role, rng)
        })
        const bench = staying.map(({ person }) => person).filter((person) => !starters.includes(person))
        const seats = 1 + rng.int(maxReserves)
        const reserves = bench.slice(0, seats)
        market.push(...bench.slice(seats).map((person) => ({ person, from: club })))
        while (reserves.length < seats) reserves.push(sign(club, pick(ROLES, rng), rng))

        const squad = [
          ...starters.map((person) => ({ person, starter: true })),
          ...reserves.map((person) => ({ person, starter: false })),
        ]
        latest.set(club, squad)
        return [club, squad] as const
      }),
    )
  })
}
