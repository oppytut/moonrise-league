import * as z from "zod"

export const Catalog = z.object({ schema: z.literal(1), value: z.number() })
