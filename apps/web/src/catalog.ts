import catalogUrl from "@moonrise/data/sample.json?url&no-inline"
import { type Catalog, digest } from "@moonrise/engine"
import { useSyncExternalStore } from "react"

export const catalogFileUrl: string = catalogUrl

export interface CatalogFile extends Catalog {
  readonly license?: string
  readonly attribution?: string
}

export type CatalogState =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | { readonly status: "ready"; readonly catalog: CatalogFile; readonly digest: string }

// Full validation runs in `pnpm test`, so the validator never ships to the browser.
const hasKnownSchema = (value: unknown): value is CatalogFile =>
  typeof value === "object" && value !== null && "schema" in value && value.schema === 1

async function fetchCatalog(): Promise<CatalogState> {
  const response = await fetch(catalogUrl)
  if (!response.ok) return { status: "failed" }
  const catalog: unknown = await response.json()
  if (!hasKnownSchema(catalog)) return { status: "failed" }
  return { status: "ready", catalog, digest: digest(catalog) }
}

const listeners = new Set<() => void>()
let state: CatalogState = { status: "loading" }
let requested = false

function publish(next: CatalogState): void {
  state = next
  for (const listener of listeners) listener()
}

function load(): void {
  requested = true
  publish({ status: "loading" })
  fetchCatalog().then(publish, () => publish({ status: "failed" }))
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (!requested) load()
  return () => listeners.delete(listener)
}

export function retryCatalog(): void {
  if (state.status === "failed") load()
}

export const useCatalog = (): CatalogState => useSyncExternalStore(subscribe, () => state)
