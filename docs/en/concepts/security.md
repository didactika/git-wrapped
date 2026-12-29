---
title: "Security"
summary: "The threat model, what data travels where, encryption, the content security policy, protections during the build and recommendations for deployment."
order: 50
---


This page describes how git-wrapped protects the data it handles, what it publishes and what is expected from the people who deploy it. To report a vulnerability, follow the instructions in `SECURITY.md` at the root of the repository.

## Threat model

git-wrapped builds a static site from the history of your repositories. The following parties and assets are considered.

| Asset | Protection |
|---|---|
| Access tokens of the sources | Read from environment variables. Never written to the generated site, to the cache or to the log. |
| Personal data of contributors | Public instances publish only what is public. Private instances publish encrypted files. Email addresses are never published. |
| Personal keys and links | Written only to the file given with `--keys-out` and to `worker-accounts.json` next to it, both outside the site folder and readable only by their owner. |
| Master key | Read from the environment. It is not written to any file or log. |
| Visitors of the site | The site is static, runs no third-party code and sends nothing to servers other than its own, the GitHub API, the servers of the sign-in providers configured and the sign-in service of the instance. |
| The build environment | The build reads configuration files with size limits and refuses paths that leave the working folder. |

The configuration file is trusted input: whoever can change it decides which servers receive the tokens. Review changes to it as you would review code.

## What data travels and where

| Data | From | To | Notes |
|---|---|---|---|
| Commits, pull requests, reviews, issues | API of the platform, or a git repository | The build environment | Read with a read-only token. Redirects to another server are refused, so a token is never sent outside the server that was configured. |
| Per-person results | The build | The `data` folder of the site | Plain JSON on public instances, encrypted files on private ones. |
| Commit messages | The build | Not published as text | Only the most frequent words and the title of each person's biggest commit appear. |
| Sign-in token | The provider, through the sign-in | The visitor's browser, then the provider and the sign-in service | A GitHub token stays in the session storage of the tab while the session lasts, because updating data and the administration area use it. The token of any other provider is dropped as soon as the identity is confirmed. Never in the address bar, never in local storage, never in any other server. |
| Personal key | The link `#u=<file>&k=<key>` | The visitor's browser | The part after `#` is never sent to the server and is not included in the `Referer` header. While the session lasts, the key is kept in IndexedDB as a non-extractable key: the page can decrypt with it, but no script can read its bytes. |

## Encryption

With `encrypt: true`, each person's file is encrypted with AES-GCM and a 256-bit key.

- The key of each person is derived with HKDF-SHA-256 from the master secret and the person's identifier. Keys of different people, and of different master secrets, are independent.
- Each file uses a new random 96-bit initialisation vector, so a vector is never reused with the same key. The file holds the vector, the ciphertext and the 16-byte authentication tag. It begins with the number of its format, 2.
- Each file is bound to its name (additional authenticated data), so a file placed under the name of another does not open, not even with its own key.
- A file that has been altered, truncated or opened with a wrong key fails authentication. The error is always the same message, so it does not reveal whether the key or the data was at fault.
- A key must be exactly 256 bits (43 characters in base64url). `WRAPPED_MASTER_KEY` must be at least 256 bits; a shorter value stops the build. Without it, a new random master secret is generated on every build; the self-hosted synchronisation does not publish an encrypted site in that case.
- File names are derived from the identifier and the master secret, so they do not reveal who a file belongs to.

Anyone who holds a personal link can open that person's file. Distribute the links privately. To revoke every link, build with a new master secret.

## Identity and session

- **Stable identity.** A user name on GitHub, GitLab, Gitea, Forgejo or Codeberg can be released and registered by somebody else. The site and the sign-in service match those accounts by numeric identifier as well. Azure DevOps accounts are matched by directory and object identifiers, and Bitbucket Cloud accounts by `account_id`. An e-mail sign-in name is never matched by the part before `@`.
- **Published identifiers.** A site without encryption publishes the numeric identifier of each account, which the platforms already show publicly, and, for Azure DevOps, a SHA-256 digest of the directory and object identifiers. An encrypted site publishes none.
- **End of a session.** A session lasts up to eight hours. Signing out removes the session and every stored key from the browser and revokes the token: GitHub through the sign-in service, GitLab directly. Gitea, Forgejo, Codeberg, Bitbucket Cloud and Azure DevOps offer no revocation; their tokens expire on their own.
- **Without IndexedDB.** When the browser refuses it, the key lasts only while the page stays open, and reloading asks for the link or the sign-in again.

## Content Security Policy

Every generated site carries a strict Content Security Policy in a `<meta>` tag of `index.html`, so it applies on any static host:

```
default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline';
img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://api.github.com;
media-src 'none'; manifest-src 'self'; worker-src 'self'; object-src 'none'; frame-src 'none';
base-uri 'none'; form-action 'none'
```

- No inline script and no `eval`. If the page ever contains an inline script or style element, it is authorised by its hash and never with `'unsafe-inline'`. An inline event handler, a `javascript:` address or a script from another server stops the build.
- Only style attributes (written by the story player on each screen) are allowed inline; style elements are not.
- Fonts and images are served by the site itself. Remote stylesheets and preconnect hints found in the page are removed during the build, and a notice is written to the log.
- `connect-src` lists the origins the browser may contact. The sign-in service and the GitLab hosts named in the `auth` section of the configuration are added automatically. To add other servers, pass them to the build:

