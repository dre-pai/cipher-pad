import { useState } from 'react'
import type { CryptoOutcome, StoredKeyRecord } from '../../../shared/types'
import PassphraseModal from './PassphraseModal'

interface NotepadProps {
  keys: StoredKeyRecord[]
  recipientFingerprints: readonly string[]
  onToggleRecipient: (fingerprint: string) => void
  onOpenGenerate: () => void
}

function keyLabel(key: StoredKeyRecord): string {
  return key.userIds[0] ?? key.fingerprint.slice(0, 8)
}

export default function Notepad({
  keys,
  recipientFingerprints,
  onToggleRecipient,
  onOpenGenerate
}: NotepadProps): React.JSX.Element {
  const [text, setText] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [passphraseKey, setPassphraseKey] = useState<StoredKeyRecord | null>(null)

  const recipients = keys.filter((key) => recipientFingerprints.includes(key.fingerprint))
  const decryptKeys = recipients.filter((key) => key.hasPrivateKey)

  async function handleEncrypt(): Promise<void> {
    setError(null)
    setStatus(null)

    if (recipients.length === 0) {
      setError('Choose at least one recipient')
      return
    }
    if (!text.trim()) {
      setError('Enter text to encrypt')
      return
    }

    setBusy(true)
    try {
      if (!window.cipherPad) {
        setError('Open the CipherPad window. This page in a browser cannot use local keys.')
        return
      }
      const result = await window.cipherPad.encrypt({
        plaintext: text,
        recipientFingerprints: recipients.map((key) => key.fingerprint)
      })
      if (!result.ok) {
        setError(result.error)
        return
      }
      setText(result.data)
      const names = recipients.map((key) => keyLabel(key))
      setStatus(names.length === 1 ? `Encrypted for ${names[0]}` : `Encrypted for ${names.join(', ')}`)
    } finally {
      setBusy(false)
    }
  }

  async function decryptWith(key: StoredKeyRecord, passphrase?: string): Promise<CryptoOutcome> {
    return window.cipherPad.decrypt({
      ciphertext: text,
      privateKeyFingerprint: key.fingerprint,
      passphrase
    })
  }

  function applyDecryptResult(result: CryptoOutcome): result is Extract<CryptoOutcome, { ok: true }> {
    if (!result.ok) {
      return false
    }
    setText(result.data)
    setStatus('Decrypted successfully')
    setPassphraseKey(null)
    return true
  }

  async function runDecrypt(key: StoredKeyRecord, passphrase?: string): Promise<void> {
    if (!text.trim()) {
      setError('Enter ciphertext to decrypt')
      return
    }

    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      if (!window.cipherPad) {
        setError('Open the CipherPad window. This page in a browser cannot use local keys.')
        return
      }
      const result = await decryptWith(key, passphrase)
      if (applyDecryptResult(result)) {
        return
      }
      setError(result.error)
    } finally {
      setBusy(false)
    }
  }

  async function handleDecryptClick(): Promise<void> {
    if (decryptKeys.length === 0) {
      setError('Select a key that includes a private key')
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
      if (!window.cipherPad) {
        setError('Open the CipherPad window. This page in a browser cannot use local keys.')
        return
      }

      const needsPassphrase: StoredKeyRecord[] = []
      let lastError = 'Decryption failed'
      for (const key of decryptKeys) {
        const result = await decryptWith(key)
        if (applyDecryptResult(result)) {
          return
        }
        lastError = result.error
        if (result.error.toLowerCase().includes('passphrase')) {
          needsPassphrase.push(key)
        }
      }

      if (needsPassphrase.length === 1) {
        const lockedKey = needsPassphrase[0]
        if (lockedKey) {
          setPassphraseKey(lockedKey)
          setError(null)
          return
        }
      }
      if (needsPassphrase.length > 1) {
        setError('Select one private key to decrypt')
        return
      }
      setError(lastError)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="notepad">
      <textarea
        value={text}
        autoFocus={text.trim().length === 0}
        onChange={(event) => setText(event.target.value)}
        placeholder="Write a note…"
        spellCheck={false}
        aria-label="Note"
      />

      <div className="notepad-bar">
        <div className="recipients" role="group" aria-label="Keys for encrypt and decrypt">
          {keys.length === 0 ? (
            <button type="button" className="secondary" onClick={onOpenGenerate}>
              Add a key
            </button>
          ) : (
            keys.map((key) => {
              const selected = recipientFingerprints.includes(key.fingerprint)
              return (
                <button
                  key={key.fingerprint}
                  type="button"
                  className={`chip ${selected ? 'on' : ''}`}
                  aria-pressed={selected}
                  onClick={() => onToggleRecipient(key.fingerprint)}
                >
                  {keyLabel(key)}
                </button>
              )
            })
          )}
        </div>

        <div className="controls">
          <button
            type="button"
            disabled={busy || recipients.length === 0}
            onClick={() => void handleEncrypt()}
          >
            Encrypt
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy || decryptKeys.length === 0}
            onClick={() => void handleDecryptClick()}
          >
            Decrypt
          </button>
          <div className={`status ${error ? 'error' : status ? 'ok' : ''}`}>{error ?? status ?? ''}</div>
        </div>
      </div>

      {passphraseKey ? (
        <PassphraseModal
          title="Unlock private key"
          message={`Enter the passphrase for ${keyLabel(passphraseKey)}.`}
          onCancel={() => setPassphraseKey(null)}
          onSubmit={(passphrase) => {
            void runDecrypt(passphraseKey, passphrase)
          }}
        />
      ) : null}
    </div>
  )
}
