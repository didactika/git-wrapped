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

Create it once, for example with `node -p "require('crypto').randomBytes(32).toString('base64url')"`. Without it a new random secret, which is not stored anywhere, is generated on every build and all earlier keys stop working. A shorter value stops the build.

## 2. Build with a keys file

```sh
WRAPPED_MASTER_KEY=<43 characters in base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

`--keys-out` must lie outside the site folder, or the build stops. It writes two files next to each other:

| File | Holds | Used for |
|---|---|---|
| `keys.json` | For each person, their file, key and personal link (`#u=<file>&k=<key>`) | Distributing personal links |
| `worker-accounts.json` | A map from `github:<login>` or `gitlab:<host>:<login>` (lower case) to `{ file, key, admin }`; an administrator without a Wrapped has only `{ admin: true }` | The secret `ACCOUNTS` of the sign-in service |

Both files can be read only by their owner. Neither holds the master secret. Never publish them and keep them out of the repository.

## 3. Deliver the keys

There are two ways, and they can be used together.

- **Personal links.** Send each person their link privately. They paste it in the window of **Sign in with a personal link** or open it. Anyone who holds the link can open that person's file. To revoke every link, build with a new master secret.
- **Sign-in with the key service.** Run the [sign-in service](page:reference/sign-in-service) with `ACCOUNTS` set to the content of `worker-accounts.json`, add its address as `key_proxy` and sign-in providers to the configuration (see [Sign-in configuration](page:reference/sign-in-configuration)). After signing in, the service checks the account with the provider and returns that person's file and key, and nobody else's.

Build again and update the secret whenever the master key changes or people are added.

## In GitHub Actions

`keys.json` and `worker-accounts.json` hold the key of every person: whoever obtains them can open every file. A file uploaded as a workflow artifact can be downloaded by **everyone with read access to the repository**; in a public repository, that is any person signed in to GitHub. It stays available until its retention period ends.

The safer way is not to upload these files and to deliver the keys through the [sign-in service](page:reference/sign-in-service): in the same job, after the build, load `worker-accounts.json` into the secret `ACCOUNTS` of the service and let the runner discard both files. With the Cloudflare Worker, for example, `wrangler secret put ACCOUNTS` reads the file from standard input.

If you have to download the personal links, use a private repository with read access limited to the people who may see every Wrapped, set `retention-days: 1` on the upload step, encrypt the file before uploading it and delete the artifact once you have it.

## With the self-hosted synchronisation

The synchronisation does not publish an encrypted site without a fixed master key, and writes both files to a private volume. The steps for Docker Compose, Kubernetes and Helm are in [Self-hosted deployment](page:guides/developers/self-hosted-deployment#encrypted-instances).

## Administrators

An encrypted site publishes no names, so the role comes only from the sign-in service: set `key_proxy`, add the logins to `admins` and copy `worker-accounts.json` into `ACCOUNTS`. Without `key_proxy` nobody can enter the administration area, and the build log says so.

An administrator does not need to have a Wrapped. For a login that belongs to nobody in the data, the account is taken from `admins` and the sign-in providers. An Azure DevOps administrator must be listed in `people` with `tenant` and `subject`. The build log names every entry of `admins` whose account cannot be determined.

## What the administration area shows

On an encrypted instance the dashboard and the list of people have no public summary to show and the badge editor has no public data to try rules on; they say so. Administrators still reach the other pages. The list of administrators is read from the configuration file of the repository; when the session cannot read that file, the **Sign-in** page says that the list is not available.

## Details of the encryption

See [Security](page:concepts/security#encryption).
