# Lincoln Dads delivery record

This is the resumable execution record for the launch. One coordinator session owns Linear writes, integration and merges. Update this file at every claim, checkpoint, merge, blocker change and owner decision. Read it first when resuming.

## Run scope

- Goal: take Lincoln Dads from `REQUIREMENTS.md` and the agreed design canvas through planning and delivery, in as few pull requests as can be safely reviewed.
- Repository: [stevekinney/lincoln-dads](https://github.com/stevekinney/lincoln-dads), public, squash merges only.
- Tracker: Linear workspace `lost-gradient`, team `LD` (Lincoln Dads), a sub-team of `ENG`.
- Host and provider policy: Claude Code coordinator with native models only. No OpenRouter opt-in has been recorded for this run.
- Worker limit: start with at most two fresh workers on independent Ready issues, each in its own worktree under `~/.agent-worktrees/claude`.
- Reviewers: `peanut-gallery:junior-engineer` gates Ready, `peanut-gallery:stickler` reviews candidates, and Loupe's `loupe:ui-reviewer` reviews interface captures (Peanut Gallery retired its own visual reviewer in 0.14.0). The Codex GitHub review bot (`chatgpt-codex-connector`) is the required pull request bot.

## Setup receipts

Each line was read back from the provider after the change, on 2026-11-29.

- Owner intake round answered: npm with Vitest, a single SvelteKit app at the root with the approved layout, a public repository at `stevekinney/lincoln-dads`, and a new `LD` Linear sub-team under `ENG`. With npm, `package-lock.json` and `.npmrc` take the places of `bun.lock` and `bunfig.toml` in the approved layout.
- Existing records: no GitHub repository matched across 458 `stevekinney` repositories and the organizations; `meetup-engine` (2017) is unrelated. No Linear project or team existed, and no Neon project in either organization.
- Linear: team `LD` (`393dbfc4-72d4-4527-b9de-e08f27ee22cd`) was created under `ENG` with time zone `America/Denver` and cycles off. It inherits the ENG statuses (Backlog, Ready, In Progress, In Review, Done, Canceled, Duplicate) and the workspace `Work Type` label group. All five Git automation states were deleted, and the read-back returned `gitAutomationStates: []`.
- GitHub: squash merges only, with merge commits and rebase merges off. Branches are deleted on merge and auto-merge is off. Secret scanning, push protection and Dependabot alerts are on. `main` protection: pull request required (0 approvals, stale reviews dismissed), conversation resolution required, linear history, enforce admins, and no force pushes or deletions. Required status checks wait until the CI `gate` job exists.
- Approval convention: the owner's approval of a self-authored pull request is recorded on the pull request by convention. GitHub cannot enforce a self-approval.
- Environment observed: Bun 1.4.4, Node 26.6.0, npm 11.18.0, psql 18.6, neonctl 2.42.0 (two Neon organizations: "Vercel: Steve Kinney" and "Lost Gradient"), and the Cloudflare `cf` CLI, authenticated to the "Lost Gradient" account. Wrangler is not installed globally; it will be a dev dependency.
- Domain: `lincolndads.com` was registered 2026-10-30 through Tucows/Hover and uses Hover nameservers. It is not a zone in the Cloudflare account. Workers custom domains and Email Sending onboarding both need it as a Cloudflare zone.

## Decisions log

Owner decisions are recorded here with the date, and the resulting contract lives in `docs/contract.md`.

- 2026-11-29: toolchain, layout, repository and tracker (see Setup receipts).
- 2026-11-29 correction: the intake question proposed pinning Vitest 4 because `@cloudflare/vitest-pool-workers` 0.23.0 peers `vitest ^4.1.0`. The owner pointed out that this package is deprecated ("renamed to @cloudflare/vitest-plugin. This package will not receive future updates."). Its successor, `@cloudflare/vitest-plugin` 1.10.1, peers `vitest ^4.1.0 || ^5.0.0`, so the stack uses current Vitest 5 (5.1.2 observed) with `@cloudflare/vitest-plugin`, and there is no Vitest 4 pin. Note: plugin 1.10.1 depends on `miniflare 5.20261127.1-beta`, a beta dist-tag. The scaffold issue verifies a Worker-runtime test passes under it before anything depends on it.

- 2026-11-29: design gaps get closed by extending the canvas with new boards for the missing screens, states and emails, plus 375px phone versions of the public and member flows. The owner approves them on the canvas before the freeze.
- 2026-11-29: chapter slugs are generated from the chapter name and shown to the leader during setup, with a numeric suffix if taken (`/chapters/drinking-lincoln-dads`). The slug is fixed at publication and survives renames.
- 2026-11-29: a sign-in link opens a "Finish signing in" page, and only its button redeems the link. The link is single use, expires after 15 minutes, and returns the person to the page they started from. A mail scanner opening the link consumes nothing.
- 2026-11-29: the first administrator and recovery go through an owner-run npm script with database credentials. It grants the administrator role to a verified email with a one-time passkey enrollment, and clears a lost administrator's passkeys after offline identity confirmation. No web endpoint can create an administrator.
- 2026-11-29: the founding Denver chapter is "Drinking Lincoln Dads" (DLD). The founding story on the canvas (October 2015, Lincoln school in south Denver, fourth Thursdays) is approved to publish.
- 2026-11-29: the owner will move `lincolndads.com` to a Cloudflare zone in the Lost Gradient account and confirm Workers Paid. That is a blocking owner-action issue with read-back checks. Spikes run on a stable `workers.dev` preview with test recipients until then.
- 2026-11-29 planner decisions the owner may overturn:
  - Neon project lives in the Lost Gradient organization, matching the Cloudflare account.
  - Location search uses the public-domain US Census Gazetteer (ZCTA and place centroids) loaded into PostgreSQL, so no third-party geocoder sees visitor searches.
  - An administrator cannot approve or decline their own application.
  - Administrator passkey verification lasts 30 minutes from last administrator activity and at most 8 hours.

- 2026-11-29 planner decision: LD uses team label groups `Type` (feature, bug, maintenance, refactor, documentation) and `Risk` (trivial, routine, one-way door), matching the Readyset contract the bundled readiness checker enforces. They were created on team LD and read back from the create responses. The workspace `Work Type` group stays unused on LD.
- 2026-11-29 finding: the Lost Gradient Cloudflare account's only subscription is R2 Paid. Workers Paid is not active, and Cloudflare Queues need it, so the outbox issue is blocked by the hosting owner action as well as email verification.

- 2026-11-29 coordinator amendment: database credentials may also live in an ignored local `.env`, used only for wrangler's local Hyperdrive connection string, because `wrangler dev` does not read that variable from `.dev.vars`. LD-2's Constraints were amended in Linear and read back.
- 2026-11-29: email provider evaluation covers Resend and SendGrid; Cloudflare Email Sending is not selected because its FAQ states it supports transactional email only. Test recipients are plus-addresses on the owner's inbox, held only in Worker secrets. The launch list is expected to be under 100 people, so the quota threshold is 300 sends per day.
- 2026-11-29: the junior-engineer gate held all four foundation drafts with 21 questions. Each was resolved in the drafts: Hover export diff and DNSSEC check on the hosting issue; provider accounts added to the owner action; a `gate` job that cannot be skipped, `DATABASE_URL` migration targeting, a real `/health` failure path and no unapproved npm waiting period on the scaffold; table ownership, the enforced verification window, test-route containment and complete checks on the authentication issue; and the Resend and SendGrid rewrite on the email issue.
- 2026-11-29: the extended canvas was published as version 40 (version id `1795969230-41ae`) for owner review. It has 22 boards: 6 public, 4 phone, 3 member, 4 leader, 4 administrator and 1 email.

- 2026-11-29: the owner authorized each email provider's lowest paid tier for the evaluation, and chose `hello@lincolndads.com` as the public contact address, routed through Cloudflare Email Routing. The canvas was republished as version 41 (`1795969695-a334`) with the address in place.
- 2026-11-29: pull request #1 merged as `64ac2e0` through the guarded merge. It added a bootstrap `gate` workflow, and `main` protection now requires `gate` (strict), read back.

- 2026-12-14 owner review of open questions (recorded in `docs/contract.md`, "Owner review (2026-12-14)"):
  - Added: a `/privacy` page and a site footer that links to it; a postal address (`MAILING_ADDRESS`) and a privacy link in every meetup email footer; bounce and complaint webhooks that unsubscribe the person; an "Add to Google Calendar" link; and production operations, meaning an error and delivery digest to `hello@`, Workers Logs, and a Neon point-in-time restore drill.
  - Changed: the administrator passkey window is now 2 hours from the last administrator request and at most 24 hours.
  - Decided: the founding chapter's existing members are not imported. The owner announces the site, and each person subscribes and confirms.
  - Confirmed: the listed planner decisions and the planner copy rows.
  - Still owed by the owner: the postal address value, and approval of the PRIV-01 copy before launch.
- 2026-12-14 readiness review round 4: two `peanut-gallery:junior-engineer` reviewers passed all 16 drafts (LD-4 to LD-19) after one revision. The Peanut Gallery 0.16.0 structure checker passes all 16.
  - Judgment calls: LD-15's test-string updates, LD-14's synthetic administrator rows and LD-12's migration naming rule are accepted. The `getViewer` stubs in LD-8 and LD-9 were rejected and replaced by real administrator rows.
  - The privacy page became its own issue, LD-19, so that LD-17 is not held behind the provider selection.
- 2026-12-14: the 16 groomed contracts (LD-4 to LD-19) were written to Linear, pinned to `adbeddb`, and read back with Linear's Markdown normalization. Their blocker relations match the drafts. LD-14 moved to Ready because its blockers LD-2 and LD-3 are Done; every other issue stays in Backlog behind an open blocker. The Neon `preview` branch runs PostgreSQL 18, so LD-14 moves the CI service images from 17 to 18.
- 2026-12-14: the reviewer for interface captures is Loupe's `loupe:ui-reviewer`, because Peanut Gallery 0.14.0 retired its visual reviewer.

- 2026-12-14: the owner approved the PRIV-01 privacy page copy exactly as written in `design/design-rows.md`, in the planning session ("Yes."). The `{email provider}` name is filled in from LD-4's selection. "Last updated" is December 14, 2026.
- Owner approval (privacy copy): 2026-12-14T23:05:21Z
- 2026-12-14: the owner supplied the postal address for the MAIL-21 footer: `1115 Acoma St, Ste 320B, Denver, CO 80204`. It is set as the `MAILING_ADDRESS` Worker secret on `lincoln-dads-preview` (`wrangler secret list --env preview` shows it). The production secret is set to the same value by LD-13 (AC-36) once the production environment exists.
- 2026-12-14 (second review): the owner chose to draw the owner-review rows on the canvas rather than keep them as written rows. Canvas version 42 (`1797304802-8d3c`) added the Privacy board (PRIV-01 and the FOOT-01 footer), the Google Calendar link on the Meetup board and the MAIL-21 line on the Emails board; the owner approved it. Version 43 (`1797305168-cde2`) only fixes the Privacy headings to 20px at phone width, as PRIV-01 states. Both are frozen in `design/`, with the Meetup, Emails and Privacy captures re-rendered (axe contrast, 44px targets and overflow unchanged apart from the known 375 email overflow).
- 2026-12-14 (second review): the owner decided that a hard bounce or spam complaint stops every meetup email to that person, including update and cancellation notices for meetups they RSVPed to. `people.email_suppressed_at` records it (contract, Email delivery, Suppression); LD-14, LD-6, LD-9, LD-15 and LD-18 carry the criteria, which passed the junior-engineer gate after two revisions.
- 2026-12-14 (Loupe review): a Loupe verification of canvas version 43 (39 captures, 3 widths, reviewed by an independent reviewer) found that "Add to Google Calendar" opened a new tab with no cue and that the 720px email frame scrolled sideways at 375. The owner asked for both to be fixed. Canvas version 44 (`1797307548-3557`) adds an external-link icon and visually hidden "(opens in a new tab)" text to the link and makes the Emails board fluid up to 720px. MEET-05 and LD-17 AC-25 now require the cue. The 62 Meetup and Emails captures were re-rendered; all show 0 page errors, 0 contrast violations and 0 overflow. Owner approval of version 44 on the canvas is recorded on the pull request.
- 2026-12-14 (Loupe review, skip link): the same review found no way to skip the header with the keyboard (Loupe UI-120) and no design row asking for one. The owner asked for a skip link. Canvas version 45 (`1797309978-c7f1`) draws "Skip to content" on the Privacy board, and new row NAV-08 applies it to every page that renders `site-header.svelte`. LD-17 AC-27 builds and tests it. Owner approval of version 45 on the canvas is recorded on the pull request.
- 2026-12-14 (owner comment, phone header): the owner commented on the canvas that the phone header was "unacceptably ugly" (it wrapped to three rows with "Sign in" alone on the last) and asked for the two-row redesign drawn on Home on a phone to be rolled out everywhere. Canvas version 46 (`1797311188-1f19`) applies it to all 18 boards with the site header; new row NAV-09, built by LD-17 (AC-28) with LD-15 checking its own variants (AC-28). Owner approval of version 46 on the canvas is recorded on the pull request.

## Environments

Recorded by the scaffold issue (LD-2) on 2026-11-29.

- Neon project `lincoln-dads` (`aged-truth-62678960`) in the Lost Gradient organization (`org-silent-bread-02130439`). Branches: `production` (`br-jolly-cloud-bfniru43`, the default, renamed from `main`), `preview` (`br-falling-snow-bf67b7ez`) and `development` (`br-calm-bar-bfpwxeiz`).
- Cloudflare Hyperdrive configuration `lincoln-dads-preview` (`deb18464387b49c684467177e8dc7637`) points at the Neon `preview` branch. Its id is not a secret and is committed in `wrangler.jsonc`; the connection string lives only in Hyperdrive.
- Preview Worker `lincoln-dads-preview` at `https://lincoln-dads-preview.lostgradient.workers.dev`, deployed from `wrangler.jsonc` environment `preview`.
- Local development against Neon: set `DATABASE_URL` in the ignored `.dev.vars` (copy `.dev.vars.example`) for `npm run db:migrate`, and set `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` in the ignored `.env` (copy `.env.example`) or the process environment for `wrangler dev`. Both take `neonctl connection-string development --project-id aged-truth-62678960`.
  - Cause of the earlier local `/health` 503: `wrangler dev` does not read `.dev.vars` for that variable, so the binding used the `localConnectionString` in `wrangler.jsonc` (`127.0.0.1:5432`). Nothing listens there (`pg` reports `ECONNREFUSED 127.0.0.1:5432`), and workerd reports it as `connection attempt failed`. It was not a TLS limit: with the variable in `.env` or the process environment, the local Worker reached Neon and `/health` returned 200 `{"status":"ok","database":"ok"}`. Putting it in `.dev.vars` returned 503 again.
  - `wrangler dev` runs the last build, so run `npm run build` first, and rebuild without `CLOUDFLARE_ENV` after `npm run deploy:preview`, whose build omits `localConnectionString`.

### Preview migration and deployment sequence

Deploying never migrates. The coordinator migrates the Neon `preview` branch first and then deploys:

```sh
DATABASE_URL="$(neonctl connection-string preview --project-id "$NEON_PROJECT_ID")" npm run db:migrate
npm run deploy:preview
```

Here `NEON_PROJECT_ID` is `aged-truth-62678960`. Check the result with `curl -sS -w '%{http_code}' https://lincoln-dads-preview.lostgradient.workers.dev/health`, which answers `{"status":"ok","database":"ok"}` with HTTP 200 once the live `select 1` through Hyperdrive succeeds.

### Scaffold evidence

- Pull request stage: `GET /health` on the preview, deployed from the pull request branch, returned HTTP 200 with `{"status":"ok","database":"ok"}` on 2026-11-29.
- CI gate: the deliberately failing lint commit `a3db744094ce50cac5f81814789645b71f514c29` showed `lint` and `gate` with conclusion `failure`; whitespace, unit, format, typecheck and e2e succeeded (`gh api repos/stevekinney/lincoln-dads/commits/a3db744094ce50cac5f81814789645b71f514c29/check-runs`). It was reverted in `d1d9e669fb0a30eac3898ac1f69af1e646b72729`, an ancestor of the final head `65755cf`.
- Migration proof at `65755cf`: on a throwaway Neon branch cut from `production`, run 1 printed "Applied 1 migration(s): 0000-baseline.sql" and run 2 printed "No migrations to apply.", both exiting 0. `schema_migrations` held exactly `0000-baseline.sql`. The branch was deleted afterwards. An empty `DATABASE_URL` exits 1 with "DATABASE_URL is not set."
- Delivery boundary, observed by the coordinator on 2026-11-29 after stevekinney/lincoln-dads#3 merged as `ac94d3b731eafcab913aee70561a42059f63a13b`:
  - The preview migration printed "Applied 1 migration(s): 0000-baseline.sql".
  - `npm run deploy:preview` from `ac94d3b` deployed version `bca6f641-0f93-490d-ad1b-eeded96a6431`.
  - `GET https://lincoln-dads-preview.lostgradient.workers.dev/health` returned HTTP 200 with `{"status":"ok","database":"ok"}`.
  - `gh api repos/stevekinney/lincoln-dads/branches/main/protection --jq .required_status_checks.contexts` returned `["gate"]`.

## Queue

The plan is filed in Linear project "Lincoln Dads launch" (team LD). The table maps draft keys to Linear identifiers. LD-1 to LD-4 passed the junior-engineer gate. LD-1 waits on the owner, LD-2 is Done, and LD-3 and LD-4 are promoted to Ready as their blockers finish. The interface issues get their acceptance criteria from the frozen design rows.

Draft key to Linear identifier:

- LD-P1 is LD-1, LD-P2 is LD-2, LD-P3 is LD-3 and LD-P4 is LD-4.
- LD-P5 is LD-14, LD-P6 is LD-15, LD-P7 is LD-16, LD-P8 is LD-17 and LD-P9 is LD-18.
- LD-P10 is LD-5, LD-P11 is LD-6, LD-P12 is LD-7, LD-P13 is LD-8, LD-P14 is LD-9, LD-P15 is LD-10, LD-P16 is LD-11, LD-P17 is LD-12 and LD-P18 is LD-13.

The table below is the state written to Linear on 2026-12-14 (read back after the write). The draft keys LD-P1 to LD-P18 used above map to these identifiers, and LD-19 was added on 2026-12-14.

| Issue | Title | Milestone | Blocked by | State |
| --- | --- | --- | --- | --- |
| LD-1 | Move lincolndads.com to Cloudflare, enable Workers Paid, and create email provider accounts | Foundations and verification | none | Ready (owner action) |
| LD-2 | Scaffold the SvelteKit Worker with CI, Neon, Hyperdrive and a preview deployment | Foundations and verification | none | Done |
| LD-3 | Verify Better Auth email links, sessions, email change and passkeys on the deployed preview | Foundations and verification | LD-2 | Done |
| LD-4 | Evaluate Resend and SendGrid for policy, quota and duplicate-safe retry, and select one | Foundations and verification | LD-1, LD-2, LD-3 | Backlog |
| LD-5 | RSVP and response changes | Membership and RSVPs | LD-14, LD-15, LD-17, LD-18 | Backlog |
| LD-6 | Email outbox, queue consumer and recovery pass | Chapter leadership and meetups | LD-1, LD-4, LD-14, LD-15, LD-17, LD-18 | Backlog |
| LD-7 | Chapter applications and administrator review queue | Chapter leadership and meetups | LD-6, LD-8, LD-10, LD-14, LD-15 | Backlog |
| LD-8 | Chapter setup, publication and leader dashboard | Chapter leadership and meetups | LD-14, LD-15, LD-16, LD-17 | Backlog |
| LD-9 | Meetup editor, publication, invitations, updates and cancellation | Chapter leadership and meetups | LD-5, LD-6, LD-8, LD-14, LD-17, LD-18 | Backlog |
| LD-10 | Administrator passkey enrollment, verification and owner commands | Administration | LD-3, LD-14, LD-15, LD-17 | Backlog |
| LD-11 | Administrator chapters, leaders, vacancies, archival and people | Administration | LD-7, LD-8, LD-9, LD-10, LD-14, LD-16, LD-17, LD-18 | Backlog |
| LD-12 | Account deletion | Administration | LD-3, LD-14, LD-15, LD-18, LD-5, LD-6, LD-7, LD-11 | Backlog |
| LD-13 | Production launch on lincolndads.com | Launch | LD-1, LD-3, LD-4, LD-5, LD-8, LD-10, LD-14, LD-15, LD-16, LD-17, LD-18, LD-6, LD-7, LD-9, LD-11, LD-12, LD-19 | Backlog |
| LD-14 | Create the launch schema, permissions module and preview seed | Core identity and data | LD-2, LD-3 | Ready |
| LD-15 | Sign in, finish sign-in, signed-in navigation, display name and email change | Core identity and data | LD-3, LD-4, LD-14, LD-17 | Backlog |
| LD-16 | Location search and chapter directory | Public discovery | LD-14, LD-15, LD-17 | Backlog |
| LD-17 | Public chapter, meetup history and meetup pages | Public discovery | LD-14 | Backlog |
| LD-18 | Subscribe, confirm and unsubscribe | Membership and RSVPs | LD-3, LD-14, LD-15, LD-17 | Backlog |
| LD-19 | Privacy page | Public discovery | LD-4, LD-17 | Backlog |

## Claims and branches

None.

## Evidence

- stevekinney/lincoln-dads#1 merged as `64ac2e0` and stevekinney/lincoln-dads#2 merged as `d26e3ff`, each through the guarded merge with a clean Codex review and no review threads.
- LD-2 delivered through stevekinney/lincoln-dads#3, merged as `ac94d3b`. See "Scaffold evidence" for the deployment boundary.

### LD-3 authentication verification evidence

- stevekinney/lincoln-dads#9 merged as `306c299459405ac9e7ef6273587e5a6ed18e6ee7` through the guarded merge. The stickler passed every criterion, Codex's three findings (contract routes, the passkey fixture, email-change token replay) are fixed and their threads resolved, and CI is green. The selection decision is `selected` (`docs/spikes/authentication.md`).
- Delivery boundary, observed by the coordinator on 2026-11-29:
  - The preview migration had nothing to apply (0000 to 0003 were already present).
  - `npm run deploy:preview` from `306c299` deployed version `7b947870-5e5a-4d13-b973-e43fc743ad07`.
  - `PLAYWRIGHT_BASE_URL=https://lincoln-dads-preview.lostgradient.workers.dev npx playwright test tests/authentication.spec.ts -g "scanner|email change|passkey"` exited 0 with 4 passed (AC-1, AC-4 including `email_in_use`, AC-5).
  - `GET /health` returned 200 `{"status":"ok","database":"ok"}`.
- Preview Hyperdrive `deb18464387b49c684467177e8dc7637` reads back `caching.disabled: true`. The production configuration must match; LD-13 checks it.

## Blockers

None recorded yet.
