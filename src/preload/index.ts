import { contextBridge, ipcRenderer } from 'electron'
import type {
  CipherPadApi,
  CryptoOutcome,
  DecryptInput,
  EncryptInput,
  GenerateKeyInput,
  ImportPrivateKeyInput,
  StoredKeyRecord
} from '../shared/types'

const api: CipherPadApi = {
  generateKey: (input: GenerateKeyInput): Promise<StoredKeyRecord> =>
    ipcRenderer.invoke('keys:generate', input),
  importPublicKey: (armoredText: string): Promise<StoredKeyRecord> =>
    ipcRenderer.invoke('keys:importPublic', armoredText),
  importPublicKeyFromFile: (): Promise<StoredKeyRecord | null> =>
    ipcRenderer.invoke('keys:importPublicFile'),
  importPrivateKey: (input: ImportPrivateKeyInput): Promise<StoredKeyRecord> =>
    ipcRenderer.invoke('keys:importPrivate', input),
  importPrivateKeyFromFile: (passphrase?: string): Promise<StoredKeyRecord | null> =>
    ipcRenderer.invoke('keys:importPrivateFile', passphrase),
  listKeys: (): Promise<StoredKeyRecord[]> => ipcRenderer.invoke('keys:list'),
  deleteKey: (fingerprint: string): Promise<void> =>
    ipcRenderer.invoke('keys:delete', fingerprint),
  encrypt: (input: EncryptInput): Promise<CryptoOutcome> =>
    ipcRenderer.invoke('crypto:encrypt', input),
  decrypt: (input: DecryptInput): Promise<CryptoOutcome> =>
    ipcRenderer.invoke('crypto:decrypt', input)
}

contextBridge.exposeInMainWorld('cipherPad', api)
