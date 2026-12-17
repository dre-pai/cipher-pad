import * as openpgp from 'openpgp'
import type {
  GenerateKeyInput,
  GeneratedKeyPair,
  ImportedKeyMaterial,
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

function armoredBlocks(text: string, label: string): string[] {
  const pattern = new RegExp(
    `-----BEGIN PGP ${label} BLOCK-----[\\s\\S]*?-----END PGP ${label} BLOCK-----`,
    'g'
  )
  return [...text.matchAll(pattern)].map((match) => match[0])
}

function privateKeyBlocks(text: string): string[] {
  const secretBlocks = armoredBlocks(text, 'SECRET KEY').map((block) =>
    block.replaceAll('PGP SECRET KEY BLOCK', 'PGP PRIVATE KEY BLOCK')
  )
  return [...armoredBlocks(text, 'PRIVATE KEY'), ...secretBlocks]
}

export async function importKeyMaterial(armoredText: string): Promise<ImportedKeyMaterial> {
  const trimmed = armoredText.trim()
  const publicBlocks = armoredBlocks(trimmed, 'PUBLIC KEY')
  const privateBlocks = privateKeyBlocks(trimmed)

  if (publicBlocks.length === 0 && privateBlocks.length === 0) {
    throw new Error('Expected an armored PGP public or private key')
  }
  if (publicBlocks.length > 1 || privateBlocks.length > 1) {
    throw new Error('Import one public key and one private key at a time')
  }

  const privateBlock = privateBlocks[0]
  const privateKey = privateBlock
    ? await openpgp.readPrivateKey({ armoredKey: privateBlock })
    : null
  const publicFromPrivate = privateKey ? privateKey.toPublic() : null
  const publicBlock = publicBlocks[0]
  const providedPublic = publicBlock ? await openpgp.readKey({ armoredKey: publicBlock }) : null
  const publicKey = providedPublic ?? publicFromPrivate

  if (!publicKey) {
    throw new Error('Expected an armored PGP public or private key')
  }
  if (
    providedPublic &&
    publicFromPrivate &&
    fingerprintOf(providedPublic) !== fingerprintOf(publicFromPrivate)
  ) {
    throw new Error('Public and private keys do not belong to the same key pair')
  }

  const userIds = publicKey.getUserIDs()

  return {
    publicKeyArmored: publicKey.armor(),
    privateKeyArmored: privateBlock ?? null,
    fingerprint: fingerprintOf(publicKey),
    userIds: userIds.length > 0 ? userIds : ['(no user id)'],
    createdAt: createdAtOf(publicKey)
  }
}

export async function importPublicKey(armoredText: string): Promise<ImportedPublicKey> {
  const trimmed = armoredText.trim()
  if (!trimmed.includes('BEGIN PGP PUBLIC KEY BLOCK') || privateKeyBlocks(trimmed).length > 0) {
    throw new Error('Expected an armored PGP public key')
  }

  const imported = await importKeyMaterial(trimmed)
  return {
    publicKeyArmored: imported.publicKeyArmored,
    fingerprint: imported.fingerprint,
    userIds: imported.userIds,
    createdAt: imported.createdAt
  }
}

export async function encryptText(
  plaintext: string,
  publicKeysArmored: string | readonly string[]
): Promise<string> {
  if (!plaintext) {
    throw new Error('Plaintext is empty')
  }

  const armoredKeys = typeof publicKeysArmored === 'string' ? [publicKeysArmored] : publicKeysArmored
  if (armoredKeys.length === 0) {
    throw new Error('At least one public key is required')
  }

  const publicKeys = await Promise.all(
    armoredKeys.map((armoredKey) => openpgp.readKey({ armoredKey }))
  )
  const encrypted = await openpgp.encrypt({
    message: await openpgp.createMessage({ text: plaintext }),
    encryptionKeys: publicKeys,
    format: 'armored'
  })

  if (typeof encrypted !== 'string') {
    throw new Error('Encrypted payload was not text')
  }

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
