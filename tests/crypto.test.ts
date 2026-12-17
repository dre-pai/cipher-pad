import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import {
  decryptText,
  encryptText,
  generateKeyPair,
  importPrivateKey,
  importPublicKey,
  isPrivateKeyLocked
} from '../src/shared/crypto'

const UPLOAD_PUBLIC =
  '/cursor/stores/self/uploads/slickrick22_0xDB8D9BB2569D5776_public.asc'
const UPLOAD_SECRET_SUBKEY =
  '/cursor/stores/self/uploads/slickrick22_0xDB8D9BB2569D5776_SECRET_SUBKEY_0x4134501BBA3F4E97_Encrypt.asc'

const hasKleopatraFixtures =
  existsSync(UPLOAD_PUBLIC) && existsSync(UPLOAD_SECRET_SUBKEY)

describe('crypto layer', () => {
  it('generates a key pair and reports fingerprint metadata', async () => {
    const pair = await generateKeyPair({
      name: 'Test User',
      email: 'test@example.com',
      passphrase: 'correct-horse-battery'
    })

    expect(pair.publicKeyArmored).toContain('BEGIN PGP PUBLIC KEY BLOCK')
    expect(pair.privateKeyArmored).toContain('BEGIN PGP PRIVATE KEY BLOCK')
    expect(pair.fingerprint).toMatch(/^[0-9A-F]+$/)
    expect(pair.userId).toBe('Test User <test@example.com>')
    expect(await isPrivateKeyLocked(pair.privateKeyArmored)).toBe(true)
  })

  it('generates an unlocked private key when passphrase is omitted', async () => {
    const pair = await generateKeyPair({
      name: 'Open User',
      email: 'open@example.com'
    })

    expect(await isPrivateKeyLocked(pair.privateKeyArmored)).toBe(false)
  })

  it('imports an armored public key', async () => {
    const pair = await generateKeyPair({
      name: 'Import Me',
      email: 'import@example.com',
      passphrase: 'secret'
    })

    const imported = await importPublicKey(pair.publicKeyArmored)
    expect(imported.fingerprint).toBe(pair.fingerprint)
    expect(imported.userIds[0]).toContain('Import Me')
    expect(imported.publicKeyArmored).toContain('BEGIN PGP PUBLIC KEY BLOCK')
  })

  it('rejects non-public armored text on import', async () => {
    await expect(importPublicKey('not a key')).rejects.toThrow(/armored PGP public key/i)
  })

  it('imports an unlocked private key and keeps it decryptable', async () => {
    const pair = await generateKeyPair({
      name: 'Secret Open',
      email: 'secret-open@example.com'
    })

    const imported = await importPrivateKey(pair.privateKeyArmored)
    expect(imported.fingerprint).toBe(pair.fingerprint)
    expect(imported.isLocked).toBe(false)
    expect(await isPrivateKeyLocked(imported.privateKeyArmored)).toBe(false)
    expect(imported.publicKeyArmored).toContain('BEGIN PGP PUBLIC KEY BLOCK')

    const ciphertext = await encryptText('unlocked import', imported.publicKeyArmored)
    expect(await decryptText(ciphertext, imported.privateKeyArmored)).toBe('unlocked import')
  })

  it('imports a passphrase-protected private key and keeps it locked at rest', async () => {
    const passphrase = 'keep-me-secret'
    const pair = await generateKeyPair({
      name: 'Secret Locked',
      email: 'secret-locked@example.com',
      passphrase
    })

    const imported = await importPrivateKey(pair.privateKeyArmored, passphrase)
    expect(imported.fingerprint).toBe(pair.fingerprint)
    expect(imported.isLocked).toBe(true)
    expect(await isPrivateKeyLocked(imported.privateKeyArmored)).toBe(true)

    const ciphertext = await encryptText('locked import', imported.publicKeyArmored)
    expect(await decryptText(ciphertext, imported.privateKeyArmored, passphrase)).toBe(
      'locked import'
    )
  })

  it('imports a locked private key without verifying passphrase', async () => {
    const pair = await generateKeyPair({
      name: 'Deferred Unlock',
      email: 'deferred@example.com',
      passphrase: 'later'
    })

    const imported = await importPrivateKey(pair.privateKeyArmored)
    expect(imported.isLocked).toBe(true)
    expect(await isPrivateKeyLocked(imported.privateKeyArmored)).toBe(true)
  })

  it('rejects an incorrect passphrase when verifying on private import', async () => {
    const pair = await generateKeyPair({
      name: 'Wrong Pass',
      email: 'wrong@example.com',
      passphrase: 'right-one'
    })

    await expect(importPrivateKey(pair.privateKeyArmored, 'nope')).rejects.toThrow(
      /incorrect passphrase/i
    )
  })

  it('rejects non-private armored text on private import', async () => {
    await expect(importPrivateKey('not a key')).rejects.toThrow(/armored PGP private key/i)

    const pair = await generateKeyPair({
      name: 'Public Only',
      email: 'public-only@example.com'
    })
    await expect(importPrivateKey(pair.publicKeyArmored)).rejects.toThrow(
      /armored PGP private key/i
    )
  })

  it('encrypts to a public key and decrypts with the matching private key', async () => {
    const pair = await generateKeyPair({
      name: 'Cipher User',
      email: 'cipher@example.com',
      passphrase: 'unlock-me'
    })

    const plaintext = 'Meet at the oak tree at dusk.'
    const ciphertext = await encryptText(plaintext, pair.publicKeyArmored)

    expect(ciphertext).toContain('BEGIN PGP MESSAGE')
    expect(ciphertext).not.toContain(plaintext)

    const decrypted = await decryptText(ciphertext, pair.privateKeyArmored, 'unlock-me')
    expect(decrypted).toBe(plaintext)
  })

  it('encrypts one message for multiple recipients', async () => {
    const alice = await generateKeyPair({
      name: 'Alice',
      email: 'alice@example.com',
      passphrase: 'alice-pass'
    })
    const bob = await generateKeyPair({
      name: 'Bob',
      email: 'bob@example.com'
    })

    const plaintext = 'Shared with both.'
    const ciphertext = await encryptText(plaintext, [
      alice.publicKeyArmored,
      bob.publicKeyArmored
    ])

    expect(ciphertext).toContain('BEGIN PGP MESSAGE')
    expect(await decryptText(ciphertext, alice.privateKeyArmored, 'alice-pass')).toBe(plaintext)
    expect(await decryptText(ciphertext, bob.privateKeyArmored)).toBe(plaintext)
  })

  it('decrypts without a passphrase when the private key is unlocked', async () => {
    const pair = await generateKeyPair({
      name: 'No Pass',
      email: 'nopass@example.com'
    })

    const ciphertext = await encryptText('plain note', pair.publicKeyArmored)
    const decrypted = await decryptText(ciphertext, pair.privateKeyArmored)
    expect(decrypted).toBe('plain note')
  })

  it('fails decryption with the wrong passphrase', async () => {
    const pair = await generateKeyPair({
      name: 'Locked User',
      email: 'locked@example.com',
      passphrase: 'right-pass'
    })

    const ciphertext = await encryptText('secret', pair.publicKeyArmored)
    await expect(
      decryptText(ciphertext, pair.privateKeyArmored, 'wrong-pass')
    ).rejects.toThrow()
  })

  it('requires name and valid email when generating keys', async () => {
    await expect(
      generateKeyPair({ name: '', email: 'a@b.com' })
    ).rejects.toThrow(/name/i)

    await expect(
      generateKeyPair({ name: 'A', email: 'nope' })
    ).rejects.toThrow(/email/i)
  })

  it.skipIf(!hasKleopatraFixtures)(
    'imports Kleopatra encrypt-secret-subkey export and decrypts',
    async () => {
      const publicArmored = await readFile(UPLOAD_PUBLIC, 'utf8')
      const secretArmored = await readFile(UPLOAD_SECRET_SUBKEY, 'utf8')

      const publicImported = await importPublicKey(publicArmored)
      const privateImported = await importPrivateKey(secretArmored)

      expect(privateImported.fingerprint).toBe(publicImported.fingerprint)
      expect(privateImported.isLocked).toBe(false)
      expect(privateImported.userIds[0]).toContain('slickrick22')
      expect(await isPrivateKeyLocked(privateImported.privateKeyArmored)).toBe(false)

      const plaintext = 'subkey-only decrypt check'
      const ciphertext = await encryptText(plaintext, publicImported.publicKeyArmored)
      expect(await decryptText(ciphertext, privateImported.privateKeyArmored)).toBe(plaintext)

      const ciphertextFromDerivedPublic = await encryptText(
        plaintext,
        privateImported.publicKeyArmored
      )
      expect(
        await decryptText(ciphertextFromDerivedPublic, privateImported.privateKeyArmored)
      ).toBe(plaintext)
    }
  )
})
