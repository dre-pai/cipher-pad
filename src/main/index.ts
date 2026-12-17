import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  decryptText,
  encryptText,
  generateKeyPair,
  importPrivateKey,
  importPublicKey
} from '../shared/crypto'
import { safeLog } from '../shared/logger'
import type {
  CryptoOutcome,
  DecryptInput,
  EncryptInput,
  GenerateKeyInput,
  ImportPrivateKeyInput,
  StoredKeyRecord
} from '../shared/types'
import {
  deleteStoredKey,
  getKeyByFingerprint,
  listStoredKeys,
  upsertKey
} from './keyStore'
import { installElectronAesKwWorkaround } from './webCryptoWorkaround'

installElectronAesKwWorkaround()

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 840,
    minHeight: 600,
    title: 'CipherPad',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function toStoredRecord(input: {
  fingerprint: string
  userIds: string[]
  createdAt: string
  publicKeyArmored: string
  privateKeyArmored: string | null
}): StoredKeyRecord {
  return {
    id: input.fingerprint,
    fingerprint: input.fingerprint,
    userIds: input.userIds,
    createdAt: input.createdAt,
    publicKeyArmored: input.publicKeyArmored,
    privateKeyArmored: input.privateKeyArmored,
    hasPrivateKey: input.privateKeyArmored !== null
  }
}

function registerIpc(): void {
  ipcMain.handle('keys:list', async (): Promise<StoredKeyRecord[]> => {
    return listStoredKeys()
  })

  ipcMain.handle(
    'keys:generate',
    async (_event, input: GenerateKeyInput): Promise<StoredKeyRecord> => {
      try {
        const generated = await generateKeyPair(input)
        const record = toStoredRecord({
          fingerprint: generated.fingerprint,
          userIds: [generated.userId],
          createdAt: generated.createdAt,
          publicKeyArmored: generated.publicKeyArmored,
          privateKeyArmored: generated.privateKeyArmored
        })
        return upsertKey(record)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Key generation failed'
        safeLog.error('Key generation failed', message)
        throw error
      }
    }
  )

  ipcMain.handle(
    'keys:importPublic',
    async (_event, armoredText: string): Promise<StoredKeyRecord> => {
      const imported = await importPublicKey(armoredText)
      const record = toStoredRecord({
        fingerprint: imported.fingerprint,
        userIds: imported.userIds,
        createdAt: imported.createdAt,
        publicKeyArmored: imported.publicKeyArmored,
        privateKeyArmored: null
      })
      return upsertKey(record)
    }
  )

  ipcMain.handle('keys:importPublicFile', async (): Promise<StoredKeyRecord | null> => {
    const result = await dialog.showOpenDialog({
      title: 'Import public key',
      properties: ['openFile'],
      filters: [
        { name: 'PGP / text', extensions: ['asc', 'pgp', 'txt'] },
        { name: 'All files', extensions: ['*'] }
      ]
    })

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }

    const filePath = result.filePaths[0]
    if (!filePath) {
      return null
    }

    const armoredText = await readFile(filePath, 'utf8')
    const imported = await importPublicKey(armoredText)
    const record = toStoredRecord({
      fingerprint: imported.fingerprint,
      userIds: imported.userIds,
      createdAt: imported.createdAt,
      publicKeyArmored: imported.publicKeyArmored,
      privateKeyArmored: null
    })
    return upsertKey(record)
  })

  ipcMain.handle(
    'keys:importPrivate',
    async (_event, input: ImportPrivateKeyInput): Promise<StoredKeyRecord> => {
      try {
        const imported = await importPrivateKey(input.armoredText, input.passphrase)
        const record = toStoredRecord({
          fingerprint: imported.fingerprint,
          userIds: imported.userIds,
          createdAt: imported.createdAt,
          publicKeyArmored: imported.publicKeyArmored,
          privateKeyArmored: imported.privateKeyArmored
        })
        return upsertKey(record)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Private key import failed'
        safeLog.error('Private key import failed', message)
        throw error
      }
    }
  )

  ipcMain.handle(
    'keys:importPrivateFile',
    async (_event, passphrase?: string): Promise<StoredKeyRecord | null> => {
      const result = await dialog.showOpenDialog({
        title: 'Import private key',
        properties: ['openFile'],
        filters: [
          { name: 'PGP / text', extensions: ['asc', 'pgp', 'txt'] },
          { name: 'All files', extensions: ['*'] }
        ]
      })

      if (result.canceled || result.filePaths.length === 0) {
        return null
      }

      const filePath = result.filePaths[0]
      if (!filePath) {
        return null
      }

      try {
        const armoredText = await readFile(filePath, 'utf8')
        const imported = await importPrivateKey(armoredText, passphrase)
        const record = toStoredRecord({
          fingerprint: imported.fingerprint,
          userIds: imported.userIds,
          createdAt: imported.createdAt,
          publicKeyArmored: imported.publicKeyArmored,
          privateKeyArmored: imported.privateKeyArmored
        })
        return upsertKey(record)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Private key import failed'
        safeLog.error('Private key file import failed', message)
        throw error
      }
    }
  )

  ipcMain.handle('keys:delete', async (_event, fingerprint: string): Promise<void> => {
    await deleteStoredKey(fingerprint)
  })

  ipcMain.handle(
    'crypto:encrypt',
    async (_event, input: EncryptInput): Promise<CryptoOutcome> => {
      try {
        const fingerprints = [...new Set(input.recipientFingerprints)]
        if (fingerprints.length === 0) {
          return { ok: false, error: 'Select at least one recipient' }
        }
        const publicKeys: string[] = []
        for (const fingerprint of fingerprints) {
          const recipient = await getKeyByFingerprint(fingerprint)
          if (!recipient) {
            return { ok: false, error: 'Recipient public key not found' }
          }
          publicKeys.push(recipient.publicKeyArmored)
        }
        const data = await encryptText(input.plaintext, publicKeys)
        return { ok: true, data }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Encryption failed'
        safeLog.error('Encryption failed')
        return { ok: false, error: message }
      }
    }
  )

  ipcMain.handle(
    'crypto:decrypt',
    async (_event, input: DecryptInput): Promise<CryptoOutcome> => {
      try {
        const record = await getKeyByFingerprint(input.privateKeyFingerprint)
        if (!record || !record.privateKeyArmored) {
          return { ok: false, error: 'Private key not found' }
        }
        const data = await decryptText(
          input.ciphertext,
          record.privateKeyArmored,
          input.passphrase
        )
        return { ok: true, data }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Decryption failed'
        safeLog.error('Decryption failed')
        return { ok: false, error: message }
      }
    }
  )
}

app.whenReady().then(() => {
  registerIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
