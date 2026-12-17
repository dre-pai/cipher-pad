import { FormEvent, useState } from 'react'
import type { StoredKeyRecord } from '../../../shared/types'

interface ImportKeyFormProps {
  busy: boolean
  onImportText: (armoredText: string) => Promise<StoredKeyRecord>
  onImportFile: () => Promise<StoredKeyRecord | null>
}

function importMessage(record: StoredKeyRecord, fromFile: boolean): string {
  const source = fromFile ? ' from file' : ''
  return record.hasPrivateKey ? `Key pair imported${source}` : `Public key imported${source}`
}

export default function ImportKeyForm({
  busy,
  onImportText,
  onImportFile
}: ImportKeyFormProps): React.JSX.Element {
  const [publicText, setPublicText] = useState('')
  const [privateText, setPrivateText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  const combined = [publicText.trim(), privateText.trim()].filter(Boolean).join('\n\n')

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    setOk(null)
    try {
      const record = await onImportText(combined)
      setPublicText('')
      setPrivateText('')
      setOk(importMessage(record, false))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed')
    }
  }

  async function handleFileImport(): Promise<void> {
    setError(null)
    setOk(null)
    try {
      const record = await onImportFile()
      if (!record) {
        return
      }
      setOk(importMessage(record, true))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File import failed')
    }
  }

  return (
    <form className="panel" onSubmit={(event) => void handleSubmit(event)}>
      <h2>Import key</h2>
      <p className="hint">
        Paste a public key, a private key, or both. A private key alone is enough — its public key
        is stored with it.
      </p>
      <label>
        Public key
        <textarea
          className="compact"
          value={publicText}
          onChange={(event) => setPublicText(event.target.value)}
          placeholder="-----BEGIN PGP PUBLIC KEY BLOCK-----"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <label>
        Private key
        <textarea
          className="compact"
          value={privateText}
          onChange={(event) => setPrivateText(event.target.value)}
          placeholder="-----BEGIN PGP PRIVATE KEY BLOCK-----"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <div className="row">
        <button type="submit" disabled={busy || !combined}>
          Import
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => void handleFileImport()}
        >
          Import files…
        </button>
      </div>
      <div className={`status ${error ? 'error' : ok ? 'ok' : ''}`}>
        {error ?? ok ?? ''}
      </div>
    </form>
  )
}
