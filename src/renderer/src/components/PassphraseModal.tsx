import { FormEvent, useState } from 'react'

interface PassphraseModalProps {
  title: string
  message: string
  onCancel: () => void
  onSubmit: (passphrase: string) => void
}

export default function PassphraseModal({
  title,
  message,
  onCancel,
  onSubmit
}: PassphraseModalProps): React.JSX.Element {
  const [passphrase, setPassphrase] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    onSubmit(passphrase)
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <form className="modal" onSubmit={handleSubmit}>
        <h3>{title}</h3>
        <p className="status">{message}</p>
        <label>
          Passphrase
          <input
            type="password"
            autoFocus
            value={passphrase}
            onChange={(event) => setPassphrase(event.target.value)}
            autoComplete="off"
          />
        </label>
        <div className="row">
          <button type="submit">Unlock</button>
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
