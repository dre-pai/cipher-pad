const SECRET_PATTERNS = [
  /-----BEGIN PGP (PRIVATE|MESSAGE|PUBLIC) KEY BLOCK-----[\s\S]*?-----END PGP (PRIVATE|MESSAGE|PUBLIC) KEY BLOCK-----/g,
  /passphrase/gi,
  /password/gi
]

function scrub(value: string): string {
  let scrubbed = value
  for (const pattern of SECRET_PATTERNS) {
    scrubbed = scrubbed.replace(pattern, '[REDACTED]')
  }
  return scrubbed
}

function toSafeMessage(args: ReadonlyArray<string | number | boolean | null | undefined>): string {
  return args
    .map((arg) => {
      if (arg === null || arg === undefined) {
        return String(arg)
      }
      return scrub(String(arg))
    })
    .join(' ')
}

/** Safe logging helper — never emit armored keys or passphrase-like values. */
export const safeLog = {
  info(...args: ReadonlyArray<string | number | boolean | null | undefined>): void {
    console.info('[cipherpad]', toSafeMessage(args))
  },
  warn(...args: ReadonlyArray<string | number | boolean | null | undefined>): void {
    console.warn('[cipherpad]', toSafeMessage(args))
  },
  error(...args: ReadonlyArray<string | number | boolean | null | undefined>): void {
    console.error('[cipherpad]', toSafeMessage(args))
  }
}
