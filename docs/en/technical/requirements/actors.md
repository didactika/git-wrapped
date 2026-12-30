---
id: ACT
status: reviewed
origin: code
sourceOfTruth: code
---

# Actors

| Actor | Type | Goal | Related use cases |
| --- | --- | --- | --- |
| Person | Primary | See their own year in review, their years and statistics, and update them. | UC-001, UC-002, UC-003, UC-004, UC-012 |
| Administrator | Primary | Know who is in the instance, choose the data and the badges, decide how people sign in and publish again. | UC-001, UC-005, UC-006, UC-007, UC-008, UC-009, UC-015, UC-016, UC-017, UC-022 |
| Scheduler | Primary (system) | Build and publish the site on a schedule: a GitHub Action, the synchronisation container or CronJob, or a command line. | UC-010, UC-011, UC-013, UC-015, UC-018, UC-021 |
| GitHub | Secondary (system) | Identifies accounts, answers the sign-in code and provides the activity to read. | UC-001, UC-004, UC-008, UC-009, UC-010, UC-012 |
| GitLab | Secondary (system) | Identifies accounts with PKCE and provides the activity of groups. | UC-001, UC-010, UC-012 |
| Other git platforms | Secondary (system) | Bitbucket, Gitea, Forgejo, Codeberg, Gogs, Azure DevOps, SourceHut, Gerrit and git servers: they provide activity and, where they allow it, identify accounts. | UC-001, UC-010, UC-012 |
| Sign-in service | Secondary (system) | Exchanges the GitHub code for a token and delivers personal keys. | UC-001, UC-012 |
