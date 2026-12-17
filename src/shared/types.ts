export interface GenerateKeyInput {
  name: string
  email: string
  passphrase?: string
}

export interface GeneratedKeyPair {
  publicKeyArmored: string
  privateKeyArmored: string
  fingerprint: string
  userId: string
  createdAt: string
}

export interface ImportedPublicKey {
  publicKeyArmored: string
  fingerprint: string
  userIds: string[]
  createdAt: string
}

export interface ImportedPrivateKey {
  publicKeyArmored: string
  privateKeyArmored: string
  fingerprint: string
  userIds: string[]
  createdAt: string
  isLocked: boolean
}

export interface ImportPrivateKeyInput {
  armoredText: string
  passphrase?: string
}

export interface StoredKeyRecord {
  id: string
  fingerprint: string
  userIds: string[]
  createdAt: string
  publicKeyArmored: string
  privateKeyArmored: string | null
  hasPrivateKey: boolean
}

export interface EncryptInput {
  plaintext: string
  recipientFingerprints: readonly string[]
}

export interface DecryptInput {
  ciphertext: string
  privateKeyFingerprint: string
  passphrase?: string
}

export interface CryptoResult {
  ok: true
  data: string
}

export interface CryptoError {
  ok: false
  error: string
}

export type CryptoOutcome = CryptoResult | CryptoError

export interface CipherPadApi {
  generateKey: (input: GenerateKeyInput) => Promise<StoredKeyRecord>
  importPublicKey: (armoredText: string) => Promise<StoredKeyRecord>
  importPublicKeyFromFile: () => Promise<StoredKeyRecord | null>
  importPrivateKey: (input: ImportPrivateKeyInput) => Promise<StoredKeyRecord>
  importPrivateKeyFromFile: (passphrase?: string) => Promise<StoredKeyRecord | null>
  listKeys: () => Promise<StoredKeyRecord[]>
  deleteKey: (fingerprint: string) => Promise<void>
  encrypt: (input: EncryptInput) => Promise<CryptoOutcome>
  decrypt: (input: DecryptInput) => Promise<CryptoOutcome>
}
