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
- Administrator passkey verification lasts 30 minutes from the last administrator request and at most 8 hours, after which administrator pages ask for the passkey again (planner decision).
- An administrator cannot approve or decline their own application (planner decision).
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

### Selection gates still open

- Authentication: Better Auth is the candidate. It is selected only after the authentication verification issue passes on a deployed Worker backed by Neon. Until then, no issue may depend on a Better Auth–specific schema.
- Email delivery: Cloudflare Email Sending, the first candidate, fails the policy check: its FAQ answers "No. Email Service supports transactional email only." to whether it can carry marketing email. The owner chose to evaluate Resend and SendGrid (2026-11-29). One of them is selected only after the email evaluation issue confirms its policy allows opt-in chapter invitations, its daily limit covers at least 300 sends (3 mailings × fewer than 100 launch subscribers), and its duplicate-safety mechanism is observed. One provider carries all mail.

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
  - Errors: `token_expired` and `token_used` both render the "link expired" state.
- **Email change**: `requestEmailChange(personId, newEmail)` sends a verification to the new address. The old address keeps receiving email until `confirmEmailChange(token)` (POST) succeeds.
  - Success updates `people.email` and keeps the person ID, subscriptions, RSVPs, applications and roles.
  - Errors: `email_in_use`, `token_expired`, `token_used`.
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

Public: `/meetups/{meetupId}/calendar.ics`, `/account-deleted`, `/`, `/chapters`, `/chapters/{slug}`, `/chapters/{slug}/meetups`, `/meetups/{meetupId}`, `/start`, `/sign-in`, `/sign-in/finish`, `/subscribed`, `/unsubscribe`, `/email-change`, `/setup/{chapterId}`.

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
- **Recipient rules for update and cancellation**: everyone who RSVPed (either response, subscribed or not), plus initial invitation recipients whose subscription is still active, deduplicated by person.
  - Unsubscribing removes only the invitation-based eligibility.
- **Account deletion** discards pending and sending deliveries for the person and deletes their recipient-level delivery rows. Mailing rows keep only aggregate content.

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
