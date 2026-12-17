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

export interface ImportedKeyMaterial {
  publicKeyArmored: string
  privateKeyArmored: string | null
  fingerprint: string
  userIds: string[]
  createdAt: string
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
  importKey: (armoredText: string) => Promise<StoredKeyRecord>
  importKeyFromFile: () => Promise<StoredKeyRecord | null>
  listKeys: () => Promise<StoredKeyRecord[]>
  deleteKey: (fingerprint: string) => Promise<void>
  encrypt: (input: EncryptInput) => Promise<CryptoOutcome>
  decrypt: (input: DecryptInput) => Promise<CryptoOutcome>
}
