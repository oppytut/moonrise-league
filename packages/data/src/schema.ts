import { ROLES, type SkillId } from "@moonrise/engine"
import * as z from "zod"
import { findRuleBreaks } from "./rules.ts"

const SKILLS = [
  "fast_start",
  "closer",
  "giant_slayer",
  "playoff_mode",
  "bounce_back",
  "steady_hand",
  "talent_scout",
  "world_stage",
] as const satisfies readonly SkillId[]

const RATING_RULE = "rating must be an integer from 60 to 95"

const Id = z
  .string()
  .max(40, "an id must be at most 40 characters")
  .regex(/^[a-z0-9][a-z0-9-]*$/, "an id must use lowercase letters, digits and hyphens, and not start with a hyphen")
  .refine((id) => id !== "me", 'the id "me" is reserved for the team of the player')

const Text = z.string().min(1, "must not be empty")
const Count = z.int("must be an integer").min(0, "must not be negative")
const nameUpTo = (limit: number) => {
  const rule = `a name must have 1 to ${limit} characters`
  return z.string(rule).min(1, rule).max(limit, rule)
}
const PersonName = nameUpTo(16)
const RoleName = z.enum(ROLES, `a role must be one of ${ROLES.join(", ")}`)

const Player = z.strictObject({
  id: Id,
  personId: Id,
  name: PersonName,
  teamId: Id,
  role: RoleName,
  alt: z.array(RoleName),
  rating: z.int(RATING_RULE).min(60, RATING_RULE).max(95, RATING_RULE),
  starter: z.boolean(),
})

const Coach = z.strictObject({
  id: Id,
  personId: Id,
  name: PersonName,
  teamId: Id,
  skill: z.enum(SKILLS, `a skill must be null or one of ${SKILLS.join(", ")}`).nullable(),
})

const Team = z.strictObject({
  id: Id,
  orgId: Id,
  seasonId: Id,
  name: nameUpTo(22),
  short: z.string().regex(/^[A-Z]{2,4}$/, "short must be 2 to 4 capital letters"),
  region: Text,
  record: z.strictObject({ w: Count, l: Count }).nullable(),
  players: z.array(Player),
  coach: Coach,
})

const Season = z.strictObject({
  id: Id,
  leagueId: Id,
  number: z.int("must be an integer"),
  year: z.int("must be an integer"),
  teamIds: z.array(Id).min(8, "a season needs 8 or 9 teams").max(9, "a season needs 8 or 9 teams"),
  event: z.strictObject({
    name: Text,
    format: z.literal("de8"),
    inviteeIds: z.array(Id).length(6, "an event needs exactly 6 invitees"),
  }),
})

const shared = {
  schema: z.literal(1, "schema must be 1"),
  version: Text,
  leagues: z.array(z.strictObject({ id: Id, name: Text })),
  seasons: z.array(Season),
}
const SourceUrl = z.url({ protocol: /^https?$/, error: "sourceUrl must be the web address of the source" })

const SampleCatalog = z.strictObject({
  ...shared,
  kind: z.literal("sample"),
  license: z.literal("CC0-1.0", "the license of a sample catalog must be CC0-1.0").optional(),
  attribution: Text.optional(),
  teams: z.array(Team.extend({ sourceUrl: SourceUrl.optional() })),
})

const RealCatalog = z.strictObject({
  ...shared,
  kind: z.literal("real"),
  license: z.literal("CC-BY-SA-3.0", "the license of a real catalog must be CC-BY-SA-3.0"),
  attribution: z.string("a real catalog needs an attribution").min(1, "a real catalog needs an attribution"),
  teams: z.array(Team.extend({ sourceUrl: SourceUrl })),
})

export const CatalogSchema = z
  .discriminatedUnion("kind", [SampleCatalog, RealCatalog], 'kind must be "sample" or "real"')
  .superRefine((catalog, context) => {
    for (const { path, message } of findRuleBreaks(catalog))
      context.addIssue({ code: "custom", path: [...path], message })
  })

export type CatalogFile = z.infer<typeof CatalogSchema>
