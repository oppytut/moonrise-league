import { readdirSync, readFileSync } from "node:fs"
import type { Catalog, SkillId } from "@moonrise/engine"
import { expect, expectTypeOf, test } from "vitest"
import { type CatalogFile, validateCatalog } from "./index.ts"

const folder = new URL("../catalogs/", import.meta.url)

test.each(readdirSync(folder).filter((name) => name.endsWith(".json")))("the committed %s is valid", (name) => {
  const result = validateCatalog(readFileSync(new URL(name, folder), "utf8"))
  expect(result.ok ? [] : result.problems).toEqual([])
})

test("a parsed catalog fits the engine contract", () => {
  expectTypeOf<CatalogFile>().toExtend<Catalog>()
  expectTypeOf<CatalogFile["teams"][number]["coach"]["skill"]>().toEqualTypeOf<SkillId | null>()
})
