import { FormEvent, useState } from 'react'

type ImportKind = 'public' | 'private'

interface ImportKeyFormProps {
  busy: boolean
  onImportPublicText: (armoredText: string) => Promise<void>
  onImportPublicFile: () => Promise<void>
  onImportPrivateText: (armoredText: string, passphrase?: string) => Promise<void>
  onImportPrivateFile: (passphrase?: string) => Promise<void>
}

function detectKind(armoredText: string): ImportKind | null {
  const trimmed = armoredText.trim()
  if (
    trimmed.includes('BEGIN PGP PRIVATE KEY BLOCK') ||
    trimmed.includes('BEGIN PGP SECRET KEY BLOCK')
  ) {
    return 'private'
  }
  if (trimmed.includes('BEGIN PGP PUBLIC KEY BLOCK')) {
    return 'public'
  }
  return null
}

export default function ImportKeyForm({
  busy,
  onImportPublicText,
  onImportPublicFile,
  onImportPrivateText,
  onImportPrivateFile
}: ImportKeyFormProps): React.JSX.Element {
  const [kind, setKind] = useState<ImportKind>('public')
  const [armoredText, setArmoredText] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    setOk(null)

    const detected = detectKind(armoredText)
    const importKind = detected ?? kind

    try {
      if (importKind === 'private') {
        await onImportPrivateText(armoredText, passphrase || undefined)
        setArmoredText('')
        setPassphrase('')
        setOk('Private key imported')
      } else {
        await onImportPublicText(armoredText)
        setArmoredText('')
        setOk('Public key imported')
      }
      if (detected) {
        setKind(detected)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed')
    }
  }

  async function handleFileImport(): Promise<void> {
    setError(null)
    setOk(null)
    try {
      if (kind === 'private') {
        await onImportPrivateFile(passphrase || undefined)
        setPassphrase('')
        setOk('Private key imported from file')
      } else {
        await onImportPublicFile()
        setOk('Public key imported from file')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File import failed')
    }
  }

  return (
    <form className="panel" onSubmit={(event) => void handleSubmit(event)}>
      <h2>Import key</h2>
      <div className="row" role="group" aria-label="Key type">
        <button
          type="button"
          className={kind === 'public' ? undefined : 'secondary'}
          disabled={busy}
          aria-pressed={kind === 'public'}
          onClick={() => setKind('public')}
        >
          Public
        </button>
        <button
          type="button"
          className={kind === 'private' ? undefined : 'secondary'}
          disabled={busy}
          aria-pressed={kind === 'private'}
          onClick={() => setKind('private')}
        >
          Private
        </button>
      </div>
      <label>
        {kind === 'private' ? 'Armored private key' : 'Armored public key'}
        <textarea
          value={armoredText}
          onChange={(event) => setArmoredText(event.target.value)}
          placeholder={
            kind === 'private'
              ? '-----BEGIN PGP PRIVATE KEY BLOCK-----'
              : '-----BEGIN PGP PUBLIC KEY BLOCK-----'
          }
        />
      </label>
      {kind === 'private' ? (
        <label>
          Passphrase (if the secret is protected)
          <input
            type="password"
            value={passphrase}
            onChange={(event) => setPassphrase(event.target.value)}
            autoComplete="off"
            placeholder="Optional — leave blank if unprotected"
          />
        </label>
      ) : null}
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
      <p className="status">
        {kind === 'private'
          ? 'Accepts full secret key pairs and encrypt-secret-subkey exports. Passphrase-protected secrets stay encrypted at rest.'
          : 'Import a matching public key to encrypt to that identity.'}
      </p>
      <div className={`status ${error ? 'error' : ok ? 'ok' : ''}`}>
        {error ?? ok ?? ''}
      </div>
    </form>
  )
}
