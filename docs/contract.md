# Lincoln Dads project contract

This contract governs every Lincoln Dads issue. `REQUIREMENTS.md` is authoritative for product behavior. This file records the decisions and shared interfaces that turn it into buildable work. The frozen design in `design/` is authoritative for what people see. An issue may narrow this contract but never contradict it. A change here that alters an interface reopens every issue that depends on it.

## Brief

Lincoln Dads helps dads find a local chapter and get together for recurring meetups. It launches at `lincolndads.com` with one published chapter, Drinking Lincoln Dads in Denver, and supports chapters nationwide. Visitors search by ZIP code or city, subscribe to a chapter's invitations, and RSVP to meetups. Chapter leaders run meetups and invitations. Administrators approve chapters and leaders and keep the directory healthy.

## Current state

At the anchor commit `5f161f7` the repository holds `REQUIREMENTS.md`, the superseded `public-flow-wireframes.html`, and plugin settings. There is no application code, no Neon project and no Cloudflare zone for the domain. The agreed design lives on the "Lincoln Dads prototype" canvas and is frozen into `design/` by the design freeze pull request.

## Decisions

The owner made each decision below in the planning conversation on 2026-11-29 unless it is marked as a planner decision. The owner may overturn a planner decision. `docs/delivery-record.md` keeps the dated log.

### Product

