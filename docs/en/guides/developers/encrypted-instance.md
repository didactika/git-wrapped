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

Create it once, for example with `node -p "require('crypto').randomBytes(32).toString('base64url')"`. Without it a new random secret, which is not stored anywhere, is generated on every build and all earlier keys stop working. A shorter value stops the build. The git-wrapped Action and the self-hosted synchronisation do not build an encrypted instance without it.

## 2. Build with a keys file

```sh
WRAPPED_MASTER_KEY=<43 characters in base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

`--keys-out` must lie outside the site folder, or the build stops. It writes two files next to each other:

| File | Holds | Used for |
|---|---|---|
| `keys.json` | For each person, their file, key and personal link (`#u=<file>&k=<key>`) | Distributing personal links |
| `worker-accounts.json` | A map from the account (`github:<login>`, `gitlab:<host>:<login>`, `gitea:<host>:<login>`, `bitbucket:bitbucket.org:<account_id>` or `azure-devops:<tenant>:<subject>`, lower case) to `{ file, key, admin, id }`; an administrator without a Wrapped has `{ admin: true, id }` | The secret `ACCOUNTS` of the sign-in service |
| `worker-secrets.json` | The same map split into parts of at most 4,500 bytes: `ACCOUNTS_1` … `ACCOUNTS_<n>` and their number, `ACCOUNTS_PARTS` | The secrets of a Cloudflare Worker |

Both files can be read only by their owner. Neither holds the master secret. Never publish them and keep them out of the repository.

### Numeric identifiers

A user name on GitHub, GitLab, Gitea, Forgejo or Codeberg can be changed and then registered by somebody else. For those accounts the file also holds the numeric identifier, `id`, and the sign-in service delivers a key only when the person who signs in has that identifier.

The build asks the provider for it, at most one request per account, with the token of the source on the same server when there is one; with a GitHub App, one token serves the whole build. Usage limits and temporary failures are waited out and retried, as in the collection. Write it in the account to keep it the same across builds:

```yaml
people:
  - id: ana
    name: Ana Pérez
    accounts:
      - { platform: github, login: ana-dev, id: 1234567 }
```

- When the provider reports another identifier for a user name than the one written, the account is left out of `worker-accounts.json`, the new identifier is not adopted and the build log names the account.
- When the provider does not find the user name, the account is left out as well: no key is delivered for a user name alone. The build log names the account.
- When the provider still fails after the retries and the account has no `id`, the build of an encrypted instance with `--keys-out` and `auth.key_proxy` stops, asks that server nothing more and writes no accounts file: a file that is missing people would leave them without access. Run the build again, check the token of the platform or write `id` in the account.
- Without `auth.key_proxy` no service uses the accounts file, so the build does not wait for a usage limit to be restored: it continues without the accounts it could not ask about and says so in one warning.
- Without `id`, each build takes the identifier of whoever holds the user name at that moment. The build log says how many accounts are in that case.

## 3. Deliver the keys

There are two ways, and they can be used together.

- **Personal links.** Send each person their link privately. They paste it in the window of **Sign in with a personal link** or open it. Anyone who holds the link can open that person's file. To revoke every link, build with a new master secret.
- **Without personal links.** With `personal_links: false` no link is written and the sign-in service is the only way to hand out the keys: see [Turn off personal links](page:guides/administrators/configure-sign-in).
- **Sign-in with the key service.** Run the [sign-in service](page:reference/sign-in-service) with `ACCOUNTS` set to the content of `worker-accounts.json`, add its address as `key_proxy` and sign-in providers to the configuration (see [Sign-in configuration](page:reference/sign-in-configuration)). After signing in, the service checks the account with the provider and returns that person's file and key, and nobody else's.

Build again and update the secret whenever the master key changes, people are added or an account changes its user name.

## In GitHub Actions

Give the master secret to the step of the Action as an environment variable; without it the Action stops and builds nothing.

```yaml
      - uses: didactika/git-wrapped@v1.0.0
        env:
          WRAPPED_MASTER_KEY: ${{ secrets.WRAPPED_MASTER_KEY }}
```

`keys.json`, `worker-accounts.json` and `worker-secrets.json` hold the key of every person: whoever obtains them can open every file. A file uploaded as a workflow artifact can be downloaded by **everyone with read access to the repository**; in a public repository, that is any person signed in to GitHub. It stays available until its retention period ends.

The safer way is not to upload these files and to deliver the keys through the [sign-in service](page:reference/sign-in-service): in the same job, after the build, load the accounts into the service and let the runner discard the files. With the Cloudflare Worker, `wrangler secret bulk worker-secrets.json` stores every part in one version; a container reads `worker-accounts.json` as `ACCOUNTS`.

If you have to download the personal links, use a private repository with read access limited to the people who may see every Wrapped, set `retention-days: 1` on the upload step, encrypt the file before uploading it and delete the artifact once you have it.

## With the self-hosted synchronisation

The synchronisation does not publish an encrypted site without a fixed master key, and writes both files to a private volume. The steps for Docker Compose, Kubernetes and Helm are in [Self-hosted deployment](page:guides/developers/self-hosted-deployment#encrypted-instances).

## Administrators

An encrypted site publishes no names, so the role comes from the sign-in service: set `key_proxy`, add the logins to `admins` and load the accounts into the service. Without `key_proxy` nobody can enter the administration area, unless `admin_by_link` is on (see [Administer with a personal link](page:guides/administrators/configure-sign-in)), and the build log says so.

The role belongs to each listed account: the other accounts of the same person receive their key without it. An administrator does not need to have a Wrapped: `worker-accounts.json` gives that account a file and a key of its own, which open the administration only. Load the new `worker-accounts.json` into the service after upgrading; with an older one, such an account is told so when signing in. For a login that belongs to nobody in the data, the account is taken from `admins` and the sign-in providers. An Azure DevOps administrator must be listed in `people` with `tenant` and `subject`. To fix the identifier of an administrator, list the account in `people` with `id`. The build log names every entry of `admins` whose account cannot be determined.

## What the administration area shows

The dashboard, the list of people and the previews show the same as on an open instance. The build writes what they need into `data/admin/`, encrypted so that only an administrator opens it, together with the text of the configuration and rules files; the area is drawn once that file has been decrypted. These figures are those of the last publication.

Without a GitHub session the changes made in the administration cannot open a pull request or start a synchronisation: copy or download the resulting file into the repository, and start the run from the repository.

## What the administration area shows

On an encrypted instance the dashboard and the list of people have no public summary to show and the badge editor has no public data to try rules on; they say so. Administrators still reach the other pages. The list of administrators is read from the configuration file of the repository; when the session cannot read that file, the **Sign-in** page says that the list is not available.

## Details of the encryption

See [Security](page:concepts/security#encryption).
