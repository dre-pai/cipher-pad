import { describe, expect, it } from 'vitest'
import {
  decryptText,
  encryptText,
  generateKeyPair,
  importKeyMaterial,
  importPublicKey,
  isPrivateKeyLocked
} from '../src/shared/crypto'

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

  it('imports a private key and derives the matching public key', async () => {
    const pair = await generateKeyPair({
      name: 'Private Import',
      email: 'private@example.com',
      passphrase: 'keep-locked'
    })

    const imported = await importKeyMaterial(pair.privateKeyArmored)
    expect(imported.fingerprint).toBe(pair.fingerprint)
    expect(imported.userIds[0]).toContain('Private Import')
    expect(imported.publicKeyArmored).toContain('BEGIN PGP PUBLIC KEY BLOCK')
    expect(imported.privateKeyArmored).toContain('BEGIN PGP PRIVATE KEY BLOCK')
    expect(await isPrivateKeyLocked(imported.privateKeyArmored ?? '')).toBe(true)

    const ciphertext = await encryptText('from the private import', imported.publicKeyArmored)
    const privateKey = imported.privateKeyArmored
    if (!privateKey) {
      throw new Error('expected a private key')
    }
    expect(await decryptText(ciphertext, privateKey, 'keep-locked')).toBe('from the private import')
  })

  it('imports a matching public and private key together', async () => {
    const pair = await generateKeyPair({
      name: 'Both Keys',
      email: 'both@example.com'
    })

    const imported = await importKeyMaterial(
      `${pair.publicKeyArmored}\n${pair.privateKeyArmored}`
    )
    expect(imported.fingerprint).toBe(pair.fingerprint)
    expect(imported.privateKeyArmored).toContain('BEGIN PGP PRIVATE KEY BLOCK')

    const ciphertext = await encryptText('both sides', imported.publicKeyArmored)
    const privateKey = imported.privateKeyArmored
    if (!privateKey) {
      throw new Error('expected a private key')
    }
    expect(await decryptText(ciphertext, privateKey)).toBe('both sides')
  })

  it('accepts a secret-key armor header as a private key', async () => {
    const pair = await generateKeyPair({
      name: 'Secret Header',
      email: 'secret@example.com',
      passphrase: 'header-pass'
    })
    const secretArmor = pair.privateKeyArmored.replaceAll(
      'PGP PRIVATE KEY BLOCK',
      'PGP SECRET KEY BLOCK'
    )

    const imported = await importKeyMaterial(secretArmor)
    expect(imported.fingerprint).toBe(pair.fingerprint)
    expect(imported.privateKeyArmored).toContain('BEGIN PGP PRIVATE KEY BLOCK')
  })

  it('rejects a public key that does not match the private key', async () => {
    const alice = await generateKeyPair({
      name: 'Alice',
      email: 'alice-mismatch@example.com'
    })
    const bob = await generateKeyPair({
      name: 'Bob',
      email: 'bob-mismatch@example.com'
    })

    await expect(
      importKeyMaterial(`${alice.publicKeyArmored}\n${bob.privateKeyArmored}`)
    ).rejects.toThrow(/same key pair/i)
  })

  it('rejects more than one key of the same kind', async () => {
    const alice = await generateKeyPair({
      name: 'Alice',
      email: 'alice-two@example.com'
    })
    const bob = await generateKeyPair({
      name: 'Bob',
      email: 'bob-two@example.com'
    })

    await expect(
      importKeyMaterial(`${alice.publicKeyArmored}\n${bob.publicKeyArmored}`)
    ).rejects.toThrow(/one public key and one private key/i)
  })

  it('rejects text that contains no key', async () => {
    await expect(importKeyMaterial('not a key')).rejects.toThrow(/armored PGP public or private key/i)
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
})
