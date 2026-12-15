import { app } from 'electron'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { StoredKeyRecord } from '../shared/types'
import { safeLog } from '../shared/logger'

interface KeyStoreFile {
  version: 1
  keys: StoredKeyRecord[]
}

const EMPTY_STORE: KeyStoreFile = { version: 1, keys: [] }

function storePath(): string {
  return join(app.getPath('userData'), 'keys.json')
}

function isStoredKeyRecord(value: JsonObject): value is StoredKeyRecord & JsonObject {
  const userIds = value['userIds']
  return (
    typeof value['id'] === 'string' &&
    typeof value['fingerprint'] === 'string' &&
    Array.isArray(userIds) &&
    userIds.every((id): id is string => typeof id === 'string') &&
    typeof value['createdAt'] === 'string' &&
    typeof value['publicKeyArmored'] === 'string' &&
    (value['privateKeyArmored'] === null || typeof value['privateKeyArmored'] === 'string') &&
    typeof value['hasPrivateKey'] === 'boolean'
  )
}

type JsonPrimitive = string | number | boolean | null
type JsonValue = JsonPrimitive | JsonObject | JsonValue[]
interface JsonObject {
  [key: string]: JsonValue
}

function isJsonObject(value: JsonValue): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function readJson(raw: string): JsonValue | undefined {
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

function parseStore(raw: string): KeyStoreFile | null {
  const parsed = readJson(raw)
  if (parsed === undefined || !isJsonObject(parsed)) {
    return null
  }

  if (parsed['version'] !== 1) {
    return null
  }

  const keysValue = parsed['keys']
  if (!Array.isArray(keysValue)) {
    return null
  }

  const keys: StoredKeyRecord[] = []
  for (const entry of keysValue) {
    if (isJsonObject(entry) && isStoredKeyRecord(entry)) {
      keys.push(entry)
    }
  }

  return { version: 1, keys }
}

function isErrnoException(error: object): error is NodeJS.ErrnoException {
  return 'code' in error && typeof error.code === 'string'
}

async function readStore(): Promise<KeyStoreFile> {
  try {
    const raw = await readFile(storePath(), 'utf8')
    const parsed = parseStore(raw)
    if (!parsed) {
      safeLog.warn('Key store format unexpected; starting empty')
      return { ...EMPTY_STORE, keys: [] }
    }
    return parsed
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      isErrnoException(error) &&
      error.code === 'ENOENT'
    ) {
      return { ...EMPTY_STORE, keys: [] }
    }
    safeLog.error('Failed to read key store')
    throw error
  }
}

async function writeStore(store: KeyStoreFile): Promise<void> {
  const path = storePath()
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, JSON.stringify(store, null, 2), 'utf8')
}

export async function listStoredKeys(): Promise<StoredKeyRecord[]> {
  const store = await readStore()
  return store.keys
}

export async function upsertKey(record: StoredKeyRecord): Promise<StoredKeyRecord> {
  const store = await readStore()
  const index = store.keys.findIndex((key) => key.fingerprint === record.fingerprint)

  if (index >= 0) {
    const existing = store.keys[index]
    if (existing) {
      const merged: StoredKeyRecord = {
        ...existing,
        ...record,
        privateKeyArmored: record.privateKeyArmored ?? existing.privateKeyArmored,
        hasPrivateKey: Boolean(record.privateKeyArmored ?? existing.privateKeyArmored)
      }
      store.keys[index] = merged
      await writeStore(store)
      safeLog.info('Updated key', merged.fingerprint)
      return merged
    }
  }

  store.keys.push(record)
  await writeStore(store)
  safeLog.info('Stored key', record.fingerprint)
  return record
}

export async function getKeyByFingerprint(
  fingerprint: string
): Promise<StoredKeyRecord | null> {
  const store = await readStore()
  return store.keys.find((key) => key.fingerprint === fingerprint) ?? null
}

export async function deleteStoredKey(fingerprint: string): Promise<void> {
  const store = await readStore()
  store.keys = store.keys.filter((key) => key.fingerprint !== fingerprint)
  await writeStore(store)
  safeLog.info('Deleted key', fingerprint)
}
