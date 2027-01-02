/** FNV-1a with a final mix, so that short codes which differ in one letter still differ in every bit that is read. */
export function seedHash(text: string, salt = 0): number {
  let hash = 0x811c9dc5 ^ salt
  for (const char of text) {
    hash ^= char.codePointAt(0) ?? 0
    hash = Math.imul(hash, 0x01000193)
  }
  hash ^= hash >>> 15
  hash = Math.imul(hash, 0x2c1b3c6d)
  hash ^= hash >>> 12
  return hash >>> 0
}
