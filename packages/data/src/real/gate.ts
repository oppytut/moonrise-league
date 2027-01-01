export const REAL_CATALOG_FILE = "real.json"
export const PERMISSION_FILE = "PERMISSION.md"

export interface CatalogFileName {
  readonly name: string
  readonly kind: unknown
}

export function realCatalogNameProblems(entries: readonly CatalogFileName[]): readonly string[] {
  return entries.flatMap(({ name, kind }) =>
    kind === "real" && name !== REAL_CATALOG_FILE
      ? [`"${name}" holds a real catalog; real data may only live in ${REAL_CATALOG_FILE}`]
      : [],
  )
}
