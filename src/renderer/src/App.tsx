import { useCallback, useEffect, useState } from 'react'
import GenerateKeyForm from './components/GenerateKeyForm'
import ImportKeyForm from './components/ImportKeyForm'
import KeyList from './components/KeyList'
import Notepad from './components/Notepad'
import type { CipherPadApi, StoredKeyRecord } from '../../shared/types'

const DESKTOP_ONLY = 'Open the CipherPad window. This page in a browser cannot use local keys.'

function desktopApi(): CipherPadApi {
  const api = window.cipherPad
  if (!api) {
    throw new Error(DESKTOP_ONLY)
  }
  return api
}

type WorkspaceTab = 'notepad' | 'keys' | 'generate' | 'import'

const TABS: { id: WorkspaceTab; label: string }[] = [
  { id: 'notepad', label: 'Notepad' },
  { id: 'keys', label: 'Keys' },
  { id: 'generate', label: 'Generate' },
  { id: 'import', label: 'Import' }
]

export default function App(): React.JSX.Element {
  const [keys, setKeys] = useState<StoredKeyRecord[]>([])
  const [recipientFingerprints, setRecipientFingerprints] = useState<string[]>([])
  const [tab, setTab] = useState<WorkspaceTab>('notepad')
  const [busy, setBusy] = useState(false)
  const [banner, setBanner] = useState<string | null>(null)
  const [desktopAvailable, setDesktopAvailable] = useState(true)

  const refreshKeys = useCallback(async (): Promise<void> => {
    const listed = await desktopApi().listKeys()
    setKeys(listed)
    setRecipientFingerprints((current) =>
      current.filter((fingerprint) => listed.some((key) => key.fingerprint === fingerprint))
    )
  }, [])

  useEffect(() => {
    if (!window.cipherPad) {
      setDesktopAvailable(false)
      setBanner(DESKTOP_ONLY)
      return
    }
    void refreshKeys().catch(() => {
      setBanner('Failed to load keys from local store')
    })
  }, [refreshKeys])

  async function handleGenerate(input: {
    name: string
    email: string
    passphrase: string
  }): Promise<void> {
    setBusy(true)
    setBanner(null)
    try {
      const record = await desktopApi().generateKey({
        name: input.name,
        email: input.email,
        passphrase: input.passphrase || undefined
      })
      await refreshKeys()
      setRecipientFingerprints((current) =>
        current.includes(record.fingerprint) ? current : [...current, record.fingerprint]
      )
      setBanner('Key pair generated and stored locally')
    } finally {
      setBusy(false)
    }
  }

  async function selectImportedKey(record: StoredKeyRecord): Promise<void> {
    await refreshKeys()
    setRecipientFingerprints((current) =>
      current.includes(record.fingerprint) ? current : [...current, record.fingerprint]
    )
  }

  async function handleImportPublicText(armoredText: string): Promise<void> {
    setBusy(true)
    setBanner(null)
    try {
      const record = await desktopApi().importPublicKey(armoredText)
      await selectImportedKey(record)
      setBanner('Public key imported')
    } finally {
      setBusy(false)
    }
  }

  async function handleImportPublicFile(): Promise<void> {
    setBusy(true)
    setBanner(null)
    try {
      const record = await desktopApi().importPublicKeyFromFile()
      if (!record) {
        return
      }
      await selectImportedKey(record)
      setBanner('Public key imported')
    } finally {
      setBusy(false)
    }
  }

  async function handleImportPrivateText(
    armoredText: string,
    passphrase?: string
  ): Promise<void> {
    setBusy(true)
    setBanner(null)
    try {
      const record = await desktopApi().importPrivateKey({ armoredText, passphrase })
      await selectImportedKey(record)
      setBanner('Private key imported — ready to decrypt')
    } finally {
      setBusy(false)
    }
  }

  async function handleImportPrivateFile(passphrase?: string): Promise<void> {
    setBusy(true)
    setBanner(null)
    try {
      const record = await desktopApi().importPrivateKeyFromFile(passphrase)
      if (!record) {
        return
      }
      await selectImportedKey(record)
      setBanner('Private key imported — ready to decrypt')
    } finally {
      setBusy(false)
    }
  }

  function toggleRecipient(fingerprint: string): void {
    setRecipientFingerprints((current) =>
      current.includes(fingerprint)
        ? current.filter((id) => id !== fingerprint)
        : [...current, fingerprint]
    )
  }

  async function handleDelete(fingerprint: string): Promise<void> {
    setBusy(true)
    setBanner(null)
    try {
      await desktopApi().deleteKey(fingerprint)
      await refreshKeys()
      setBanner('Key removed from local store')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <h1>CipherPad</h1>
          <p>Local PGP notepad — keys stay on this machine</p>
        </div>
        <div className={`status ${banner ? (desktopAvailable ? 'ok' : 'error') : ''}`}>
          {banner ?? ''}
        </div>
      </header>

      <div className="workspace">
        <div className="tablist" role="tablist" aria-label="CipherPad">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls={`panel-${item.id}`}
              tabIndex={tab === item.id ? 0 : -1}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div
          className={`tabpanel ${tab === 'notepad' ? 'notepad-panel' : ''}`}
          role="tabpanel"
          id="panel-notepad"
          aria-labelledby="tab-notepad"
          hidden={tab !== 'notepad'}
        >
          <Notepad
            keys={keys}
            recipientFingerprints={recipientFingerprints}
            onToggleRecipient={toggleRecipient}
            onOpenGenerate={() => setTab('generate')}
          />
        </div>
        {tab === 'notepad' ? null : (
          <div className="tabpanel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === 'keys' ? (
              <div className="sheet panel">
                <h2>Keys</h2>
                <KeyList keys={keys} onDelete={handleDelete} />
              </div>
            ) : null}
            {tab === 'generate' ? (
              <div className="sheet">
                <GenerateKeyForm busy={busy} onGenerate={handleGenerate} />
              </div>
            ) : null}
            {tab === 'import' ? (
              <div className="sheet">
                <ImportKeyForm
                  busy={busy}
                  onImportPublicText={handleImportPublicText}
                  onImportPublicFile={handleImportPublicFile}
                  onImportPrivateText={handleImportPrivateText}
                  onImportPrivateFile={handleImportPrivateFile}
                />
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
