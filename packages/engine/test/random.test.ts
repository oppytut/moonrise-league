import * as fc from "fast-check"
import { expect, test } from "vitest"
import { EngineError } from "../src/errors.ts"
import { type Stream, stream } from "../src/random.ts"

const RUNS = { seed: 20261229, numRuns: 200 }
const seedArb = fc.stringMatching(/^[A-Za-z0-9_-]{1,64}$/)
const pathArb = fc.array(fc.oneof(fc.string({ maxLength: 8 }), fc.integer({ min: 0, max: 99 })), { maxLength: 3 })

function take(rng: Stream, count: number): number[] {
  return Array.from({ length: count }, () => rng.next())
}

function thrown(action: () => unknown): unknown {
  try {
    action()
  } catch (error) {
    return error
  }
  throw new Error("expected the action to throw")
}

test("next() reproduces the known answers of the contract", () => {
  expect(take(stream("moonrise"), 4)).toEqual([2177023880, 4173348555, 1408963135, 3232957516])
  expect(take(stream("moonrise", "wheel", 0), 4)).toEqual([2259796987, 100800908, 1397343119, 400143152])
  expect(take(stream("moonrise", "match", "r0-0"), 4)).toEqual([1786430475, 3008478838, 3622407940, 2116213296])
})

test("int(6) reproduces the known answers of the contract", () => {
  const rng = stream("moonrise", "int")
  expect(Array.from({ length: 12 }, () => rng.int(6))).toEqual([2, 2, 5, 1, 3, 0, 2, 2, 4, 0, 2, 3])
})

test("shuffle reproduces the reference Fisher-Yates from the end", () => {
  expect(stream("moonrise", "deal").shuffle([0, 1, 2, 3, 4, 5, 6])).toEqual([5, 3, 4, 6, 0, 2, 1])
  expect(stream("moonrise", "deal").shuffle(["a", "b", "c", "d", "e", "f"])).toEqual(["e", "c", "f", "d", "a", "b"])
})

test("a numeric path part is the same as its text", () => {
  expect(take(stream("moonrise", "wheel", 0), 4)).toEqual(take(stream("moonrise", "wheel", "0"), 4))
})

test("another topic path gives its own values", () => {
  expect(take(stream("moonrise", "wheel", 1), 4)).not.toEqual(take(stream("moonrise", "wheel", 0), 4))
})

test.each(["", "has space", "a".repeat(65), "bad/seed", "naive\u00e9"])(
  "seed %j is rejected with BAD_CONFIG",
  (seed) => {
    expect(thrown(() => stream(seed))).toBeInstanceOf(EngineError)
    expect(thrown(() => stream(seed))).toMatchObject({ code: "BAD_CONFIG" })
  },
)

test("a 64 character seed is accepted", () => {
  expect(take(stream("a".repeat(64)), 1)).toHaveLength(1)
})

test.each([0, 1.5, -1, 4294967297, Number.NaN])("int(%s) is rejected with BAD_CONFIG", (n) => {
  expect(thrown(() => stream("moonrise").int(n))).toBeInstanceOf(EngineError)
  expect(thrown(() => stream("moonrise").int(n))).toMatchObject({ code: "BAD_CONFIG" })
})

test("int(1) is always 0 and int(4294967296) is accepted", () => {
  expect(stream("moonrise").int(1)).toBe(0)
  expect(stream("moonrise").int(4294967296)).toBeGreaterThanOrEqual(0)
})

test("next() yields unsigned 32-bit integers", async () => {
  await fc.assert(
    fc.property(seedArb, pathArb, (seed, path) => {
      const rng = stream(seed, ...path)
      for (const value of take(rng, 16)) {
        expect(Number.isInteger(value)).toBe(true)
        expect(value).toBeGreaterThanOrEqual(0)
        expect(value).toBeLessThanOrEqual(4294967295)
      }
    }),
    RUNS,
  )
})

test("int(n) stays in 0..n-1", async () => {
  await fc.assert(
    fc.property(seedArb, fc.integer({ min: 1, max: 4294967296 }), (seed, n) => {
      const rng = stream(seed)
      for (let draw = 0; draw < 16; draw++) {
        const value = rng.int(n)
        expect(Number.isInteger(value)).toBe(true)
        expect(value).toBeGreaterThanOrEqual(0)
        expect(value).toBeLessThan(n)
      }
    }),
    RUNS,
  )
})

test("shuffle keeps every element, returns a new array and leaves its input alone", async () => {
  await fc.assert(
    fc.property(seedArb, fc.array(fc.integer({ min: -50, max: 50 }), { maxLength: 30 }), (seed, items) => {
      const before = [...items]
      const out = stream(seed).shuffle(items)
      expect(items).toEqual(before)
      expect(out).not.toBe(items)
      expect([...out].sort((a, b) => a - b)).toEqual([...items].sort((a, b) => a - b))
    }),
    RUNS,
  )
})

test("the same seed and path always give the same values", async () => {
  await fc.assert(
    fc.property(seedArb, pathArb, (seed, path) => {
      expect(take(stream(seed, ...path), 8)).toEqual(take(stream(seed, ...path), 8))
    }),
    RUNS,
  )
})
