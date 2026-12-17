import type { StoredKeyRecord } from '../../../shared/types'

interface KeyListProps {
  keys: StoredKeyRecord[]
  onDelete: (fingerprint: string) => Promise<void>
}

function shortFingerprint(fingerprint: string): string {
  if (fingerprint.length <= 16) {
    return fingerprint
  }
  return `${fingerprint.slice(0, 8)}…${fingerprint.slice(-8)}`
}

export default function KeyList({ keys, onDelete }: KeyListProps): React.JSX.Element {
  if (keys.length === 0) {
    return (
      <p className="status">No keys yet. Generate a pair or import a public or private key.</p>
    )
  }

  return (
    <div className="key-list">
      {keys.map((key) => (
        <div key={key.fingerprint} className="key-item">
          <strong>{key.userIds[0] ?? 'Unknown user'}</strong>
          <div className="key-meta">{shortFingerprint(key.fingerprint)}</div>
          <div className="row">
            <span className={`badge ${key.hasPrivateKey ? 'private' : ''}`}>
              {key.hasPrivateKey ? 'private + public' : 'public only'}
            </span>
            <button
              type="button"
              className="danger"
              onClick={() => {
                void onDelete(key.fingerprint)
              }}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
