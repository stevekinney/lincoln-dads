# Authentication spike: Better Auth on the deployed preview

This records the verification LD-3 asked for. Better Auth was exercised in the deployed preview Worker (`https://lincoln-dads-preview.lostgradient.workers.dev`) backed by the Neon `preview` branch through Hyperdrive. Test recipients are `@lincolndads.test` addresses delivered through the capture adapter (`test_inbox`); no real email was sent.

## Versions

- `better-auth` 1.7.29 (includes the `magic-link` plugin, the Kysely adapter and the SvelteKit cookie integration)
- `@better-auth/passkey` 1.7.29 (WebAuthn through `@simplewebauthn`)
- SvelteKit 3.4.1, Kysely 0.29.9 over `pg`, Wrangler 4.169.1, Playwright 1.65.1

## How the integration fits Better Auth

- The Better Auth `user` model is mapped onto `people`. `people.email_verified` is the boolean Better Auth requires. A trigger keeps it in step with `email_verified_at`, which is the source of truth since migration 0002 (see below), and turns an empty display name into null.
- Better Auth's own `GET /magic-link/verify` and `GET /verify-email` redeem a token on GET, so a mail scanner would consume the link. The emails carry links to our own pages (`/sign-in/finish`, `/email-change`), whose GET only renders a form. The POST handler calls `auth.api.magicLinkVerify` or `auth.api.verifyEmail` on the server. The HTTP handler is exposed only for the four passkey ceremony routes; everything else under `/api/auth` is 404.
- Better Auth answers success for an email change to a taken address (to avoid probing). The contract wants `email_in_use`, so `requestEmailChange` checks first and the unique constraint covers a race at confirmation.
- Administrator verification is stored in `administrator_verifications` (one row per session: `verified_at`, `last_request_at`), written by an after-hook on `/passkey/verify-authentication`. The 30 minute and 8 hour rule is the pure function `isVerificationCurrent`. Deleting a session deletes its verification.
- A passkey is an additional administrator check on an existing email-link session, never a way to sign in. Every passkey ceremony needs a session, and the passkey must belong to that session's person, so a ceremony without a session is 401 and creates no session. Better Auth mints a new session on a successful verification; the earlier session for the same person ends and the verification is recorded against the new one.
- Passkey registration is limited to administrators, and a second passkey needs a current verification. Passkeys require user verification.
- `people.email_verified_at` is the source of truth (migration `0002-email-verified-source.sql`): writing the timestamp decides `email_verified`, and only a write of the boolean alone (what Better Auth does) decides the timestamp.
- Every `/__test` route, including `/__test/administrator`, is 404 outside preview and development and without the `x-test-inbox-token` header.
- The email-change request form lives on `/profile` (minimal, LD-15 styles it) and its confirm page is `/email-change`. Passkey enrollment and verification live at `/admin/passkey`.
- `verifications` is exempt from the `people.id` foreign key (amended AC-7): sign-in tokens exist before the person and passkey challenges are anonymous.

## Checks

Preview commands ran from the repository root with `PLAYWRIGHT_BASE_URL=https://lincoln-dads-preview.lostgradient.workers.dev`, `DATABASE_URL` set to the Neon `preview` branch and `TEST_INBOX_TOKEN` set to the preview secret.

