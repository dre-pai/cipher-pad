import { webcrypto } from 'node:crypto'

type Subtle = webcrypto.SubtleCrypto
type ImportAlgorithm = Parameters<Subtle['importKey']>[2]

function rejectsAesKeyWrap(algorithm: ImportAlgorithm): boolean {
  if (typeof algorithm === 'string') {
    return algorithm === 'AES-KW'
  }
  return algorithm.name === 'AES-KW'
}

function isJsonWebKey(
  keyData: webcrypto.BufferSource | webcrypto.JsonWebKey
): keyData is webcrypto.JsonWebKey {
  return !ArrayBuffer.isView(keyData) && !(keyData instanceof ArrayBuffer)
}

function aesKwUnavailable(): Error {
  const error = new Error('AES-KW is unavailable in the Electron main process')
  error.name = 'NotSupportedError'
  return error
}

/**
 * Electron's main-process WebCrypto throws OperationError for AES-KW.
 * OpenPGP.js only switches to its JavaScript key wrap when importKey
 * reports NotSupportedError, so reject that algorithm up front.
 */
export function installElectronAesKwWorkaround(): void {
  const subtle = globalThis.crypto?.subtle
  if (!subtle || subtle.importKey.name === 'importKeyWithoutAesKw') {
    return
  }

  const nativeImportKey = subtle.importKey.bind(subtle)

  function importKeyWithoutAesKw(
    format: 'jwk',
    keyData: webcrypto.JsonWebKey,
    algorithm: ImportAlgorithm,
    extractable: boolean,
    keyUsages: readonly webcrypto.KeyUsage[]
  ): Promise<webcrypto.CryptoKey>
  function importKeyWithoutAesKw(
    format: Exclude<webcrypto.KeyFormat, 'jwk'>,
    keyData: webcrypto.BufferSource,
    algorithm: ImportAlgorithm,
    extractable: boolean,
    keyUsages: webcrypto.KeyUsage[]
  ): Promise<webcrypto.CryptoKey>
  function importKeyWithoutAesKw(
    format: webcrypto.KeyFormat,
    keyData: webcrypto.BufferSource | webcrypto.JsonWebKey,
    algorithm: ImportAlgorithm,
    extractable: boolean,
    keyUsages: readonly webcrypto.KeyUsage[]
  ): Promise<webcrypto.CryptoKey> {
    if (rejectsAesKeyWrap(algorithm)) {
      return Promise.reject(aesKwUnavailable())
    }
    if (format === 'jwk' && isJsonWebKey(keyData)) {
      return nativeImportKey(format, keyData, algorithm, extractable, keyUsages)
    }
    if (
      (format === 'raw' || format === 'pkcs8' || format === 'spki') &&
      !isJsonWebKey(keyData)
    ) {
      return nativeImportKey(format, keyData, algorithm, extractable, [...keyUsages])
    }
    return Promise.reject(new Error('Key data does not match the import format'))
  }

  subtle.importKey = importKeyWithoutAesKw
}
