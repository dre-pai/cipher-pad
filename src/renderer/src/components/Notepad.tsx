import { useMemo, useState } from 'react'
import type { StoredKeyRecord } from '../../../shared/types'
import PassphraseModal from './PassphraseModal'

interface NotepadProps {
  keys: StoredKeyRecord[]
  selectedFingerprint: string | null
  onSelectFingerprint: (fingerprint: string) => void
}

export default function Notepad({
  keys,
  selectedFingerprint,
  onSelectFingerprint
}: NotepadProps): React.JSX.Element {
  const [text, setText] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [passphrasePrompt, setPassphrasePrompt] = useState(false)

  const selectedKey = useMemo(
    () => keys.find((key) => key.fingerprint === selectedFingerprint) ?? null,
    [keys, selectedFingerprint]
  )

  const privateKeys = useMemo(
    () => keys.filter((key) => key.hasPrivateKey),
    [keys]
  )

  async function handleEncrypt(): Promise<void> {
    setError(null)
    setStatus(null)

    if (!selectedKey) {
      setError('Select a public key to encrypt to')
      return
    }
    if (!text.trim()) {
      setError('Enter text to encrypt')
      return
    }

    setBusy(true)
    try {
      const result = await window.cipherPad.encrypt({
        plaintext: text,
        recipientFingerprint: selectedKey.fingerprint
      })
      if (!result.ok) {
        setError(result.error)
        return
      }
      setText(result.data)
      setStatus(`Encrypted for ${selectedKey.userIds[0] ?? selectedKey.fingerprint}`)
    } finally {
      setBusy(false)
    }
  }

  async function runDecrypt(passphrase?: string): Promise<void> {
    if (!selectedKey || !selectedKey.hasPrivateKey) {
      setError('Select a key that has a private key for decryption')
      return
    }
    if (!text.trim()) {
      setError('Enter ciphertext to decrypt')
      return
    }

    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      const result = await window.cipherPad.decrypt({
        ciphertext: text,
        privateKeyFingerprint: selectedKey.fingerprint,
        passphrase
      })
      if (!result.ok) {
        if (result.error.toLowerCase().includes('passphrase')) {
          setPassphrasePrompt(true)
        }
        setError(result.error)
        return
      }
      setText(result.data)
      setStatus('Decrypted successfully')
      setPassphrasePrompt(false)
    } finally {
      setBusy(false)
    }
  }

  async function handleDecryptClick(): Promise<void> {
    if (!selectedKey?.hasPrivateKey) {
      setError('Select one of your private keys to decrypt')
      return
    }
    // Try without a passphrase first (unlocked keys); prompt only if required.
    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      const result = await window.cipherPad.decrypt({
        ciphertext: text,
        privateKeyFingerprint: selectedKey.fingerprint
      })
      if (result.ok) {
        setText(result.data)
        setStatus('Decrypted successfully')
        return
      }
      if (result.error.toLowerCase().includes('passphrase')) {
        setPassphrasePrompt(true)
        setError(null)
        return
      }
      setError(result.error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="panel notepad">
      <div>
        <h2>Notepad</h2>
        <p className="status">
          Encrypt to a selected public key, or decrypt with a local private key.
        </p>
      </div>

      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Write a note, then encrypt or paste ciphertext to decrypt…"
        spellCheck={false}
      />

      <div className="controls">
        <label>
          Active key
          <select
            value={selectedFingerprint ?? ''}
            onChange={(event) => onSelectFingerprint(event.target.value)}
          >
            <option value="" disabled>
              Select a key…
            </option>
            {keys.map((key) => (
              <option key={key.fingerprint} value={key.fingerprint}>
                {key.userIds[0] ?? key.fingerprint}
                {key.hasPrivateKey ? ' (private)' : ''}
              </option>
            ))}
          </select>
        </label>
        <button type="button" disabled={busy || keys.length === 0} onClick={() => void handleEncrypt()}>
          Encrypt
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy || privateKeys.length === 0}
          onClick={() => void handleDecryptClick()}
        >
          Decrypt
        </button>
      </div>

      <div className={`status ${error ? 'error' : status ? 'ok' : ''}`}>
        {error ?? status ?? ''}
      </div>

      {passphrasePrompt ? (
        <PassphraseModal
          title="Unlock private key"
          message="Enter the passphrase for the selected private key."
          onCancel={() => setPassphrasePrompt(false)}
          onSubmit={(passphrase) => {
            void runDecrypt(passphrase)
          }}
        />
      ) : null}
    </div>
  )
}
