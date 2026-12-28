# git-wrapped

A year-in-review, "Wrapped" style, for any team that uses git. It reads the history of GitHub, GitLab or any git remote and turns it into an animated story for each person: commits, rhythm, languages, collaboration, an archetype and a badge collection, with shareable images.

It is a static site. It needs no database and no server. Everything runs in GitHub Pages or any static host.

## What you get

- A 9:16 story per person with up to 23 screens. A screen with no data for that person is skipped.
- A sign-in screen with a role-based home: each person sees their own Wrapped, a timeline of their years, a statistics explorer (trends between years, a side-by-side comparison, filters by year and repository, details in a panel next to the charts) and live updates; administrators get an overview, data selection, a badge studio, sign-in settings and a sync button.
- A demo user with synthetic data, so anyone can try it without an account.
- Spanish and English, chosen from the browser language. More languages are a file away (see [Languages](languages.md)).
- Archetypes and badges defined as data, so you can create your own (see [Rules](rules.md)).

## Where to go next

- [Quick start](quickstart.md): publish your first Wrapped in about five minutes.
- [Configuration](configuration.md): every option.
- [Privacy and access](privacy-and-access.md): what is public, what stays in the browser, how to encrypt.
- [Sign-in](authentication.md): sign in with GitHub or GitLab, and the service that delivers personal keys.
- [Credentials](credentials.md): GitHub App, GitLab tokens and how to rotate them.
- [Self-hosted deployment](deployment.md): Docker Compose, Kubernetes and Helm.
- [Security](security.md): threat model, encryption, content security policy and deployment recommendations.
- [Administration](admin.md): the overview, data selection, the studio, sign-in settings and sync.
