import { contextBridge, ipcRenderer } from 'electron'
import type {
  CipherPadApi,
  CryptoOutcome,
  DecryptInput,
  EncryptInput,
  GenerateKeyInput,
  StoredKeyRecord
} from '../shared/types'

const api: CipherPadApi = {
  generateKey: (input: GenerateKeyInput): Promise<StoredKeyRecord> =>
    ipcRenderer.invoke('keys:generate', input),
  importKey: (armoredText: string): Promise<StoredKeyRecord> =>
    ipcRenderer.invoke('keys:import', armoredText),
  importKeyFromFile: (): Promise<StoredKeyRecord | null> =>
    ipcRenderer.invoke('keys:importFile'),
  listKeys: (): Promise<StoredKeyRecord[]> => ipcRenderer.invoke('keys:list'),
  deleteKey: (fingerprint: string): Promise<void> =>
    ipcRenderer.invoke('keys:delete', fingerprint),
  encrypt: (input: EncryptInput): Promise<CryptoOutcome> =>
    ipcRenderer.invoke('crypto:encrypt', input),
  decrypt: (input: DecryptInput): Promise<CryptoOutcome> =>
    ipcRenderer.invoke('crypto:decrypt', input)
}

contextBridge.exposeInMainWorld('cipherPad', api)
