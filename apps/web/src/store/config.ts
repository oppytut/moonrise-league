import { ENGINE_VERSION, type Mode, type RunConfig } from "@moonrise/engine"

const newSeed = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("")

export const newConfig = (mode: Mode, catalogVersion: string): RunConfig => ({
  mode,
  draftSeed: newSeed(),
  seasonSeed: newSeed(),
  engineVersion: ENGINE_VERSION,
  catalogVersion,
})
