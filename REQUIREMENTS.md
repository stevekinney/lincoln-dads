# Lincoln Dads launch requirements

Lincoln Dads helps dads find a local chapter and get together for recurring meetups. The site will launch at `lincolndads.com` with one chapter and support chapters nationwide. Monthly is the expected rhythm. Chapters can hold multiple meetups in a month or skip a month.

## Chapter discovery and public pages

- The home page leads with location search and includes short prose explaining what Lincoln Dads is and how chapters work.
- Anyone can browse published chapters or search by US ZIP code or city and state. Search is the primary path; browsing is a secondary link to a list of published chapters grouped by state. Ambiguous city names prompt for clarification.
- Search ranks published chapters by approximate straight-line distance from the search location. The initial radius is 50 miles. Visitors can see the closest chapters beyond that radius and use the “Start a chapter” form if no chapter is nearby.
- Search uses representative coordinates for each chapter's city and state. Resolve coordinates on publication and when an administrator changes the location. Use the visitor's search location for the request without saving it to their profile. Browser location permission is a possible later enhancement.
- Multiple chapters can share a city. Each chapter has its own name and stable public URL. Show all matching chapters.
- Public chapter pages show the chapter description when provided, signup, upcoming meetups in chronological order, and a link to the chapter's meetup history.
- Each chapter has a meetup history page under its URL that lists past and canceled meetups separately, newest first, paginated. Archived chapters keep this page.
- Public meetup pages lead with the organizer's notes when provided, then show the title or venue name, venue, address, date, local time, the hosting leader's display name, and the total number of “Going” responses. Drafts, attendee names, “Can’t go” responses, and invitation counts are private.
- Canceled meetups are excluded from upcoming lists. Their direct URLs show the cancellation and any public reason.

## Accounts, subscriptions, and RSVPs

- Anyone can subscribe to a chapter. A subscription activates after the person verifies control of their email address. One person can subscribe to multiple chapters and unsubscribe from each independently.
- Signup confirmation links to upcoming meetups. New subscribers receive future invitations when a chapter sends them. New subscribers can RSVP to previously announced meetups from the public listing without receiving a copy of the earlier invitation.
- Members use email links to sign in, edit their display name, change their email, and manage subscriptions. A new email takes effect after verification. The person keeps their subscriptions, RSVPs, and roles. Social sign-in can be added later and linked to the same person.
- RSVPs require a signed-in, verified person. A signed-out visitor on a public meetup page is prompted to sign in with the standard email-link flow and returns to the same meetup afterward; there is no separate per-RSVP verification link. An invitation links directly to the meetup page. Subscribing to future invitations is a separate opt-in offered after responding.
- A person has one RSVP per meetup and can choose “Going” or “Can’t go.” Each “Going” response counts as one person. Responses can change until the scheduled start time and close immediately on cancellation. Choosing “Going” or “Can’t go” is the explicit submission that records the response; nothing is recorded from merely opening a link.
- Members can delete their accounts from their profile after confirming. Delete their identity, sessions, outstanding sign-in links, subscriptions, RSVPs, applications, and recipient-level email history from the application. Discard pending deliveries, update counts, and remove references to the deleted person from retained chapters and meetups. Deleting the last leader triggers the vacancy flow.

## Chapter leadership and administration

### Starting a chapter

- A verified applicant can request a new chapter and apply to lead it in one submission. Collect their name, proposed city and state, and a short note about the community. Link to the form from the directory and its no-results state.
- Administrators review requests in a queue with the application details and nearby chapters. Approval creates a private draft chapter and assigns the applicant as its first leader. Declining creates neither. Email the applicant the decision and include a setup link on approval.
- A leader can save an incomplete draft. Publishing requires a chapter name, city, state, and time zone. The description and first meetup are optional. An approved leader can publish without another review. Publication lists the chapter in the directory and opens signup.
- After publication, leaders can edit the description. Administrators manage changes to the chapter name, city, state, and time zone. Keep approval separate from draft creation and leader assignment so a later self-serve flow can reuse those operations.

### Permissions and vacancies

