import type { StoredKeyRecord } from '../../../shared/types'

interface KeyListProps {
  keys: StoredKeyRecord[]
  selectedFingerprint: string | null
  onSelect: (fingerprint: string) => void
  onDelete: (fingerprint: string) => Promise<void>
}

function shortFingerprint(fingerprint: string): string {
  if (fingerprint.length <= 16) {
    return fingerprint
  }
  return `${fingerprint.slice(0, 8)}…${fingerprint.slice(-8)}`
}

export default function KeyList({
  keys,
  selectedFingerprint,
  onSelect,
  onDelete
}: KeyListProps): React.JSX.Element {
  if (keys.length === 0) {
    return (
      <div className="panel">
        <h2>Keys</h2>
        <p className="status">No keys yet. Generate a pair or import a public key.</p>
      </div>
    )
  }

  return (
    <div className="panel">
      <h2>Keys</h2>
      <div className="key-list">
        {keys.map((key) => {
          const selected = key.fingerprint === selectedFingerprint
          return (
            <div
              key={key.fingerprint}
              className={`key-item ${selected ? 'selected' : ''}`}
              onClick={() => onSelect(key.fingerprint)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  onSelect(key.fingerprint)
                }
              }}
              role="button"
              tabIndex={0}
            >
              <strong>{key.userIds[0] ?? 'Unknown user'}</strong>
              <div className="key-meta">{shortFingerprint(key.fingerprint)}</div>
              <div className="row">
                <span className={`badge ${key.hasPrivateKey ? 'private' : ''}`}>
                  {key.hasPrivateKey ? 'private + public' : 'public only'}
                </span>
                <button
                  type="button"
                  className="danger"
                  onClick={(event) => {
                    event.stopPropagation()
                    void onDelete(key.fingerprint)
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
