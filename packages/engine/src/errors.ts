export type EngineErrorCode = "ILLEGAL_ACTION" | "NO_LEGAL_ROSTER" | "VERSION_MISMATCH" | "BAD_CONFIG"

export class EngineError extends Error {
  readonly code: EngineErrorCode

  constructor(code: EngineErrorCode, message: string) {
    super(message)
    this.name = "EngineError"
    this.code = code
  }
}