- The founding chapter is "Drinking Lincoln Dads" (DLD). The site and brand are "Lincoln Dads". The founding story on the home page is approved copy.
- A chapter slug comes from the chapter name and is shown to the leader during setup, with a numeric suffix (`-2`, `-3`) when taken. It is fixed at publication and survives renames. Chapter URLs are `/chapters/{slug}`, history is `/chapters/{slug}/meetups`, and meetups are `/meetups/{meetup id}`.
- The wireframe frames 05–07 (a separate per-RSVP verification link) are superseded. A signed-out visitor who wants to RSVP signs in through the standard email link and returns to the same meetup.
- Every emailed link that changes state opens a page with one button, and only the button press acts: sign-in, subscription confirmation, email-change verification and unsubscribe. Opening a link, by a person or a mail scanner, never changes state. This mirrors the requirement that nothing is recorded from merely opening an invitation.
- Sign-in links are single use, expire after 15 minutes, and return the person to the page where they started. A subscription confirmation is a sign-in link carrying a subscribe intent: confirming signs the person in, activates the subscription, and lands on the subscription confirmation page with upcoming meetups.
- Administrator passkey verification lasts 2 hours from the last administrator request and at most 24 hours, after which administrator pages ask for the passkey again (owner decision, 2026-12-14, replacing the planner's 30 minutes and 8 hours).
- An administrator cannot approve or decline their own application (planner decision, confirmed by the owner 2026-12-14).
- The public contact address is `hello@lincolndads.com`, routed to the owner through Cloudflare Email Routing (owner decision, 2026-11-29). It appears on the leader dashboard for chapter-detail change requests, in administrator passkey recovery copy, and on the error page. The issues that own those surfaces each carry it as a criterion.

### Platform

- SvelteKit and TypeScript on Cloudflare Workers, with Neon PostgreSQL through Hyperdrive and Cloudflare Queues for email work, as the requirements state.
- Local tooling: npm, Vitest 5 with `@cloudflare/vitest-plugin` for Worker-runtime tests, and Playwright for browser flows. `@cloudflare/vitest-pool-workers` is deprecated and is not used.
- Layout: one SvelteKit app at the repository root. `src/` holds the app: `src/lib/server/` for database, authentication, email and permissions, `src/routes/` for pages, and `src/worker/` for the queue consumer and scheduled recovery. The other folders are `migrations/`, `tests/`, `design/`, `docs/`, `static/` and `.github/`.
- Neon project in the Lost Gradient organization (`org-silent-bread-02130439`), with branches `production`, `preview` and `development`; Cloudflare resources in the Lost Gradient account (planner decision).
- Database access uses Kysely over `pg` through the Hyperdrive binding. Better Auth uses the same connection through its Kysely adapter. Plain SQL migrations live in `migrations/` and are applied by `npm run db:migrate` (planner decision).
- Location search uses the public-domain US Census Gazetteer files (ZCTA and incorporated-place centroids, including the District of Columbia), loaded into PostgreSQL by the schema issue LD-14 as `gazetteer_zip_codes` and `gazetteer_places`, which chapter publication and administrator location edits also read, with distance computed in SQL using the haversine formula. No third-party geocoder sees a visitor's search, and the search location is never stored (planner decision).
- Environments:
  - Local development: Wrangler with a Neon development branch.
  - Preview: a stable `workers.dev` hostname with its own Neon branch, isolated preview data and test recipients only.
  - Production: `lincolndads.com`, once the owner-action issue moves the zone to Cloudflare and confirms Workers Paid.
- Passkeys bind to the host name, so each environment has its own relying party ID.

### Owner review (2026-12-14)

The owner reviewed the open questions on 2026-12-14. `docs/delivery-record.md` logs the review.

Confirmed as written, so the earlier "the owner may overturn" qualifier no longer applies to them:

- One pending application per person, of either type.
- Rate limits of 5 requests per email address and 20 per client IP address per hour, counted across sign-in, subscription-confirmation and email-change requests.
- Email-change links last 24 hours and are single use. Unsubscribe links never expire.
- A signed-in member subscribing with their own verified address is subscribed immediately.
- Account deletion deletes a draft chapter its sole leader leads, and the last administrator may delete their account.
- Resubscribing to an archived chapter is refused.
- Location search uses the Census Gazetteer.
- The display-name fallbacks "Your profile" and "Hosted by a chapter leader".
- Desktop copy is canonical and the phone boards govern layout only.
- Unknown deliveries are resolved by the owner through `npm run outbox:unknown`, with no administrator screen.
- Display names are at most 80 characters.
- An administrator cannot decide their own application.
- The planner copy rows MAIL-20, MANAGE-28, MANAGE-29, EDIT-23, EDIT-24, QUEUE-27, QUEUE-28 and PROF-16.

The remaining planner decisions are implementation choices (database access, test harness, header mechanics and the like) and stay planner decisions.

Changed or added by the owner:

- **Passkey window**: 2 hours from the last administrator request and at most 24 hours (see Product).
- **Privacy page**: `/privacy` is a public page with the copy in design row PRIV-01. A site footer (FOOT-01) links to it on every page that uses `site-header.svelte`. Every meetup email footer links to it as well (MAIL-21). The owner approves the PRIV-01 copy before launch. Until that approval is recorded in `docs/delivery-record.md`, LD-13 cannot pass. The page is its own issue, LD-19. It is blocked by LD-4, which supplies the provider's name, and by LD-17, which supplies the header and footer. It starts once the owner's approval is recorded.
- **Postal address**: every meetup email (invitation, update and cancellation) ends with the line in MAIL-21, which shows the Worker variable `MAILING_ADDRESS`. The owner supplies the address. In preview and production `MAILING_ADDRESS` is a Worker secret set by the coordinator, so no `wrangler.jsonc` `vars` block declares it and no deploy can drop it. The preview value is set before LD-9's preview checks, and the production value before LD-13 passes. `.dev.vars.example` holds a non-secret example address for local and CI runs.
- **Bounces and complaints**: the selected provider's bounce and complaint webhook unsubscribes the person from every chapter and stops every meetup email to them, including update and cancellation notices for meetups they RSVPed to (owner decision, 2026-12-14, second review; see Email delivery, Suppression). LD-4 must confirm that the provider sends signed webhooks for hard bounces and complaints.
- **Founding chapter members**: there is no import. The owner announces the site outside the app, and each person subscribes and confirms their own address.
- **Calendar**: meetup pages keep the `.ics` download and add an "Add to Google Calendar" link (MEET-05). The link carries only the meetup's public details.
- **Operations**: production has error alerting (see Email delivery, Operations digest), Workers Logs enabled, and a recorded Neon point-in-time restore drill. LD-13 carries all three.

### Selection gates

- Authentication: closed. Better Auth was selected when LD-3 passed on the deployed preview (2026-11-29; `docs/spikes/authentication.md`), and its tables are fixed by migrations `0001` to `0003`.
- Email delivery: Cloudflare Email Sending, the first candidate, fails the policy check: its FAQ answers "No. Email Service supports transactional email only." to whether it can carry marketing email. The owner chose to evaluate Resend and SendGrid (2026-11-29). One of them is selected only after the email evaluation issue confirms its policy allows opt-in chapter invitations, its daily limit covers at least 300 sends (3 mailings × fewer than 100 launch subscribers), its duplicate-safety mechanism is observed, and it sends signed webhooks for hard bounces and spam complaints (owner decision, 2026-12-14). One provider carries all mail.

### Grooming amendments (2026-11-29)

These planner decisions settle gaps the issue grooming exposed. The owner may overturn any of them.

- Pending applications: a person may have at most one pending application at a time, of either type, as START-08 shows. This replaces "one pending application per person per target".
- The email-change link expires after 24 hours and is single use. Unsubscribe links in email footers never expire.
- Sign-in, subscription-confirmation and email-change requests are rate limited together: 5 requests per email address per hour and 20 per client IP address per hour, counted across all three request types. Requests over the limit get the same "check your email" answer and send nothing.
- Display names: when a person has no display name, the header shows "Your profile", and a meetup's host line reads "Hosted by a chapter leader". The host is the meetup's `creator_person_id`; if that person was deleted, the host line uses the same fallback.
- Location search is submitted by POST (`/?/search`), so typed places never appear in URLs or Worker request logs. Same-distance results sort by chapter name, and ambiguous-city choices sort alphabetically by state.
- A signed-in member subscribing with their own verified address on a chapter page is subscribed immediately. Any other address gets the confirmation email.
- Resubscribing to an archived chapter is refused, and the button is hidden. A confirmation link for a chapter that is no longer published creates nothing and shows the expired state.
- Account deletion also deletes a draft chapter whose only leader is the deleted person (PROF-13), and nulls `meetup_mailings.requester_person_id`. The last administrator may delete their account; the owner restores access with `npm run admin:grant`. The PROF-14 vacancy callout appears only for published chapters.
- A draft chapter's name is private: the sign-in pages show it (SIGN-02, SIGN-07) only from a server-signed return label, never from a raw query parameter.
- The chapter-approval email's button is a standard sign-in link (single use, 15 minutes) whose return path is that chapter's setup page, exactly as MAIL-12 states. LAND-07 (`/setup/{chapterId}`) is shown when that link is opened after it expired or was used. It shows the applicant's email only from a server-signed return label minted at approval and carried in the link's return path. Without a valid label it shows no email. This works whether or not the authentication library keeps used or expired tokens. Its button requests a fresh sign-in link to the same address.
- Outbox: a delivery left `sending` for more than 15 minutes becomes `unknown`. Unknown deliveries are listed with the owner command `npm run outbox:unknown`, because no administrator screen is designed for them. Publishing with the invitation on and zero active subscribers creates no mailing, so the one initial invitation stays available.
- The administrator header and sub-navigation (PASS-01, PASS-02) belong to LD-10, the passkey gate, which every administrator page already depends on.

## Interfaces

These operations are shared across issues. Each issue implements the operations it names exactly as written here: same fields, errors and owning store.

### Identity and permissions

- **Person**: `people.id` is a stable UUID and the only identity other records reference. `people.email` is unique and normalized (trimmed, lowercased). `display_name` is optional, and `email_verified_at` is null until verification.
  - Authentication records (accounts, sessions, verification tokens, passkeys) reference `people.id`. Their exact tables are fixed by the authentication verification issue.
- **Sign-in**: `requestSignIn(email, returnTo, intent?)` always answers "check your email" whether or not the address exists. It never reveals membership.
  - `intent` is `{ kind: "subscribe", chapterId }` or absent.
  - `returnTo` must be a same-origin relative path; anything else becomes `/`.
  - `finishSignIn(token)` runs only on POST from the finish page. It redeems the token once and creates or verifies the person. It performs the intent if any, then starts a session and redirects to `returnTo`.
  - Error: `token_expired` covers expired, used and unknown tokens, because Better Auth consumes used tokens and deletes expired ones, so they can't be told apart (LD-3 evidence). It renders the "link expired" state. `not_signed_in` is returned for an email-change request without a session.
- **Email change**: `requestEmailChange(personId, newEmail)` sends a verification to the new address. The old address keeps receiving email until `confirmEmailChange(token)` (POST) succeeds.
  - Success updates `people.email` and keeps the person ID, subscriptions, RSVPs, applications and roles.
  - Errors: `email_in_use`, `token_expired` (also covers a used link; every consumed email-change token is recorded, so a replay is refused) and `not_signed_in`.
- **Roles**:
  - **member**: any signed-in, verified person.
  - **leader of chapter C**: a `chapter_leaders` row for C.
  - **administrator**: an `administrators` row. Administrator access additionally requires a passkey verification within the window in Decisions.
  - `requireRole` lives in `src/lib/server/permissions.ts`. Every server load and action calls it before reading private data. Unauthorized requests get HTTP 404 for private resources and 403 for actions on visible resources.
- **Visibility**:
  - Public: published and archived chapters, published and canceled meetups (draft meetups are never public), and the Going total.
  - Leader of C: C's draft chapter, C's meetup drafts, names and responses for C's meetups, and C's active subscriber count.
  - Administrator (verified): everything, including emails and rosters.
  - Never public: attendee names, "Can't go" responses, invitation counts, email addresses.
- **Administrator bootstrap**: `npm run admin:grant -- <email>` and `npm run admin:reset-passkeys -- <email>` run by the owner with database credentials.
  - Grant creates the person if needed, adds the administrator role, and requires passkey enrollment at next administrator access.
  - Reset deletes that person's passkeys and ends their sessions.
  - No HTTP route creates an administrator.

### Chapters and membership

- **Chapter status** moves `draft` → `published` → `archived`, recorded with `published_at` and `archived_at`.
  - `publishChapter(chapterId)` by a leader of the chapter requires name, city, state and IANA time zone. It errors with `missing_fields: string[]`.
  - Publishing resolves coordinates from the Gazetteer for the city and state (error `location_not_found`) and fixes the slug.
- **Coordinates** are resolved again whenever an administrator changes city or state. Existing meetups keep their own time zone when the chapter's changes.
- **Applications**: `chapter_applications` has `type` (`new_chapter` or `takeover`), `status` (`pending`, `approved` or `declined`), `applicant_person_id`, `proposed_city`, `proposed_state`, `target_chapter_id`, `note`, `reviewer_person_id`, `reviewed_at`, `resulting_chapter_id` and `decision_note`.
  - At most one pending application per person, of either type (see Grooming amendments).
  - `resulting_chapter_id` is nullable and set to null if that draft chapter is later deleted (account deletion of its sole leader); approval sets it, and `approveNewChapter` enforces it.
- `approveNewChapter(applicationId, reviewerId, note?)` commits three steps in one transaction: mark approved, create the draft chapter, and assign the applicant as leader. Each step is its own reusable function (`createDraftChapter`, `assignLeader`) so a later self-serve flow can reuse them.
- `approveTakeover(applicationId, reviewerId, note?)` locks the chapter row and rechecks that it has no leader (error `vacancy_filled`) before assigning.
  - The takeover form closes when the chapter has a leader again.
- `declineApplication` creates nothing. Both decisions queue the decision email in the same transaction.
- The reviewer cannot be the applicant (error `self_review`).
- **Vacancy** is derived: a published chapter with zero `chapter_leaders` rows. It is never stored.
- **Archival**: `archiveChapter(chapterId)` takes a row lock on the chapter. It errors with `upcoming_meetups: meetupId[]` while any published meetup starts in the future. Meetup publication takes the same lock, so archival and publication serialize.
- **Subscriptions**: `chapter_subscriptions` has `person_id`, `chapter_id`, `status` (`active` or `unsubscribed`), `subscribed_at` and `unsubscribed_at`, unique on person and chapter.
  - An active subscription requires a verified person and a published chapter.
  - Unsubscribing takes effect immediately. A footer unsubscribe link carries a signed, chapter-scoped token that works signed out through the POST confirm page.

### Meetups and RSVPs

- **Meetup status** moves `draft` → `published` → `canceled`. Cancellation is final.
  - Fields: `start_at` (UTC instant), `time_zone` (IANA, defaulted from the chapter), optional `title`, `venue_name`, `address`, optional `notes`, `cancel_reason`, `published_at`, `canceled_at` and `creator_person_id`.
  - The label is `title` when present, else `venue_name`, everywhere a meetup is named.
- `publishMeetup(meetupId, { sendInvitation })` requires venue name, address, date and time, and a start in the future (error `start_in_past`).
  - With `sendInvitation`, the same transaction creates the initial invitation mailing and one pending delivery per active subscriber at that moment.
- `sendInitialInvitation(meetupId)` exists for a published, upcoming meetup with no invitation. It errors with `invitation_exists`, enforced by a unique index on `meetup_mailings (meetup_id) WHERE type = 'invitation'`, so concurrent confirmations create one mailing.
- `updateMeetup(meetupId, changes)` changes date, time, venue name or address. It preserves RSVPs and creates an `update` mailing describing the changed fields.
  - `cancelMeetup(meetupId, reason?)` closes RSVPs and creates a `cancellation` mailing.
  - Both are allowed to the chapter's leaders and to administrators.
- **RSVP**: `setRsvp(meetupId, personId, response)` takes `going` or `cant_go`, at most one row per meetup and person.
  - Allowed only for a verified, signed-in person, a published meetup and a time before `start_at`.
  - Errors: `rsvp_closed_started`, `rsvp_closed_canceled`.
  - Changes are allowed until start.
  - The public count is the number of `going` rows.

### Routes

Public: `/meetups/{meetupId}/calendar.ics`, `/account-deleted`, `/`, `/chapters`, `/chapters/{slug}`, `/chapters/{slug}/meetups`, `/meetups/{meetupId}`, `/start`, `/sign-in`, `/sign-in/finish`, `/subscribed`, `/unsubscribe`, `/email-change`, `/setup/{chapterId}`, `/privacy`.

Provider events: `POST /api/email/events` (LD-6), authenticated by the provider's webhook signature.

Member: `/profile`.

Leader: `/leader`, `/leader/history`, `/leader/meetups/new`, `/meetups/{meetupId}/edit`, `/meetups/{meetupId}/manage`.

Administrator: `/admin/passkey`, `/admin/applications`, `/admin/applications/{applicationId}`, `/admin/chapters`, `/admin/chapters/{chapterId}`, `/admin/people`.

Preview and development only: `/__test/...`.

The frozen boards' in-page links such as `AdminChapters.dc.html#people` are prototype navigation. The built routes are the ones listed here: the People view is `/admin/people`, and "Needs a leader" is `/admin/chapters?filter=needs-leader`.

### Error codes

In addition to the codes named in each operation:

- `application_decided`
- `chapter_not_draft`, `chapter_not_published`, `chapter_archived`
- `meetup_not_upcoming`, `meetup_not_draft`, `meetup_canceled`
- `no_changes`
- `missing_fields` (meetups, alongside chapters)
- `location_not_found`
- `rate_limited` (logged only; the visitor sees the normal answer)
- `invalid_local_time`

### Email delivery

- Every email is sent from `Lincoln Dads <meetups@lincolndads.com>`, a constant inside the adapter. The email adapter is `sendEmail({ deliveryId, to, subject, html, text, unsubscribeUrl })` returning `{ outcome: "sent" | "failed" | "unknown", providerMessageId }` in `src/lib/server/email.ts`. It never retries internally, passes `deliveryId` as the provider idempotency key when one exists, and sets `List-Unsubscribe` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click` when `unsubscribeUrl` is given. Outside production it refuses any recipient not in `TEST_RECIPIENT_ALLOWLIST`, which holds plus-addresses on the owner's inbox, configured as a secret and never committed.
- Transactional authentication emails (sign-in, subscription confirmation, email change) are sent in the request through the email adapter, with no outbox. A failure shows "we couldn't send the email, try again". Before the provider is selected, preview and development tests use a capture adapter writing to a `test_inbox` table, read through the token-guarded `GET /__test/inbox`, which responds 404 in production.
- Meetup mailings and application decision emails use the outbox:
  - A `meetup_mailings` row records the type (`invitation`, `update`, `cancellation` or `application_decision`), the requester, queue time and content snapshot, with `meetup_id` nullable and `application_id` set for decision emails.
  - Each delivery row also stores its own rendered subject, HTML and text, because update and cancellation footers differ by recipient.
  - Delivery rows record the mailing, person, address, status (`pending`, `sending`, `sent`, `failed`, `unknown` or `discarded`), timestamps, provider message ID and a stable delivery ID.
  - They are committed with the triggering change.
  - After commit the app enqueues delivery IDs to Cloudflare Queues. A scheduled recovery pass every 5 minutes enqueues deliveries still `pending` after 2 minutes.
  - The consumer sends each delivery at most once per recipient. An `unknown` outcome is never resent automatically unless the selected provider's idempotency key makes a resend safe, and `unknown` deliveries are listed for administrator review.
- **Recipient rules for update and cancellation**: everyone who RSVPed (either response, subscribed or not), plus initial invitation recipients whose subscription is still active, deduplicated by person, excluding suppressed people (see Suppression).
- **Suppression**: `people.email_suppressed_at` (LD-14) is set to the time of the first hard bounce or spam complaint for the person's address (LD-6), and only while it is null. While it is set, `selectNoticeRecipients` leaves the person out, and the consumer moves any `invitation`, `update` or `cancellation` delivery for them to `discarded` without calling the provider (LD-6). Sign-in, subscription-confirmation, email-change and `application_decision` emails still go, because the person asked for them. Any resubscribe clears it (LD-18), and so does a confirmed email change (LD-15).
  - Unsubscribing removes only the invitation-based eligibility.
- **Postal address and privacy link**: every invitation, update and cancellation email ends with the MAIL-21 footer line, which shows `MAILING_ADDRESS` and a link to `https://{host}/privacy`. Rendering refuses with a configuration error when `MAILING_ADDRESS` is empty. Authentication and application decision emails don't carry it.
- **Provider events** (LD-6): `POST /api/email/events` receives the selected provider's webhook.
  - It verifies the signature with the Worker secret `EMAIL_WEBHOOK_SECRET`, using the scheme `docs/spikes/email.md` records. An unsigned or invalid request gets 401 and changes nothing.
  - The spike records whether the scheme is symmetric (a shared secret, such as an HMAC) or asymmetric (a provider key pair, such as ECDSA). For an asymmetric scheme, `EMAIL_WEBHOOK_SECRET` holds the verification (public) key. Tests generate their own key pair and sign with its private half. On the preview, the coordinator sets the public half of a key pair it generates, and preview checks sign with the private half, read from the coordinator's environment variable `EMAIL_WEBHOOK_SIGNING_KEY` (never committed, and only ever a preview test key). Only production registers the provider's real webhook.
  - On a hard bounce or a spam complaint for an address that belongs to a person, it sets every active subscription of that person to `unsubscribed`, with `unsubscribed_at` now and `unsubscribe_reason` `bounced` or `complained`. It answers 200.
  - Soft bounces, delivery events and unknown addresses are acknowledged with 200 and change nothing. Repeating an event changes nothing more.
  - The route is exempt from the cross-site form check, like the one-click unsubscribe.
  - A person unsubscribed this way can subscribe again through the normal confirmation flow.
- `chapter_subscriptions.unsubscribe_reason` (LD-14) is `member` when the person unsubscribed, and `bounced` or `complained` when a provider event did it. A CHECK constraint keeps it null exactly when the subscription is active, so resubscribing clears it. Unsubscribing a row that is already unsubscribed, by any path, changes nothing, so the first reason and time are kept.
- **Operations digest** (LD-6): server errors and delivery failures reach the owner by email.
  - `handleError` in `src/hooks.server.ts`, plus the queue consumer and the scheduled pass, record each unexpected error in `operational_events`. A row holds the time, the source (`request`, `queue` or `scheduled`), the route ID or handler name, and the error's name and message. It holds no request body, no query string, no email address and no person ID.
  - The scheduled pass emails the owner a digest at `hello@lincolndads.com` through `deliverEmail` when there are new `operational_events` rows, or new `failed` or `unknown` deliveries, since the last digest. It sends at most one digest an hour, with counts and the newest 20 error lines.
  - Outside production the digest goes to `hello@lincolndads.test`, so it lands in the capture inbox.
  - `operational_digests` records each digest that was sent. A digest that fails to send records nothing, and the next pass tries again.
  - Error messages are redacted before they are stored: email addresses, UUIDs, query strings and anything from the first `{` onward are removed (LD-6).
  - `npm run operations:test-event` (LD-6) is an owner command that records one test event, so LD-13 can observe the production digest without causing a real error.
- **Account deletion** discards pending and sending deliveries for the person and deletes their recipient-level delivery rows. Mailing rows keep only aggregate content.

### Shared implementation interfaces (readiness review, 2026-11-29)

Every issue builds against these exactly. Each is a planner decision the owner may overturn.

**Permissions** (`src/lib/server/permissions.ts`, created by LD-14):
- `getViewer(event): Promise<Viewer | null>` never throws.
- `requireRole(event, requirement): Promise<Viewer>` refuses with 404. `requireActionRole(event, requirement): Promise<Viewer>` has the same signature and refuses with 403. A caller uses `requireActionRole` only for an action on a resource the viewer can already see. In both, `requirement` is `{ kind: "member" }`, `{ kind: "leader", chapterId }` or `{ kind: "administrator" }`.
- `Viewer` is `{ personId, email, displayName, isAdministrator, isVerifiedAdministrator, leaderOf: string[] }`. `isAdministrator` comes from the `administrators` row; `isVerifiedAdministrator` adds the passkey window.
- Status rule: if the target resource is not visible to the viewer (a draft chapter, a draft meetup, another person's data), every read and every action returns 404, including actions. 403 is only for an action on a resource the viewer can already see. Pages that need a signed-in member or leader (`/profile`, `/leader`, `/leader/...`, `/meetups/{id}/edit` and `/meetups/{id}/manage`) redirect a signed-out visitor to `/sign-in?returnTo=` with the current path.
- A chapter's leader always gets the leader view of their chapter's pages. A verified administrator who doesn't lead the chapter gets the administrator variant where one exists (MANAGE administrator rows), and otherwise the same view a leader sees. An unverified administrator is treated as a member outside `/admin`.
- Header and profile role links (NAV-04, PROF-09, PROF-10) key on `isAdministrator` and `leaderOf`, not on passkey verification.

**Administrator gate** (`src/hooks.server.ts`, LD-10):
- It covers `/admin` and everything under it. `/admin` itself redirects to `/admin/applications`.
- Signed out: 404. Signed-in non-administrator: 404 everywhere, except `/admin/passkey`, which renders PASS-11 (denied).
- Administrator without a passkey: redirect to `/admin/passkey` (enroll). Administrator outside the verification window: redirect to `/admin/passkey?returnTo=`. `/admin/passkey` is exempt from the window.

**Signed labels** (`src/lib/server/signed-label.ts`, LD-14):
- `signLabel(payload, expiresInSeconds | null)` (null means no expiry) and `verifyLabel(token)` use HMAC-SHA256 with the Worker secret `LABEL_SIGNING_SECRET`, declared in `.dev.vars.example` and generated types.
- Payload kinds:
  - `{ kind: "sign-in", email, returnTo, chapterName? }`: carried on every sign-in and confirmation link as the `label` query value, valid 7 days. It lets the expired-link page (SIGN-10) show "We’ll send it to {email}" and lets SIGN-02 and SIGN-07 show a draft chapter name.
  - `{ kind: "chapter-setup", chapterId, email, city, state }`: minted by the outbox consumer when it sends the approval email, from the application row, and valid until 30 days after the application's `reviewed_at`. The mailing snapshot stores only `application_id`, never the return path, the label or the address. LAND-07 shows the email and place only from a valid label for the same chapter.
- The return path query parameter is always `returnTo`.

**Sign-in links** (`src/lib/server/sign-in.ts`, LD-15):
- `requestSignIn(email, returnTo, intent?)` sends now, through the email transport.
- `createSignInLink({ email, returnTo, intent?, label? }): Promise<string>` creates a single-use 15-minute link without sending. The outbox consumer calls it at send time for decision emails, so the approval email's MAIL-12 promise holds from the moment it is sent.
- `registerSignInIntent(kind, handler)` is the hook LD-18 uses for `subscribe`.

**Email transport** (`src/lib/server/email-transport.ts`, LD-4):
- `deliverEmail(message)` routes every email.
- Unless `APP_ENVIRONMENT` is exactly `production`: a `lincolndads.test` recipient is written to the capture inbox (`test_inbox`) and returns `sent`; an allowlisted recipient goes to `sendEmail`; anyone else is refused (`failed`).
- In production, everything goes to `sendEmail`.
- Authentication emails and the outbox consumer both use `deliverEmail`, never `sendEmail` directly.
- `src/lib/server/email-transport.ts` and `deliverEmail` are created by LD-4. LD-4 also exports `findProviderMessage(providerMessageId)`, which returns the provider's record of a sent message, for duplicate checks.

**Outbox** (`src/lib/server/outbox.ts`, LD-6):
- `createMailing(transaction, { type, meetupId?, applicationId?, requesterPersonId, snapshot, recipients })` inserts one mailing and one delivery per recipient inside the caller's transaction, and returns `{ mailingId, deliveryIds }`, or `null` when `recipients` is empty.
- Each recipient carries `{ personId, address, subject, html, text, unsubscribeUrl? }`, already rendered by the caller. The placeholder `{{signInLink}}` in decision emails is replaced at send time through `createSignInLink`.
- The caller calls `enqueueDeliveries(deliveryIds)` only after its transaction commits. The consumer acknowledges an ID with no row.

**Delivery columns** (LD-14):
- `meetup_email_deliveries` has `id`, `mailing_id`, `person_id` (nullable), `address`, `status`, `attempt_count` (starts at 0), `sending_started_at`, `sent_at`, `failed_at`, `unknown_at`, `discarded_at`, `provider_message_id`, `last_error`, `subject`, `html`, `text`, `unsubscribe_url`, `created_at` and `updated_at`.
- An `unknown` delivery returns to `pending` only when the selected provider honors an idempotency key, and at most until `attempt_count` reaches 3.
- `meetup_mailings.recipient_count` records the count at queue time, so "Invitation sent to 46" never changes after a later account deletion.

**Chapters** (LD-14):
- `chapters.leader_vacated_at` is set when the last leader is removed and cleared when a leader is assigned. The seed sets it for vacant fixtures, and QUEUE-12 and ADMCH-07 read it.
- `chapter_subscriptions.created_at` never changes on resubscribe.
- Archival leaves subscription rows as they are. "Active requires a published chapter" applies only when a subscription is created or reactivated.

**Test harness**, preview and development only. Every route here is guarded as LD-3's AC-10 guards the capture inbox: 404 unless `APP_ENVIRONMENT` is `preview` or `development`, and only with the `TEST_INBOX_TOKEN` header.
- `POST /__test/session { email }` (LD-14): creates or finds a verified person and returns a session cookie, so pages can be tested signed in before the sign-in user interface exists.
- `POST /__test/rate-limits/reset` (LD-15): clears rate-limit counters. Specs reset before each test that requests links.
- `POST /__test/administrator-verification { email, ageSeconds }` (LD-10): backdates a verification, so the window can be observed on the preview.
- `POST /__test/outbox` and `GET /__test/deliveries?mailingId=` or `?meetupId=` (LD-6): create a stranded pending mailing for the recovery check, and read delivery rows.
- Also approved, each guarded the same way: `POST /__test/draft-chapter` (LD-8) creates a draft chapter with a leader, `GET /__test/meetup-components` (LD-9) renders the reusable meetup components, and `GET /__test/administrator-shell` (LD-10) renders the administrator shell.
- `tests/database-helpers.ts` (LD-14) exposes `createPerson`, `createChapter`, `createMeetup`, `setRsvp`, `subscribe` and `reset` for local and CI runs against the CI PostgreSQL service. Specs that need a particular state create their own fixtures instead of relying on shared seed rows being unchanged.
- Time-zone formatting (MST and MDT names) is verified in unit tests with fixed instants, never through seed dates relative to the run time.
- Preview runs of owner commands read `DATABASE_URL` from the coordinator's environment (`neonctl connection-string preview`); specs never hold credentials.

**Meetup times:**
- Draft meetups store `local_date`, `local_time` and `time_zone` as entered, so any subset can be saved. `start_at` is computed when the meetup is published.
- A draft's time zone defaults from the chapter when the chapter has one, and is set from the chapter at meetup publication otherwise.
- A local time that doesn't exist (spring forward) is refused with `invalid_local_time`. An ambiguous time (fall back) takes the earlier instant.

**Slugs:**
- A slug is lowercased, with diacritics removed, apostrophes dropped, and every run of characters other than letters and digits replaced by one hyphen, trimmed of hyphens.
- If that leaves nothing, the slug is `chapter`. Taken slugs get `-2`, `-3` and so on.
- Examples:
  - "St. Paul Dads" becomes `st-paul-dads`.
  - "Dad's Night Out" becomes `dads-night-out`.
  - "Señor Dads" becomes `senor-dads`.
  - "!!!" becomes `chapter`.

**Leader dashboard:** chapters are ordered published before draft, then by name. Draft meetups list before upcoming ones, each by start or creation time. An unnamed draft is labeled "{city}, {state}", or "New chapter" when either is empty. A draft meetup with no title or venue is labeled "New meetup".

**Time zones:** the administrator details form offers the same seven LEAD-19 options as setup, and any other value is refused with `missing_fields`.

**Takeover:** `approveTakeover` also requires a published chapter, otherwise it fails with `chapter_not_published`.

**Unsubscribe links** (LD-18):
- An unsubscribe link carries a signed label `{ kind: "unsubscribe", personId, chapterId }` with no expiry, verified with `LABEL_SIGNING_SECRET`.
- `/unsubscribe` serves the LAND-01 confirm page on GET and unsubscribes on POST.
- The RFC 8058 one-click POST (`List-Unsubscribe=One-Click`) is accepted with no `Origin` header when its label is valid. It and `POST /api/email/events` (Email delivery, Provider events) are the only routes exempt from the server's cross-site form check, which the hook otherwise enforces.
- Preview specs get a link through the token-guarded `GET /__test/unsubscribe-link?email=&chapter=` (LD-18).
- CI and local runs generate `.dev.vars` from `.dev.vars.example`, which holds non-secret placeholder values for every declared secret. The coordinator sets preview Worker secrets.

**Subscriptions** (`src/lib/server/subscriptions.ts`, LD-18): `subscribe(transaction, { personId, chapterId })` and `unsubscribe(transaction, { personId, chapterId })` are idempotent. Both refuse a chapter that isn't published with `chapter_not_published`, except that unsubscribing from an archived chapter is always allowed.

**Concurrency:**
- `setRsvp` locks the meetup row (`FOR SHARE`). `cancelMeetup`, `updateMeetup`, `publishMeetup` and `sendInitialInvitation` lock it `FOR UPDATE`, so an RSVP either lands before a cancellation's recipient selection or is refused as canceled.
- `deleteAccount` locks the chapters the person leads (`FOR UPDATE`, in id order) before deciding vacancies and sole-led draft deletion.

**Applications:** a decided application keeps `reviewed_at` and its status even when the reviewer is later deleted, and `reviewer_person_id` becomes null. No database rule requires a reviewer on a decided row.

**Personal data in retained rows:**
- Mailing snapshots hold meetup and chapter content only, never a recipient's name or address. Decision emails keep personal content only on their delivery rows, which deletion removes.
- Rate-limit keys are HMAC-SHA256 digests keyed with `LABEL_SIGNING_SECRET`, so they can't be reversed.
- Account deletion also removes the person's `test_inbox` rows outside production.

**Captures and walkthroughs:**
- Every row with a frozen capture is compared with it. The interaction-only rule applies only to states with no frozen capture.
- Email rows are captured at 720 and 375. Built emails stay within 600px and must not scroll sideways at 375.

**Profile RSVPs:** "Your RSVPs" lists upcoming meetups first, then past ones, newest first. A canceled meetup the person answered appears among the past ones with a "Canceled" note. Counts in the PROF-13 and PROF-14 deletion panels are active subscriptions and RSVPs to upcoming published meetups. A zero count's bullet is left out.

**Readiness review round 2 decisions (2026-11-29):**
- Test runtimes: `vitest.config.ts` defines two projects, created by LD-14.
  - `workers` runs `tests/**/*.test.ts` except `tests/node/**` (an explicit exclude, so the two projects' files never overlap) in the Workers runtime through `@cloudflare/vitest-plugin`.
  - `node` runs `tests/node/**/*.test.ts` in Node with the Svelte Vite plugin. It is used for tests that read repository files, run commands, or render `.svelte` components with `svelte/server`.
  - `npm run test:unit` runs both. LD-4, which isn't blocked by LD-14, keeps its tests in the Workers project under `tests/`.
- Header variants: `site-header.svelte` takes `{ viewer, variant }`, and each page passes its variant explicitly, never derived from the path:
  - `public` is NAV-01, for signed-out visitors and landing pages;
  - `signed-in` is NAV-02;
  - `sign-in` is NAV-03, for `/sign-in` and `/sign-in/finish`;
  - `profile` is NAV-04;
  - `subscribed` is NAV-05, for `/subscribed?chapter=`;
  - `subscribed-recovery` is NAV-06, for the expired and resent states;
  - `start` is NAV-07, for `/start`;
  - `leader` is the NAV-02 link set with "Leader dashboard" marked current, for `/leader`, `/leader/...`, `/meetups/{id}/edit` and `/meetups/{id}/manage` (LEAD-01, LHIST-01, EDIT-01, MANAGE-01).
- Rate limits in tests: outside production, the limiter keys on the `x-test-client-ip` request header when it is present, so parallel specs each use their own address. Production ignores the header. The `/__test/rate-limits/reset` route remains.
- Sign-in intent before redemption: LD-15 exports `peekSignInIntent(token)`. It returns the stored intent and label without consuming the token, so the finish page's GET can render the subscribe variant (SIGN-08).
- Approval links:
  - The sign-in label on an approval email is valid until the chapter-setup label expires, 30 days after `reviewed_at`, not 7 days.
  - LD-6 alone mints both labels in the consumer. LD-7 does not edit the consumer.
  - On `/setup/{chapterId}`, a signed-in person who doesn't lead that chapter sees LAND-07 without an email or place, exactly as a visitor without a label does.
- Permissions: a fourth requirement kind, `{ kind: "self", personId }`, is satisfied by that person or a verified administrator. Signed-out requests to the member and leader routes listed above are redirected to sign-in for every method, including requests about draft meetups, before any visibility check.
- Administrator passkeys: a successful enrollment also starts a verification, so PASS-13's "Continue" opens the page with no second ceremony.
  - Outside production, `POST /__test/administrator-verification` creates a synthetic test passkey row when the person has none, then records the verification.
  - The `/admin` return-path check first resolves dot segments and percent-decoding, and refuses any path containing a `..` segment.
- Email provider (LD-4): `findProviderMessage(environment, providerMessageId)` returns `{ id, status, to }`, where `status` is `accepted`, `delivered`, `bounced`, `failed` or `unknown`.
  - The provider key comes from `environment` in the Worker and from the process environment in Node.
  - The spike records the lookup endpoint and how send-time IDs map to lookup IDs.
  - The spike ends its idempotency section with the line `Idempotency key honored ({provider}): yes` or `no`, which LD-6 parses.
  - An in-request authentication email uses a fresh UUID as its `deliveryId`.
  - LD-4 configures only the preview environment; LD-13 adds production.
- Outbox: the preview queue is `lincoln-dads-preview-email`, created and read back by LD-6. Invitation recipients for update and cancellation notices are people with an invitation delivery row whose status is `sent` or `unknown`.
- Distance uses an Earth radius of 3958.8 miles.
- The reserved no-match search location is "Bismarck, ND". No fixture, seed or test may create a published chapter within 50 miles of it. Launch tests archive the chapters they create.
- Preview checks that rely on seeded meetups name, as their trigger, the coordinator re-running `npm run db:seed` on the preview first. Checks that can create their own fixtures do so instead.
- Test fixtures on the preview: `POST /__test/vacant-chapter` (LD-7) creates a published chapter with no leader and returns its ID, so takeover tests never depend on the seeded vacancy.

**Readiness review round 3 decisions (2026-11-29):**
- Migration numbers: `migrations/` on main holds `0000` to `0003`. LD-14 adds `0004-launch-schema.sql` and `0005-gazetteer.sql`, and LD-15 adds `0006-sign-in-support.sql`. Any later issue adds the next number above every file on `origin/main` when its branch is cut. No merged migration is ever edited.
- Census Gazetteer:
  - Places load with `FUNCSTAT` in A, B, N or S, and F (fictitious) and I (inactive) are excluded.
  - Observed in the 2024 national Places file (SHA-256 of `2024_Gaz_place_national.zip` is `cf262fc92b2326f7a8c62a89d156a60eb17d64d6d35f7a62310c43bb08972c06`): Denver city CO is A, Washington city DC is N, and Bismarck city ND is A.
  - The file's columns are, in order, `USPS`, `GEOID`, `ANSICODE`, `NAME`, `LSAD`, `FUNCSTAT`, `ALAND`, `AWATER`, `ALAND_SQMI`, `AWATER_SQMI`, `INTPTLAT` and `INTPTLONG`. The last header name carries trailing whitespace, so loaders find columns by trimmed header name.
  - On every database, the order is migrate, then load the Gazetteer, then seed.
- Header variant mechanism:
  - Each page's `load` returns `headerVariant`, and the root layout passes `page.data.headerVariant` to `site-header.svelte`.
  - A page that returns none gets `signed-in` when a viewer is signed in and `public` otherwise.
  - `site-header.svelte`'s variant type lists all eight names from LD-17 on.
  - LD-17 adds `headerVariant` to the pages that already exist on main (`/sign-in`, `/sign-in/finish`, `/profile`, `/email-change`).
  - Administrator pages under `/admin` use the administrator shell (LD-10) instead of `site-header.svelte`.
- Sign-in functions: `src/lib/server/auth.ts` keeps LD-3's low-level functions, and LD-3's tests stay. LD-15's `sign-in.ts` exports the contract's `requestSignIn`, `createSignInLink`, `peekSignInIntent` and `registerSignInIntent`, and delegates to `auth.ts`.
- Sign-in intents run after Better Auth's redemption succeeds, never inside its transaction.
  - A handler must be idempotent.
  - If one fails, the person stays signed in, the failure is logged, and the page shows the intent's failure state (for `subscribe`, SUBS-06 with its resend button).
  - Two concurrent redemptions of one link: one succeeds and the other gets `token_expired`. An intent page that finds the intent already satisfied (an active subscription) redirects to its success page.
- The test-route header is `x-test-inbox-token`, the value of `inboxTokenHeader` in `src/lib/server/test-routes.ts`. Every criterion that sends the token names this header.
- `POST /__test/session` sets `email_verified_at` on an existing unverified person before returning the session.
- Scratch servers for states that need an empty database (an empty queue, no vacancies), from LD-14 in `tests/support/scratch-server.ts`:
  - `startScratchServer(connectionString)` starts a second `wrangler dev` on its own port, with `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` set to a `withScratchDatabase` connection string, and returns its base URL.
  - `signInAsVerifiedAdministrator(connectionString, baseUrl)` runs `admin:grant` with that `DATABASE_URL` in the child process only, then verifies through that server.
- Administrator passkeys use Better Auth's passkey endpoints under `/api/auth/passkey/`, which LD-3 allowlisted and the hook hands to Better Auth before any `/admin` gate. `/admin/passkey` has a `load` only and no form actions. An unverified administrator adding a second passkey gets LD-3's 403.
- `POST /__test/administrator-verification { email, ageSeconds }` backdates the verification on every current session of that person.
- The lint rule against `DATABASE_URL` covers `src/` (except `src/lib/server/commands/` and `migrate.ts`) and `tests/` (except `tests/node/` and `tests/support/`), where specs hand a database to owner commands.

### Account deletion

`deleteAccount(personId)` runs in one transaction and deletes:

- authentication records and outstanding sign-in links;
- subscriptions;
- RSVPs, which updates counts;
- applications;
- chapter leader rows, so a chapter left without a leader enters the vacancy flow;
- the administrator row;
- delivery rows.

It nulls `creator_person_id` and `reviewer_person_id` references, and finally deletes the person. Public chapters and meetup history remain.

## Milestones

See `docs/delivery-record.md` for the live plan and queue. The milestones are:

- Foundations and verification: owner hosting actions, scaffold and CI, authentication verification, email verification, design freeze.
- Core identity and data.
- Public discovery.
- Membership and RSVPs.
- Chapter leadership and meetups.
- Administration.
- Launch.

## Constraints

- Database credentials live only in Hyperdrive and in ignored local files: `.dev.vars` (migration runner) and `.env` (wrangler's local Hyperdrive connection string). Worker code reads the database only through the Hyperdrive binding, never `DATABASE_URL`.
- No private data in public HTML, JSON, logs or error messages. Every private read goes through `permissions.ts`.
- Preview and local environments use isolated databases and send only to test recipients on an allowlist. No action that emails or affects real people runs in production without the owner's approval.
- CI runs database-backed tests against a PostgreSQL service container in the `unit` and `e2e` jobs, added by whichever issue first needs it (LD-3 or LD-14). Tests never reach a Neon branch from CI.
- Every bug fix gets a regression test. No skipped tests, raised timeouts or suppressed warnings.
- Kebab-case filenames, `.ts` sources, full-word names.

## Out of scope for launch

Browser location permission, social sign-in, self-serve chapter creation, multiple administrator management in the web UI, and non-US locations.

**Readiness review round 4 decisions (2026-12-14):**
- **Site header and footer placement (LD-17):** the root layout renders `site-header.svelte` and the FOOT-01 footer unless the page uses the administrator shell. A page uses the shell when its `page.route.id` starts with `/admin`, or when its `load` returns `administratorShell: true`. The administrator variant of `/meetups/{id}/manage` (LD-11, MANAGE-23) returns `administratorShell: true`. Error pages (`+error.svelte`) always render the site header and footer. The gate's 404 under `/admin` is therefore the public LAND-08 page with the site header and footer, never the shell.
- **Tests use real data, not stubs:** no test replaces `getViewer`, `requireRole` or any other export of `src/lib/server/permissions.ts`. A verified administrator comes from LD-14's `signInAsVerifiedAdministrator(connectionString, baseUrl)`, against any database, including the local test database and the main test server. An unverified administrator comes from `npm run admin:grant` plus `POST /__test/session`, with no passkey.
- **Copy that replaces LD-3's strings (LD-15):** LD-15 changes the magic-link subject and text in `src/lib/server/auth.ts` to MAIL-01, and updates the string literals in `tests/authentication.test.ts` that the frozen copy replaces. No assertion in those tests changes behavior. LD-10 likewise updates that file's window constants and the cases that assume 30 minutes or 8 hours.
- **Frozen captures that predate the owner review:** every page capture predates FOOT-01, the meetup captures predate MEET-05's "Add to Google Calendar", and PASS-05, PASS-06 and PASS-07 carry the old window sentence. A walkthrough that compares with those captures names these as its only permitted differences, and the rows govern.