- Chapter leaders can manage meetups in the chapters they lead. They see names and RSVP responses for those meetups, plus each chapter's active subscriber count. Full rosters and email addresses are reserved for administrators.
- Administrators can see chapters, leaders, members, and member email addresses across all chapters. They can manage chapters and add or remove chapter leaders. A chapter can have multiple leaders, and a person can lead multiple chapters.
- Members and leaders use email-link sign-in. Administrators also verify with a passkey before accessing administrator pages or actions. One enrolled passkey is sufficient. Additional passkeys are optional. Define first-administrator enrollment and manual recovery before launch.
- A published chapter without a leader remains in the directory. Signup and RSVPs stay open. Administrators can update or cancel upcoming meetups under the usual notification rules.
- The administrator dashboard lists chapters without a leader. The public page for a vacant chapter offers “Apply to lead this chapter.” A verified applicant applies for the existing chapter. Administrator approval assigns a replacement and preserves the chapter URL, subscriptions, and history. Close the form when the vacancy is filled and check that the vacancy still exists when approving.
- An administrator must cancel every upcoming published meetup before archiving a chapter. If any remain, show which ones need cancellation. Archiving removes the chapter from directory results and closes signup. The public page stays at the same URL, shows its archived status, and retains meetup history.

## Meetups and email

- Leaders can draft a meetup with an optional title, a venue name and address, date, local time, and optional notes. When the title is blank, the venue name labels the meetup in lists, pages, and emails. Saving a draft sends no email. A published meetup becomes public and opens RSVPs if its start time is in the future.
- Invitation sending is on by default when publishing. Show an email preview and active subscriber count. The leader can turn sending off and publish the meetup by itself.
- An upcoming meetup published without email can send its initial invitation later. Show the same preview and subscriber count. For either send path, select active subscribers at confirmation and queue one invitation per person. Repeated confirmations cannot create a second initial mailing.
- Changes to a published meetup's date, time, or venue preserve RSVPs. The update email explains what changed and links to the current event and RSVP page.
- Cancellation is final and closes RSVPs. The leader or administrator can add an optional reason that appears publicly and in the cancellation email. If plans come together again, create a new meetup with its own URL and fresh RSVPs.
- Updates and cancellations notify everyone who RSVPed, including “Can’t go” responses and people who never subscribed. If an invitation went out, also notify original invitation recipients who remain subscribed. A person in both groups receives one email per notice.
- Unsubscribing takes effect immediately for future invitations and for notices based solely on having received an invitation. It preserves notices for meetups the person RSVPed to.

## Views

| Audience | Views and workflows |
| --- | --- |
| Public | Home with about prose, location search, and no-results state. Browse-all chapter list grouped by state. Chapter detail with signup and upcoming meetups. Chapter meetup history with past and canceled meetups, paginated. Public meetup detail. Start-a-chapter and takeover applications with confirmation. |
| Member | Email-link sign-in that returns to the originating page, subscription confirmation with upcoming meetups, profile and subscription management, account deletion confirmation, and meetup RSVP and response changes. |
| Chapter leader | Chapter dashboard and chapter selection, private chapter setup and publication, description editing, meetup history, meetup editor, invitation preview and send, cancellation, and event RSVP list and headcount. |
| Administrator | Passkey enrollment and verification, chapter directory and chapter detail, chapter and leader management, application queue and review, chapters without a leader, meetup updates and cancellations, and cross-chapter people and roster views. |

## Logical data model

