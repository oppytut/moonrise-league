import { expect, expectTypeOf, test } from "vitest"
import { EngineError, type EngineErrorCode } from "../src/errors.ts"
import { digest } from "../src/hash.ts"
import * as engine from "../src/index.ts"
import { stream } from "../src/random.ts"
import {
  type Action,
  type Catalog,
  ENGINE_VERSION,
  HARD_BUDGET,
  MAX_REROLLS,
  ROLES,
  type Role,
  type RunState,
  type SeriesResult,
} from "../src/types.ts"

test("an action outside the contract does not fit Action", () => {
  expectTypeOf<{ t: "spin" }>().toExtend<Action>()
  expectTypeOf<{ t: "explode" }>().not.toExtend<Action>()
  expectTypeOf<{ t: "pick"; playerId: string; slot: "BOT" }>().not.toExtend<Action>()
})

test("RunState, SeriesResult and Catalog equal their Readonly versions", () => {
  expectTypeOf<RunState>().toEqualTypeOf<Readonly<RunState>>()
  expectTypeOf<SeriesResult>().toEqualTypeOf<Readonly<SeriesResult>>()
  expectTypeOf<Catalog>().toEqualTypeOf<Readonly<Catalog>>()
})

test("nested members of the contract are readonly too", () => {
  expectTypeOf<RunState["counters"]>().toEqualTypeOf<Readonly<RunState["counters"]>>()
  expectTypeOf<NonNullable<RunState["undo"]>>().toEqualTypeOf<Readonly<NonNullable<RunState["undo"]>>>()
  expectTypeOf<Catalog["leagues"][number]>().toEqualTypeOf<Readonly<Catalog["leagues"][number]>>()
  expectTypeOf<Catalog["seasons"][number]["event"]>().toEqualTypeOf<Readonly<Catalog["seasons"][number]["event"]>>()
  expectTypeOf<Extract<Action, { t: "pick" }>>().toEqualTypeOf<Readonly<Extract<Action, { t: "pick" }>>>()
})

test("constants match the contract", () => {
  expectTypeOf(ROLES).toEqualTypeOf<readonly Role[]>()
  expect(ENGINE_VERSION).toBe("1.0.0")
  expect(ROLES).toEqual(["EXP", "JGL", "MID", "GOLD", "ROAM"])
  expect(HARD_BUDGET).toBe(40)
  expect(MAX_REROLLS).toBe(2)
})

test("EngineError keeps its code and is an Error", () => {
  const error = new EngineError("ILLEGAL_ACTION", "x")
  expect(error).toBeInstanceOf(Error)
  expect(error).toBeInstanceOf(EngineError)
  expect(error.code).toBe("ILLEGAL_ACTION")
  expect(error.message).toBe("x")
  expectTypeOf(error.code).toEqualTypeOf<EngineErrorCode>()
  expectTypeOf<EngineErrorCode>().toEqualTypeOf<
    "ILLEGAL_ACTION" | "NO_LEGAL_ROSTER" | "VERSION_MISMATCH" | "BAD_CONFIG"
  >()
})

test("the package entry exports the names other packages build on", () => {
  expect(engine.EngineError).toBe(EngineError)
  expect(engine.ROLES).toBe(ROLES)
  expect(engine.ENGINE_VERSION).toBe(ENGINE_VERSION)
  expect(engine.digest).toBe(digest)
  expect(engine.stream).toBe(stream)
})
