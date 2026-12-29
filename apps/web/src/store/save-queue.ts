import type { SaveKey, SaveStorage } from "./storage.ts"

export interface SaveQueueOptions {
  readonly storage: SaveStorage
  readonly onFailure: () => void
  /** Called after a write when no key has a failed write left. */
  readonly onRecovery: () => void
}

export interface SaveJob {
  readonly key: SaveKey
  /** Sees what is stored right now and gives the text to write, or null to leave the key alone. */
  readonly compose: (current: string | null) => string | null
  readonly onSaved: (text: string) => void
}

/** Runs all storage work one after another, for all keys together: a finished season is filed before the next run replaces it. */
export function createSaveQueue({ storage, onFailure, onRecovery }: SaveQueueOptions) {
  const locked = new Set<SaveKey>()
  const failing = new Set<SaveKey>()
  let stopped = false
  let tail: Promise<void> = Promise.resolve()

  const attempt = async <T>(operation: () => Promise<T>): Promise<{ readonly value: T } | null> => {
    try {
      return { value: await operation() }
    } catch {
      onFailure()
      return null
    }
  }

  const enqueue = (job: () => Promise<void>): Promise<void> => {
    tail = tail.then(job)
    return tail
  }

  const runJob = async ({ key, compose, onSaved }: SaveJob) => {
    if (stopped || locked.has(key)) return
    failing.add(key)
    const current = await attempt(() => storage.load(key))
    if (!current) return
    const text = compose(current.value)
    if (text !== null) {
      if (!(await attempt(() => storage.save(key, text)))) return
      onSaved(text)
    }
    failing.delete(key)
    if (failing.size === 0) onRecovery()
  }

  return {
    /** The first read of every key. A key that cannot be read is never written, because it may hold a season. */
    open: (takers: ReadonlyMap<SaveKey, (text: string | null) => void>) =>
      enqueue(async () => {
        const loads = [...takers].map(async ([key, take]) => {
          const current = await attempt(() => storage.load(key))
          if (current) return take(current.value)
          locked.add(key)
          failing.add(key)
        })
        await Promise.all(loads)
      }),
    reload: (key: SaveKey, take: (text: string | null) => void) =>
      enqueue(async () => {
        const current = await attempt(() => storage.load(key))
        if (current) take(current.value)
      }),
    write: (job: SaveJob) => enqueue(() => runJob(job)),
    lock: (key: SaveKey) => locked.add(key),
    stop() {
      stopped = true
    },
    isStopped: () => stopped,
    flush: () => tail,
  }
}