| Record | Fields and constraints |
| --- | --- |
| `people` | Stable person ID, unique normalized email, verification status, and display name. Application relationships follow the person ID through verified email changes. |
| `chapters` | Stable unique slug, name, city, state, representative coordinates, IANA time zone, description, and draft, published, or archived status with lifecycle timestamps. |
| `chapter_subscriptions` | Unique person and chapter pair with subscription and unsubscribe state and timestamps. An active subscription belongs to a verified person. |
| `chapter_leaders` | Unique person and chapter pair with assignment timestamp. |
| `administrators` | One role record per administrator with assignment timestamp. |
| `chapter_applications` | Applicant, application type, proposed community or target chapter, community note, status, reviewer and review timestamp, and resulting chapter on approval. |
| `meetups` | Chapter, optional creator reference, optional title, venue and address, start instant, display time zone, notes, draft, published, or canceled status, publication and cancellation timestamps, and optional cancellation reason. The chapter time zone defaults new meetups. Existing meetups retain their own time zone after chapter edits. |
| `meetup_rsvps` | Unique meetup and person pair, response, and response timestamps. |
| `meetup_mailings` | Meetup, invitation, update, or cancellation type, requester, queue timestamp, and message content or event details. At most one initial invitation per meetup. |
| `meetup_email_deliveries` | Unique mailing and person pair, delivery address, delivery status and timestamps, and provider message identifier when available. Use a stable delivery ID when retrying. |

Commit chapter approval, draft creation, and initial leader assignment together. Commit meetup publication or changes and their pending deliveries together when email is owed. Serialize chapter archival against operations that could create an upcoming published meetup. Recheck vacancy when approving a takeover. Keep authentication records linked to a stable person identity and finalize their schema once the authentication implementation is selected.

## Technology decisions and launch checks

- Use SvelteKit and TypeScript on Cloudflare Workers, with Neon PostgreSQL accessed via Hyperdrive. Use Cloudflare Queues for background email processing. PostgreSQL holds pending deliveries, and a scheduled recovery pass finds deliveries left pending if the app commits before it can enqueue work.
- Better Auth is the first authentication candidate. Verify email-link redemption, session cookies, email changes, and administrator passkey enrollment and verification in a deployed Worker backed by Neon. Exercise expired and reused links and mail scanners opening links before the recipient. Verify the first-administrator enrollment and recovery process.
- Cloudflare Email Sending is the first delivery candidate. Verify that its policy permits opt-in chapter invitations, that daily limits cover the expected launch send, that we can retry a send with an ambiguous result without emailing the same recipient twice, and that it sends signed webhooks for hard bounces and spam complaints. Keep provider selection open until these checks pass.

## Launch acceptance criteria

- Two published chapters in the same city appear in location search. A search with no matches within 50 miles offers farther results and chapter application. Draft and archived chapters are excluded from directory results.
- A verified person can subscribe to two chapters, unsubscribe from one, and RSVP to a meetup in a chapter they never joined. A verified email change preserves those relationships.
- An approved new chapter application creates a private draft with the applicant assigned as leader. Publishing fails when required fields are missing and succeeds with all required fields even when the description and first meetup are empty.
- A chapter leader can see names and responses for their chapter's meetups and the active subscriber count. They cannot access another chapter's private data or a full member roster. Administrator roster access requires passkey verification.
- A leader can publish two meetups in the same month. A meetup published without email is visible and accepts RSVPs. Concurrent requests to send its initial invitation later create one mailing to then-active subscribers.
- A new subscriber can RSVP to a previously announced meetup from the confirmation flow without receiving a copy of the earlier invitation.
- A material meetup update preserves responses and sends one notice to each eligible recipient. An unsubscribed invitation-only recipient receives no notice. An unsubscribed RSVP respondent receives one.
- A signed-out visitor who chooses to RSVP signs in through the standard email link and lands back on the same meetup. A public meetup page shows the “Going” total and the host's display name, and never shows attendee names or “Can’t go” responses.
- A chapter's meetup history page paginates past and canceled meetups and stays available at the same chapter URL after archival.
- An RSVP can change before the meetup starts. An RSVP submission after the start or after cancellation is rejected. Canceling preserves the public link, displays any supplied reason, and sends the required notices. A replacement meetup starts with zero RSVPs.
- Removing the last leader puts a published chapter in the vacancy view and opens applications while signup and RSVPs remain available. An administrator can update or cancel its meetups and approve one replacement for the vacancy.
- Archival is rejected while an upcoming published meetup remains. After cancellation, archival closes signup and preserves the public chapter URL and meetup history.
- Account deletion removes the person's application records and access, discards unsent deliveries, updates counts, and leaves public chapters and meetup history accessible.
