# Privacy and access

## Three layers of data

| Layer | What it holds | Where it is computed | Where it ends up |
|---|---|---|---|
| Public | Contributions to public repositories, for every contributor | During the build | In the Pages artifact. Not in git. |
| Personal | Everything a person can read, including private repositories | In their browser, after they paste a read-only token | Nowhere. Memory only. |
| Internal | Several sources joined per person, optionally encrypted | During the build, in your own environment | Encrypted files, one key per person |

## Public instances

The public build reads only public repositories (`visibility: public`) and the site says so: private information is hidden for protection. Anyone can find a person's public Wrapped. There is no ranking of people. To remove someone, add their login to `exclude`.

## Personal data in the browser

On the landing page, **Load my private data** asks for a read-only GitHub token. The browser calls the API directly, builds the Wrapped on the spot and keeps the token in memory only. Nothing is sent to any other server and nothing is stored.

## Encrypted personal links

With `encrypt: true` each person's data is encrypted with AES-GCM using a key derived from a master secret and their id. The site publishes only ciphertext, with file names that do not reveal who they belong to, and no people list. Each person opens their own link, `https://your-site/#u=<file>&k=<key>`: the part after `#` is never sent to the server.

```sh
WRAPPED_MASTER_KEY=<43 characters in base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

`keys.json` holds the personal links. Distribute them privately and never publish that file. If `WRAPPED_MASTER_KEY` is not set, a new random master key is generated on every build.

With `--keys-out` the build also writes `worker-accounts.json` next to `keys.json`: the accounts of each person and their key, for the key service described in [Sign-in](authentication.md). Never publish it.

## What is never published

Email addresses, and anything from private repositories on a public instance. Commit messages are not published as text: only the most frequent words and the title of each person's biggest commit appear.