```sh
git-wrapped build --config config/wrapped.yml --out dist --csp-connect https://auth.example.org,https://keys.example.org
```

A wildcard that covers every host, or an address that does not use `https`, is rejected. `--csp-style-inline` also allows style elements; use it only if a customisation requires it.

The build also writes a `_headers` file with the headers that a `<meta>` tag cannot express: `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (camera, microphone, geolocation and similar features disabled), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and cross-origin isolation headers. Netlify and Cloudflare Pages apply this file as it is. GitHub Pages does not support custom headers; there the policy in the `<meta>` tag is the protection. For other servers, copy the values of `_headers` into the server configuration.

## Service worker and offline use

The site registers a service worker (`sw.js`, a script of the site itself and never an inline one; the policy allows it with `worker-src 'self'`) so that it can be installed as an app and open without a connection. The worker is deliberately narrow.

| It keeps | It never keeps and never touches |
|---|---|
| The page, the compiled scripts and styles (their names carry a hash), the fonts, the icons, the manifest and the offline page. | `data/people/*` (the Wrapped of each person, in plain text or encrypted), every `.enc` file, `data/index.json` and `data/summary.json`. |
| `data/config.json`, the public configuration. The network is asked first; the stored copy is used only when there is no connection or the network is slow. | The answers of the sign-in service, the key service, the GitHub API and the GitLab hosts; any other origin; any request with an `Authorization` header; any method other than GET. |

- Only the files listed when the site was built are stored. Everything else is left to the browser, as if there were no worker. The worker reads the list again and drops anything that looks private.
- A page load is always answered with the stored page. The address that was asked for, for example the one a sign-in returns to with its one-time code, is never stored.
- A response is stored only if it is complete, comes from the same origin and does not ask not to be kept (`no-store`, `private`).
- Each version of the site has its own cache, named after a hash of its files. When a new version takes over, the caches of the previous one are deleted. Two sites on the same origin keep separate caches.
- A new version waits until the visitor chooses to update. The page never reloads by itself.
- Signing out removes the session from the tab and, as a second safeguard, deletes from the caches of the site any stored response that holds personal data.
- In an encrypted instance the encrypted files and the keys travel as before and are never stored by the worker.

## Protections during the build

- **Identifiers.** The identifier of a person is used as a file name and in links. It may contain only letters, digits, dot, hyphen and underscore, up to 64 characters, and must not start with a dot or a hyphen. Identifiers that are generated from account names are sanitised and made unique. Server names, organisations, groups, language codes, the custom domain and environment variable names in the configuration are validated in the same way.
- **Paths.** The files given in `rules` and in the inputs of the modules must lie inside the folder of the configuration file or the working folder, and the modules inside the working folder. The keys file and the cache must lie outside the site folder, or the build stops.
- **Modules.** Modules are compiled into `modules.js`, served by the site, with the same Content Security Policy. Their data providers run isolated, without network, environment variables or tokens (see [Modules](page:guides/developers/modules)).
- **Sizes.** The configuration file is limited to 1 MiB, the rules file to 1 MiB and each input file of a module to 8 MiB at most.
- **Secrets.** Values of environment variables whose name contains `TOKEN`, `SECRET`, `PASSWORD`, `PRIVATE_KEY`, `MASTER_KEY` or `API_KEY`, and the keys of the build, are searched for in the finished site. If one is found, the build fails and nothing is published. Error messages and log lines have these values and the usual token formats replaced by `***`. Email addresses in log lines are shortened.
- **Redirects.** Requests made with a token follow redirects only inside the same server.
- **Git sources.** A source of `type: git` must be a trusted repository, because git reads the configuration stored in it; do not use repositories whose content you do not control.

- **Credentials.** A credential is read from the environment or from the file named by the variable with the suffix `_FILE`. The published files say only its name, its state and its expiry date, and on an encrypted instance only an administrator can decrypt them. Messages of the build and of the command line remove credential values, also those of the analytics database and of the GitHub App key.

## Supply chain

- The workflows of the repository declare no permissions by default and each job asks only for what it needs. Actions are pinned to a commit and the checkout does not keep the credentials.
- The composite Action passes its inputs to the shell as environment variables, never inside the script, and installs the dependencies from the lock file without running their install scripts.
- The container image is based on a pinned Node.js image, runs as the unprivileged user `node` and contains no secrets. Dependencies are updated weekly by Dependabot and the code is analysed by CodeQL.

## Recommendations for deployment

1. Use a fine-grained, read-only token limited to the organisation, or a GitHub App with read-only permissions. Store it as a secret of the repository or of an environment, never in the configuration file.
2. Run the workflow only on `schedule`, `workflow_dispatch` or pushes to protected branches. Never trigger it from pull requests of forks, and do not use `pull_request_target` with it.
3. Protect the default branch and require review for changes to `config/` and to the workflow. Use a `CODEOWNERS` file for them.
4. Pin the Action to a full commit instead of `@main` and let Dependabot update it.
5. For private instances, write the keys file outside the site folder, keep it out of the repository and distribute each link only to its owner.
6. Serve the site over HTTPS only and, where the host allows it, enable HTTP Strict Transport Security.
7. With Docker, run with `--user "$(id -u):$(id -g)"` so that the files you create belong to you.
8. Enable secret scanning, push protection and Dependabot alerts in the repository.
