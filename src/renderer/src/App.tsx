import { useCallback, useEffect, useState } from 'react'
import GenerateKeyForm from './components/GenerateKeyForm'
import ImportKeyForm from './components/ImportKeyForm'
import KeyList from './components/KeyList'
import Notepad from './components/Notepad'
import type { StoredKeyRecord } from '../../shared/types'

export default function App(): React.JSX.Element {
  const [keys, setKeys] = useState<StoredKeyRecord[]>([])
  const [selectedFingerprint, setSelectedFingerprint] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [banner, setBanner] = useState<string | null>(null)

  const refreshKeys = useCallback(async (): Promise<void> => {
    const listed = await window.cipherPad.listKeys()
    setKeys(listed)
    setSelectedFingerprint((current) => {
      if (current && listed.some((key) => key.fingerprint === current)) {
        return current
      }
      return listed[0]?.fingerprint ?? null
    })
  }, [])

  useEffect(() => {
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
      const record = await window.cipherPad.generateKey({
        name: input.name,
        email: input.email,
        passphrase: input.passphrase || undefined
      })
      await refreshKeys()
      setSelectedFingerprint(record.fingerprint)
      setBanner('Key pair generated and stored locally')
    } finally {
      setBusy(false)
    }
  }

  async function handleImportText(armoredText: string): Promise<void> {
    setBusy(true)
    setBanner(null)
    try {
      const record = await window.cipherPad.importPublicKey(armoredText)
      await refreshKeys()
      setSelectedFingerprint(record.fingerprint)
    } finally {
      setBusy(false)
    }
  }

  async function handleImportFile(): Promise<void> {
    setBusy(true)
    setBanner(null)
    try {
      const record = await window.cipherPad.importPublicKeyFromFile()
      if (!record) {
        return
      }
      await refreshKeys()
      setSelectedFingerprint(record.fingerprint)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(fingerprint: string): Promise<void> {
    setBusy(true)
    setBanner(null)
    try {
      await window.cipherPad.deleteKey(fingerprint)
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
        <div className={`status ${banner ? 'ok' : ''}`}>{banner ?? ''}</div>
      </header>

      <div className="layout">
        <aside className="sidebar">
          <GenerateKeyForm busy={busy} onGenerate={handleGenerate} />
          <ImportKeyForm
            busy={busy}
            onImportText={handleImportText}
            onImportFile={handleImportFile}
          />
          <KeyList
            keys={keys}
            selectedFingerprint={selectedFingerprint}
            onSelect={setSelectedFingerprint}
            onDelete={handleDelete}
          />
        </aside>

        <main className="main">
          <Notepad
            keys={keys}
            selectedFingerprint={selectedFingerprint}
            onSelectFingerprint={setSelectedFingerprint}
          />
        </main>
      </div>
    </div>
  )
}
