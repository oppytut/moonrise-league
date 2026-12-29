import { readFileSync, writeFileSync } from "node:fs"
import { formatCatalog, makeSample } from "./sample/generate.ts"
import { validateCatalog } from "./validate.ts"

const USAGE = `usage:
  validate <file>   check a catalog and list every problem as file:line path: rule
  generate [file]   write the generated sample to the file, or print it`

const [command, file] = process.argv.slice(2)
if (command === "validate" && file) process.exitCode = validate(file)
else if (command === "generate") generate(file)
else {
  console.error(USAGE)
  process.exitCode = 2
}

function validate(path: string): 0 | 1 {
  let text: string
  try {
    text = readFileSync(path, "utf8")
  } catch (error) {
    console.error(`cannot read ${path}: ${error instanceof Error ? error.message : String(error)}`)
    return 1
  }
  const result = validateCatalog(text)
  if (result.ok) {
    const { kind, seasons, teams } = result.catalog
    console.log(`${path}: valid ${kind} catalog, ${seasons.length} seasons, ${teams.length} teams`)
    return 0
  }
  for (const { path: at, line, message } of result.problems)
    console.error(`${path}${line === null ? "" : `:${line}`} ${at ? `${at}: ` : ""}${message}`)
  return 1
}

function generate(path: string | undefined): void {
  const text = formatCatalog(makeSample())
  if (path) writeFileSync(path, text)
  else process.stdout.write(text)
}