- AC-1 (preview): `npx playwright test tests/authentication.spec.ts -g "scanner"`, exit 0, 1 passed. A cookie-less GET of the link returned the "Finish signing in" page with no `Set-Cookie`, and created no person or session. `GET /api/auth/magic-link/verify?token=…` returned 404. The browser then redeemed the same link, so the scan consumed nothing. Response header on the POST: `Set-Cookie: __Secure-better-auth.session_token=<redacted>; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax`. The `returnTo` survived.
- AC-2: `npm run test:unit -- authentication` (controlled clock for the 15 minute case, success at 14 minutes) and `npx playwright test tests/authentication.spec.ts -g "expired|reused"` (preview, 2 passed). Both fail without a session and render "This link has expired".
- AC-3: `npm run test:unit -- return-to`, 21 passed. A relative path is kept; absolute, protocol-relative, backslash and control-character values become `/`. The e2e `returnTo` test confirms it through the round trip.
- AC-4 (preview): `npx playwright test tests/authentication.spec.ts -g "email change"`, exit 0, 2 passed. The email stayed unchanged until the POST on the confirm page, `people.id` was unchanged afterward, the new address signed in as the same person, and the old address received nothing but its sign-in link. A GET of `/api/auth/verify-email` is 404.
- AC-5 (preview): `npx playwright test tests/authentication.spec.ts -g "passkey"`, exit 0, 1 passed. With a Chromium virtual authenticator the administrator enrolled a passkey and verified with it. The administrator test route returned 303 to enrollment before enrollment, 403 after enrollment without verification, 200 right after verification, 403 for a second email-only session of the same person, and 404 for a member and for a signed-out request. `npm run test:unit -- authentication -t "verification window"`: 4 passed (pure function: valid 29 minutes after the last request, expired at 30 and 31, refused at 8 hours 1 minute under continuous activity; database-level test at boundary instants only, with a controlled clock: valid at 29 and again 29 minutes later, refused 31 minutes after that, and, with the last request 30 seconds before the 8 hour mark, valid at 7h59m and refused at 8h01m).
- AC-6 (preview): `npx playwright test tests/authentication.spec.ts -g "grant|reset"`, exit 0, 1 passed. `npm run admin:grant -- admin-test@lincolndads.test` printed "Granted the administrator role…"; the next administrator request was a 303 to `/admin/passkey`. After enrolling and verifying, `npm run admin:reset-passkeys -- admin-test@lincolndads.test` printed "Deleted 1 passkey(s) and ended 1 session(s)…"; the earlier session was then refused (404) and the passkey count query returned 0.
- AC-7: `npm run db:migrate` on a throwaway Neon branch: run 1 exit 0 "Applied 2 migration(s): 0000-baseline.sql, 0001-authentication.sql", run 2 exit 0 "No migrations to apply." (This proof predates `0002-email-verified-source.sql`, which came in the repair pass. CI's migrate step applies all three on every run, including at head `3ee285a`, and 0002 adds no foreign keys.) Foreign keys referencing `people`: `administrators_person_id_fkey`, `sessions_user_id_fkey`, `accounts_user_id_fkey`, `passkeys_user_id_fkey`, `administrator_verifications_person_id_fkey`. `verifications` is exempt by amendment.
- AC-9: `npm run test:unit -- authentication -t "email in use"`, 2 passed: the request is refused with `email_in_use`, both people are unchanged, and nothing was emailed. A race that reaches the unique constraint also reports `email_in_use`.
- AC-10: `npm run test:unit -- test-routes`, 43 passed in the CI `unit` job at head `3ee285a`. Both routes answer 404 for every environment value except exactly `preview` and `development`, and the inbox answers 404 without the `x-test-inbox-token` header or with a wrong one. On the preview: inbox without the token 404, with it 200; administrator route signed out 404.

## Findings

### Hyperdrive query caching breaks authentication reads

The first preview run of AC-4, AC-5 and AC-6 failed because Hyperdrive caches identical read queries for the configured `max_age` (60 seconds, plus 15 seconds of stale-while-revalidate) and does not invalidate them on writes. Reading the capture inbox, writing a new message and reading again returned the stale empty result for more than 65 seconds, although the row was in the database. For authentication this would let a session deleted by `admin:reset-passkeys` keep working, and make passkey counts and verification state stale.

The coordinator disabled caching on the preview configuration (`caching.disabled: true`, read back), after which the same commands passed. **The production Hyperdrive configuration must also disable caching**, or use a separate cache-disabled configuration for session, permission and read-after-write queries.

### A hydration race, not a Better Auth fault

After caching was disabled, the passkey test still failed once: the enroll click ran before the page had hydrated, so the status stayed `idle`. The page now exposes `data-hydrated` and the test waits for it. The failure was in the test, not in Better Auth or the deployment.

### Email-change links need their own single-use record

An email-change token is a signed value, not a stored row, so Better Auth cannot mark it used. Its binding to the old address stopped a replay only until the address changed back: after A to B and B to A, the first link matched again and redeemed a second time. `confirmEmailChange` now claims the hash of each token in `consumed_email_change_tokens` (migration `0003`, primary key, so the claim is atomic) before applying the change and refuses a token already claimed with `token_expired`. A failed attempt releases its claim so the link can be retried, and rows older than two days are pruned. Regression tests: A to B confirmed, B to A confirmed, then replaying the first link is refused and the email stays A; and a failed confirmation releases its claim.

The sign-in link does not have this shape. Better Auth stores it as a verification row and consumes it atomically on the first redemption, so a redeemed link is gone whatever the person's address is. A test signs in twice with fresh links and shows both earlier links are refused.

### Other notes

- Error codes: `token_used` folds into `token_expired`, because Better Auth consumes used tokens and deletes expired ones, so used, expired and unknown tokens are indistinguishable and all render the expired state. `not_signed_in` is kept for an email-change request without a matching session. The coordinator will amend the contract for both.
- The email-change link lasts 24 hours, per the contract. The first revision used 1 hour; the unit test now checks refusal after 24 hours.
- Rate limiting is disabled in this integration. The contract assigns per-address and per-IP limits to LD-15.

## Deployed revision and results

The pull-request preview run used migrations `0000` to `0002` on the Neon `preview` branch and this deployment, built from a clean working tree at the commit below. A later deployment with migration `0003` re-ran AC-4, and the post-merge deployment re-ran AC-1, AC-4 and AC-5 (both recorded below and in `docs/delivery-record.md`).

| Check | Worker version ID | Built from | Result |
| --- | --- | --- | --- |
| AC-1 `-g "scanner"` | `c972bb2a-69c3-4877-aa44-5cc83dff1a1a` | `c792a8d781137c89f2a6222c303a869b15054ef4` | exit 0, 1 passed |
| AC-2 `-g "expired\|reused"` | `c972bb2a-69c3-4877-aa44-5cc83dff1a1a` | `c792a8d781137c89f2a6222c303a869b15054ef4` | exit 0, 2 passed |
| AC-4 `-g "email change"` | `c972bb2a-69c3-4877-aa44-5cc83dff1a1a` | `c792a8d781137c89f2a6222c303a869b15054ef4` | exit 0, 2 passed |
| AC-5 `-g "passkey"` | `c972bb2a-69c3-4877-aa44-5cc83dff1a1a` | `c792a8d781137c89f2a6222c303a869b15054ef4` | exit 0, 1 passed |
| AC-6 `-g "grant\|reset"` | `c972bb2a-69c3-4877-aa44-5cc83dff1a1a` | `c792a8d781137c89f2a6222c303a869b15054ef4` | exit 0, 1 passed |

After the review finding recorded above, migration `0003` was applied and the Worker redeployed. The AC-4 check was re-run on that deployment:

| Check | Worker version ID | Built from | Result |
| --- | --- | --- | --- |
| AC-4 `-g "email change"` | `a72f4001-7a6e-45f0-a74b-57e6800afeee` | `238283d9599541be2ca53ce584c569677b3406b1` | exit 0, 2 passed |

The version ID is the newest entry of `npx wrangler deployments list --env preview`.

Selection decision: selected
