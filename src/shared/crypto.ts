import * as openpgp from 'openpgp'
import type {
  GenerateKeyInput,
  GeneratedKeyPair,
  ImportedPublicKey
} from './types'

function formatUserId(name: string, email: string): string {
  return `${name.trim()} <${email.trim()}>`
}

function fingerprintOf(key: openpgp.Key): string {
  return key.getFingerprint().toUpperCase()
}

function createdAtOf(key: openpgp.Key): string {
  const created = key.getCreationTime()
  return created.toISOString()
}

export async function generateKeyPair(input: GenerateKeyInput): Promise<GeneratedKeyPair> {
  const name = input.name.trim()
  const email = input.email.trim()

  if (!name) {
    throw new Error('Name is required')
  }
  if (!email || !email.includes('@')) {
    throw new Error('A valid email is required')
  }

  const passphrase = input.passphrase?.length ? input.passphrase : undefined

  const { privateKey, publicKey } = await openpgp.generateKey({
    type: 'ecc',
    curve: 'curve25519Legacy',
    userIDs: [{ name, email }],
    passphrase,
    format: 'armored'
  })

  const parsedPublic = await openpgp.readKey({ armoredKey: publicKey })

  return {
    publicKeyArmored: publicKey,
    privateKeyArmored: privateKey,
    fingerprint: fingerprintOf(parsedPublic),
    userId: formatUserId(name, email),
    createdAt: createdAtOf(parsedPublic)
  }
}

export async function importPublicKey(armoredText: string): Promise<ImportedPublicKey> {
  const trimmed = armoredText.trim()
  if (!trimmed.includes('BEGIN PGP PUBLIC KEY BLOCK')) {
    throw new Error('Expected an armored PGP public key')
  }

  const key = await openpgp.readKey({ armoredKey: trimmed })
  const userIds = key.getUserIDs()

  return {
    publicKeyArmored: key.armor(),
    fingerprint: fingerprintOf(key),
    userIds: userIds.length > 0 ? userIds : ['(no user id)'],
    createdAt: createdAtOf(key)
  }
}

export async function encryptText(
  plaintext: string,
  publicKeyArmored: string
): Promise<string> {
  if (!plaintext) {
    throw new Error('Plaintext is empty')
  }

  const publicKey = await openpgp.readKey({ armoredKey: publicKeyArmored })
  const encrypted = await openpgp.encrypt({
    message: await openpgp.createMessage({ text: plaintext }),
    encryptionKeys: publicKey,
    format: 'armored'
  })

  return encrypted
}

export async function decryptText(
  ciphertext: string,
  privateKeyArmored: string,
  passphrase?: string
): Promise<string> {
  if (!ciphertext.trim()) {
    throw new Error('Ciphertext is empty')
  }

  let privateKey = await openpgp.readPrivateKey({ armoredKey: privateKeyArmored })

  if (!privateKey.isDecrypted()) {
    if (!passphrase) {
      throw new Error('Passphrase required to unlock private key')
    }
    privateKey = await openpgp.decryptKey({
      privateKey,
      passphrase
    })
  }

  const message = await openpgp.readMessage({
    armoredMessage: ciphertext.trim()
  })

  const { data } = await openpgp.decrypt({
    message,
    decryptionKeys: privateKey,
    format: 'utf8'
  })

  if (typeof data !== 'string') {
    throw new Error('Decrypted payload was not text')
  }

  return data
}

export async function isPrivateKeyLocked(privateKeyArmored: string): Promise<boolean> {
  const privateKey = await openpgp.readPrivateKey({ armoredKey: privateKeyArmored })
  return !privateKey.isDecrypted()
}
