/// <reference types="vite/client" />
import { type Action, type Catalog, digest, type RunConfig, replay } from "@moonrise/engine"

interface GoldenRun {
  readonly config: RunConfig
  readonly actions: readonly Action[]
}

const runs = import.meta.glob<GoldenRun>("../../packages/engine/test/golden/*.json", { eager: true, import: "default" })
const [catalog] = Object.values(
  import.meta.glob<Catalog>("../../packages/engine/test/fixtures/catalog.json", { eager: true, import: "default" }),
)
if (!catalog) throw new Error("the frozen catalog is missing")

function outcome({ config, actions }: GoldenRun, frozen: Catalog): string {
  try {
    const { series, table, league, event } = replay(config, actions, frozen)
    return digest({ series, table, league, event })
  } catch (error) {
    return String(error)
  }
}

const list = document.createElement("ul")
for (const [path, run] of Object.entries(runs)) {
  const item = document.createElement("li")
  item.dataset.run = path.replace(/^.*\/|\.json$/g, "")
  item.textContent = outcome(run, catalog)
  list.append(item)
}
document.body.append(list)
