import type { CipherPadApi } from '../shared/types'

declare global {
  interface Window {
    cipherPad: CipherPadApi
  }
}

export {}
