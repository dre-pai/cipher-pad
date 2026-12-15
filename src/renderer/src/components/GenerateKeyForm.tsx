import { FormEvent, useState } from 'react'

interface GenerateKeyFormProps {
  busy: boolean
  onGenerate: (input: {
    name: string
    email: string
    passphrase: string
  }) => Promise<void>
}

export default function GenerateKeyForm({
  busy,
  onGenerate
}: GenerateKeyFormProps): React.JSX.Element {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    try {
      await onGenerate({ name, email, passphrase })
      setName('')
      setEmail('')
      setPassphrase('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Key generation failed')
    }
  }

  return (
    <form className="panel" onSubmit={(event) => void handleSubmit(event)}>
      <h2>Generate key pair</h2>
      <div className="form-grid">
        <label>
          Name
          <input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ada Lovelace"
          />
        </label>
        <label>
          Email
          <input
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="ada@example.com"
          />
        </label>
        <label>
          Passphrase (optional, recommended)
          <input
            type="password"
            value={passphrase}
            onChange={(event) => setPassphrase(event.target.value)}
            autoComplete="new-password"
          />
        </label>
      </div>
      <div className="row">
        <button type="submit" disabled={busy}>
          {busy ? 'Generating…' : 'Generate'}
        </button>
      </div>
      <div className={`status ${error ? 'error' : ''}`}>{error ?? ''}</div>
    </form>
  )
}
