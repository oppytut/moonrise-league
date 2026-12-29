import * as z from "zod"
import { type CatalogFile, CatalogSchema } from "./schema.ts"

export interface CatalogProblem {
  readonly path: string
  readonly line: number | null
  readonly message: string
}

export type Validation =
  | { readonly ok: true; readonly catalog: CatalogFile }
  | { readonly ok: false; readonly problems: readonly CatalogProblem[] }

export function validateCatalog(text: string): Validation {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    return { ok: false, problems: [{ path: "", line: null, message: error.message }] }
  }
  const result = CatalogSchema.safeParse(json)
  if (result.success) return { ok: true, catalog: result.data }

  const lineOf = indexLines(text)
  const problems = result.error.issues.flatMap((issue) => {
    const found =
      issue.code === "unrecognized_keys"
        ? issue.keys.map((key) => ({ path: [...issue.path, key], message: "unknown field" }))
        : [{ path: issue.path, message: issue.message }]
    return found.map(({ path, message }) => ({ path: z.core.toDotPath(path), line: lineOf(path), message }))
  })
  return { ok: false, problems }
}

const TOKEN = /"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g

function indexLines(json: string): (path: readonly PropertyKey[]) => number | null {
  let line = 1
  let end = 0
  const tokens = Array.from(json.matchAll(TOKEN), (match) => {
    line += json.slice(end, match.index).split("\n").length - 1
    end = match.index
    return { text: match[0], line }
  })
  const lines = new Map<string, number>()
  let next = 0

  const walk = (path: readonly PropertyKey[]) => {
    const token = tokens[next++]
    if (!token) return
    lines.set(z.core.toDotPath(path), token.line)
    if (token.text !== "{" && token.text !== "[") return
    const close = token.text === "{" ? "}" : "]"
    for (let i = 0; next < tokens.length && tokens[next]?.text !== close; i++) {
      if (close === "}") {
        const key = String(JSON.parse(tokens[next]?.text ?? '""'))
        next += 2
        walk([...path, key])
      } else walk([...path, i])
      if (tokens[next]?.text === ",") next++
    }
    next++
  }
  walk([])

  return (path) => {
    for (let length = path.length; length >= 0; length--) {
      const found = lines.get(z.core.toDotPath(path.slice(0, length)))
      if (found !== undefined) return found
    }
    return null
  }
}
