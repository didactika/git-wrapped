---
title: "Encrypted instance"
summary: "Publish private data encrypted, one key for each person, and deliver the keys through personal links or the sign-in service."
order: 30
---

With `encrypt: true` each person's data is encrypted with AES-GCM using a key derived from a master secret and their id. The site publishes only ciphertext, with file names that do not reveal who they belong to, and no list of people. Use it when the data must not be readable by anyone who can reach the site.

## 1. Create the master secret

The master secret is 43 characters or more in base64url (at least 256 bits). Keep it as a secret of your build environment:

```sh
WRAPPED_MASTER_KEY=<43 characters in base64url>
```

Without it a new random secret is generated on every build and all earlier keys stop working. A shorter value stops the build.

## 2. Build with a keys file

```sh
WRAPPED_MASTER_KEY=<43 characters in base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

`--keys-out` must lie outside the site folder, or the build stops. It writes two files next to each other:

| File | Holds | Used for |
|---|---|---|
| `keys.json` | The master secret and, for each person, their file, key and personal link (`#u=<file>&k=<key>`) | Distributing personal links |
| `worker-accounts.json` | A map from `github:<login>` or `gitlab:<host>:<login>` (lower case) to `{ file, key, admin }` | The secret `ACCOUNTS` of the sign-in service |

Never publish either file and keep them out of the repository.

## 3. Deliver the keys

There are two ways, and they can be used together.

- **Personal links.** Send each person their link privately. They paste it in the window of **Sign in with a personal link** or open it. Anyone who holds the link can open that person's file. To revoke every link, build with a new master secret.
- **Sign-in with the key service.** Run the [sign-in service](page:reference/sign-in-service) with `ACCOUNTS` set to the content of `worker-accounts.json`, add its address as `key_proxy` and sign-in providers to the configuration (see [Sign-in configuration](page:reference/sign-in-configuration)). After signing in, the service checks the account with the provider and returns that person's file and key, and nobody else's.

Build again and update the secret whenever the master key changes or people are added.

## With the self-hosted synchronisation

Set `KEYS_OUT` for the synchronisation (a folder on a volume that is not the site volume). Each build writes `keys.json` and `worker-accounts.json` there. Copy `worker-accounts.json` into the secret that the sign-in service reads (`accounts` in Kubernetes) and restart the service. Use a fixed `WRAPPED_MASTER_KEY` (secret `master-key`) so that the keys do not change on each build. See [Self-hosted deployment](page:guides/developers/self-hosted-deployment).

## What the administration area shows

On an encrypted instance the dashboard and the list of people have no public summary to show and the badge editor has no public data to try rules on; they say so. Administrators still reach the other pages.

## Details of the encryption

See [Security](page:concepts/security#encryption).
