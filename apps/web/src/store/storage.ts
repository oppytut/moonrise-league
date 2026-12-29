export const RUN_KEY = "moonrise.v1.run"
export const HISTORY_KEY = "moonrise.v1.history"
export const SETTINGS_KEY = "moonrise.v1.settings"
export const SAVE_KEYS = [RUN_KEY, HISTORY_KEY, SETTINGS_KEY] as const
export type SaveKey = (typeof SAVE_KEYS)[number]

export interface SaveStorage {
  load(key: string): Promise<string | null>
  save(key: string, value: string): Promise<void>
  onExternalChange?(listener: (key: string) => void): () => void
}

export function createMemoryStorage(initial: Readonly<Record<string, string>> = {}): SaveStorage {
  const items = new Map(Object.entries(initial))
  return {
    load: async (key) => items.get(key) ?? null,
    async save(key, value) {
      items.set(key, value)
    },
  }
}
