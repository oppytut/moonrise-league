import { writeFileSync } from "node:fs"

const LINE_WIDTH = 120
const ppm = Array.from({ length: 401 }, (_, d) => Math.round(1000000 / (1 + Math.exp(-d / 60))))

const lines: string[] = []
let line = " "
for (const value of ppm) {
  if (`${line} ${value},`.length > LINE_WIDTH) {
    lines.push(line)
    line = " "
  }
  line += ` ${value},`
}
lines.push(line)

const file = new URL("../src/win-table.ts", import.meta.url)
writeFileSync(file, `export const WIN_PPM: readonly number[] = [\n${lines.join("\n")}\n]\n`)
