import { FormEvent, useState } from 'react'

interface ImportKeyFormProps {
  busy: boolean
  onImportText: (armoredText: string) => Promise<void>
  onImportFile: () => Promise<void>
}

export default function ImportKeyForm({
  busy,
  onImportText,
  onImportFile
}: ImportKeyFormProps): React.JSX.Element {
  const [armoredText, setArmoredText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    setOk(null)
    try {
      await onImportText(armoredText)
      setArmoredText('')
      setOk('Public key imported')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed')
    }
  }

  async function handleFileImport(): Promise<void> {
    setError(null)
    setOk(null)
    try {
      await onImportFile()
      setOk('Public key imported from file')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File import failed')
    }
  }

  return (
    <form className="panel" onSubmit={(event) => void handleSubmit(event)}>
      <h2>Import public key</h2>
      <label>
        Armored public key
        <textarea
          value={armoredText}
          onChange={(event) => setArmoredText(event.target.value)}
          placeholder="-----BEGIN PGP PUBLIC KEY BLOCK-----"
        />
      </label>
      <div className="row">
        <button type="submit" disabled={busy || !armoredText.trim()}>
          Import text
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => void handleFileImport()}
        >
          Import file…
        </button>
      </div>
      <div className={`status ${error ? 'error' : ok ? 'ok' : ''}`}>
        {error ?? ok ?? ''}
      </div>
    </form>
  )
}
