import { webcrypto } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { installElectronAesKwWorkaround } from '../src/main/webCryptoWorkaround'

const nativeImportKey = webcrypto.subtle.importKey.bind(webcrypto.subtle)

describe('Electron AES-KW workaround', () => {
  afterAll(() => {
    webcrypto.subtle.importKey = nativeImportKey
  })

  it('reports AES-KW as unsupported so OpenPGP can use its JavaScript implementation', async () => {
    installElectronAesKwWorkaround()

    await expect(
      webcrypto.subtle.importKey('raw', new Uint8Array(32), { name: 'AES-KW' }, false, ['wrapKey'])
    ).rejects.toMatchObject({ name: 'NotSupportedError' })
  })

  it('still imports other AES algorithms through WebCrypto', async () => {
    installElectronAesKwWorkaround()

    const key = await webcrypto.subtle.importKey(
      'raw',
      new Uint8Array(32),
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt']
    )

    expect(key.algorithm).toMatchObject({ name: 'AES-GCM' })
  })
})
