# CipherPad

Cross-platform desktop notepad with local PGP encryption. Built with Electron, TypeScript, React, and [OpenPGP.js](https://github.com/openpgpjs/openpgpjs).

## Features

- Generate ECC PGP key pairs (name, email, optional passphrase)
- Import public or private keys from armored text or a file
- List and delete keys stored on this machine
- Encrypt notepad text to a selected public key
- Decrypt ciphertext with a local private key (passphrase prompted when needed)

Private keys are stored under the Electron `userData` directory. When a secret is passphrase-protected (generated here or imported), CipherPad keeps that armor encrypted at rest. Secrets are never written to logs.

### Importing keys from Kleopatra / GnuPG

Best export for CipherPad:

1. **Preferred:** export the **full secret key pair** (primary + all subkeys) as ASCII-armored `.asc`, plus the matching public key if you want a separate public-only copy.
2. **Minimum for decrypt:** export the **encrypt secret subkey** (Kleopatra’s “Encrypt” secret subkey option is fine) **and** import the matching **public** key so you can encrypt to that identity.

CipherPad accepts both full secret pairs and encrypt-subkey-only secret exports (stub primary + encrypt subkey). Use ASCII armor (`.asc`), not binary `.gpg`, when pasting or importing from a file.

## Requirements

- Node.js 20+ (22 recommended)
- npm 10+

## Setup

```bash
cd /path/to/cipherpad
npm install
```

## Run (development)

```bash
npm run dev
```

This starts the Vite renderer and opens the Electron window.

## Run tests

Unit tests cover the shared crypto layer (generate, public/private import, encrypt, decrypt):

```bash
npm test
```

## Typecheck / production build

```bash
npm run typecheck
npm run build
npm start
```

`npm start` previews the production build in Electron.

## Project layout

```
src/
  main/          Electron main process + local key store
  preload/       Context-bridge API
  shared/        OpenPGP helpers + types (unit-tested)
  renderer/      React UI
tests/           Vitest crypto tests
```

## Security notes

- Keys never leave this device unless you export or copy them yourself
- Prefer a strong passphrase on every private key
- CipherPad does not sync keys or send telemetry
