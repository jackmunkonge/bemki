# Bemki — Plan

**What it is:** A private, mobile-friendly web app that gathers lesson content from my language classes, turns it into flashcards I approve, exports them to Anki, and tracks homework and class times.

- **Portuguese (PT-BR):** the teacher enters lesson content straight into Bemki. Everything is organised by lesson date. No Miro.
- **Bemba:** lessons stay on Preply. Preply slides can't be exported, so I take screenshots, and I run them through Claude in batches, using my Claude.ai subscription, to get suggested cards back into Bemki.
- **Anki** stays the review tool. Bemki doesn't do spaced repetition.

---

## Branding

- **Logo:** [assets/logo.svg](assets/logo.svg), an orange speech bubble shaped like a mushroom (`#EE9475`), on a transparent background. It's used in the app header, the login and onboarding screens, the PWA icons and the favicon.
- **Icons:** the SVG is the favicon. The PWA icons (192 px, 512 px, a maskable version with padding, and the Apple touch icon) are PNGs generated from the SVG by a script, so there's only one source file.

---

## Design

The full design system (tokens, Mantine patterns, layouts and the Figma reference) is in [_shared/design.md](_shared/design.md). Read it before any UI work.

**The feel:** clean, organised and comforting. Opening Bemki after class should feel calm, like a tidy desk. Generous negative space does most of the work. Each screen shows less, and shows it clearly.

**Colour.** The logo's orange is the app's accent. It appears only where it means something, so it never decorates.

| Token | Value | Use |
|---|---|---|
| `accent` | `#EE9475` | The logo colour. Primary buttons, the active tab, focus rings, selected items, counts that need attention (cards to approve, homework due). |
| `accent-strong` | `#A9583B` | The same hue, darker, for accent-coloured text and links on light backgrounds (4.7:1 on `paper`). |
| `ink` | `#2B2622` | Body text and icons. A warm near-black, never pure black. Also the text on `accent` buttons (6.5:1). |
| `paper` | `#FAF7F2` | Page background. A warm off-white, never pure white. |

- `#EE9475` is too light for text on light backgrounds (2.2:1), and white text on it fails too. Accent text uses `accent-strong`, and accent buttons use `ink` text.
- Everything else is warm greys between `ink` and `paper`. No second bright colour. Status colours (error, success) stay muted and only show up when needed.
- No dark mode. Bemki has one light theme, built on `paper`.

**Space and layout.**
- An 8 px spacing scale. Prefer more space between groups to lines or boxes around them.
- One main action per screen. Secondary actions are quieter (text buttons, menus).
- A single column on phones. On laptops, content stays in a readable column (about 680 px for text, wider for the card inbox) rather than stretching edge to edge.
- Lists are grouped and labelled the way the plan organises things: lessons by date, cards by status, homework by due date.

**Type and detail.**
- One typeface, a friendly humanist sans, in a few sizes and two weights. Hierarchy comes from size, weight and space, not colour.
- Soft corners that echo the logo's curves. Flat surfaces, with at most a faint shadow for things that float (menus, sheets).
- Motion is short and gentle (about 150–200 ms), used only to show where something went, such as an approved card leaving the inbox.
- Empty states are calm and helpful: one line of text and the action to take, with no illustrations shouting for attention.

---

## Screens

Every screen is designed in Figma at 375, 834 and 1440: file `r6Nk7uvYCYXdjOH7PqTnps` ("Bemki - V1 UI"), page "🔎 Under Review". Before building a screen, pull its section with the Figma tools (the `figma-design-to-code` skill, then `get_design_context` with the node ID below). Teacher screens use the Teacher accent (see [_shared/design.md](_shared/design.md)).

**Student screens** (plus admin and shared)

| Screen | Node | Build notes |
|---|---|---|
| Dashboard | `8:979` | The reference design. The reading queue reads "9 screenshots waiting". Homework statuses are status badges. |
| Lessons | `13:247` | Unreviewed / Reviewed badge on every row, phone included |
| Capture | `16:776` | Download batch sits to the left of Import results. Copy says "Run it with your AI tool" and never names a model. |
| Import results | `17:1023` | |
| Card inbox | `18:1312` | |
| Export | `19:1510` | |
| Homework | `19:2009` | |
| Homework detail | `19:2377` | Meta line split into Due (calendar icon) and Set by (user icon) |
| New homework | `42:4139` | Modal over Homework, with a course picker |
| Calendar | `36:3140` | No "Change time" for the student; a moved class says who moved it ("moved by Camila") |
| Send feedback | `36:3666` | Modal, opened from the navbar footer |
| Feedback inbox | `34:2855` | Admin only. The report opens as its own page on phone (`34:3548`) and tablet (`41:4391`). A note under Status says the sender gets a notification each time it changes. |
| Notifications | `20:1755` | Shared |
| Settings | `20:2341` | Shared; some parts admin only. "Courses and invites" has one row per course: a course with a teacher shows Remove, a course without one shows its open invite link with Copy. |
| Sign in / First-run setup / Reset password | `21:2059` / `21:2152` / `21:2275` | Shared. No language switch. |

**Teacher screens**

| Screen | Node | Build notes |
|---|---|---|
| Dashboard | `25:2175` | Same lesson status badges as the student |
| Lessons | `40:3443` | PT-BR only, so no course column. Filter: All / Unreviewed / Reviewed. |
| Lesson studio | `14:330` | |
| Bulk paste | `15:537` | Modal over the lesson studio |
| Homework | `33:3231` | PT-BR only. Shows set dates and a "Done recently" group. |
| Homework detail | `41:3510` | A handed-in piece: read-only status timeline, the student's work, Edit and Delete. Meta adds Handed in (check icon). |
| New homework | `42:3644` | Modal. No course field; the due date defaults to the next class. |
| Calendar | `25:3203` | |
| Change class time | `35:3008` | Modal with a month picker, start and end time, and "Which classes" |
| Send feedback | `25:4231` | Modal |
| Onboarding | `21:2395` | From an invite. Step 2 previews the picked language instantly; step 3 asks for the full name. |

**Navigation.** Desktop has a 260 px navbar; tablet and phone use a Burger in the header.
- Student: Dashboard, Lessons, Capture, Card inbox, Homework, Calendar, Export. Footer: Feedback, Settings. For an admin, Feedback opens the feedback inbox and shows a count badge.
- Teacher: Dashboard, Lessons, Homework, Calendar. Footer: Feedback, Settings.
- Icons (Lucide): house, book, images, inbox, clipboard/homework, calendar, download; footer message-square, settings.

---

## Seed data

The dev database is seeded with the same data the mockups use, so the built screens can be checked against Figma. The calendar is **2025**, and "today" is **Tue 23 Dec**.

- **People:** Theo Banda, student and admin. Camila Rocha, PT-BR teacher, joined Tue 2 Sep. Bemba has no teacher; its lessons come from Preply screenshots.
- **PT-BR classes:** Tue and Thu, 15:00–16:00. The next class is Tue 30 Dec, moved from Thu 25 Dec by Camila on Mon 22 Dec.

| PT-BR lesson | Items | Status |
|---|---|---|
| Tue 23 Dec | 14 (8 vocab, 4 corrections, 2 idioms) | 3 drafts; Unreviewed |
| Thu 18 Dec | 11 (6 vocab, 3 corrections, 2 grammar) | Ready; Reviewed |
| Thu 11 Dec | 9 (5 vocab, 2 phrases, 2 cloze) | Ready; Reviewed |
| Thu 27 Nov | 12 (7 vocab, 3 corrections, 2 idioms) | Ready; Reviewed |

- The 3 drafts on Tue 23 Dec: a geladeira (fridge), o guarda-chuva (umbrella), and the correction "Eu tenho 30 anos de idade" → "Eu tenho 30 anos".
- December PT-BR items: 34 in all. 20 approved cards, 11 waiting in the inbox, 3 drafts.

| Bemba lesson | Screenshots | Status |
|---|---|---|
| Mon 22 Dec | 6 | Waiting to be read; Unreviewed |
| Mon 15 Dec | 9 (13 cards) | Read; Unreviewed |
| Mon 8 Dec | 7 (10 cards) | Read; Reviewed |
| Mon 24 Nov | 8 (11 cards) | Read; Reviewed |

| Homework | Course | Due | Status |
|---|---|---|---|
| Write six sentences using the pretérito imperfeito | PT-BR | Fri 26 Dec | Not started |
| Record the greetings dialogue from lesson 7 | Bemba | Mon 29 Dec | In progress |
| Read the short text about Carnaval and answer the questions | PT-BR | Fri 9 Jan | Not started |
| Learn the numbers 1 to 20 | Bemba | Mon 12 Jan | Not started |

- Calendar feed URL: `bemki.vercel.app/cal/c4Rk9tLm2v.ics`
- Invites: PT-BR's link is closed (Camila joined). Bemba's link `bemki.vercel.app/invite/r3Vb8nQe` is open.
- Badge counts in the mockups: 3 unread notifications, 9 screenshots waiting, 34 cards.

---

## Onboarding

**First run.** When the app has no users, it shows a one-time setup screen that registers the student-admin (me). The screen asks for a setup token, set as an environment variable, so a stranger who reaches a fresh deploy first can't claim it. Once that account exists, the setup screen is gone for good.

Everyone else arrives through an invite link (see Auth & invites), then goes through three steps:

1. **Account:** sign up with an email and password. There's no email verification: the single-use invite link I sent is what proves who the person is. Google sign-in comes later (see Later).
2. **Language:** pick the app's language, English or Portuguese. Until this step the app follows the browser: Portuguese if the browser is set to Portuguese, English otherwise. Picking an option switches the screen straight away as a preview, and the choice is saved to the account, so it overrides the browser from then on. After onboarding it can only be changed in settings. The sign-in, setup and reset-password screens have no language switch.
3. **Profile:** enter a full name.

**Forgotten passwords.** Bemki sends no email, so there's no "forgot password" email. An admin creates a single-use reset link for that person in the app and sends it to them by hand, the same way as an invite.

---

## How it works

**Portuguese**
1. I copy an invite link and send it to the teacher. It takes them straight to sign-up.
2. The teacher creates a lesson for a class date.
3. They add vocab, idioms, corrections (wrong → right + why), grammar and example sentences, using forms or a bulk paste.
4. Items land in my inbox as suggested cards. I edit and approve them, then export to Anki.
5. Either of us sets the next class date and time in Bemki. Each of us subscribes to Bemki's calendar feed once, so the class shows in our own calendar apps.

**Bemba**
1. After class I upload screenshots of the Preply slides.
2. When a few are waiting, I download a batch from Bemki: the screenshots, a prompt and the format the answer must follow.
3. I run the batch with Claude (in Claude.ai, or Claude Code on my machine), using my subscription. Claude returns one JSON file with the slide text and suggested cards (Bemba, English, notes).
4. I import that file into Bemki. The cards land in my inbox as suggested cards. I edit and approve them, then export to Anki. Homework goes in the Homework Hub.

---

## Features

| Feature | What it does |
|---|---|
| **Auth & invites** | Sign-up works only through an invite link, so a stranger who finds the site can't create an account. I copy a link for a course, and the teacher who opens it goes straight into sign-up. Each course has one teacher invite link. It closes when a teacher joins, and opens again if an admin removes that teacher. Two courses: Bemba and PT-BR. Roles: **student** (me, and the default) and **teacher** (only the courses they're invited to). **Admin** is a flag added on top of either role. The first-run account gets it automatically. Any later change is made directly in the database, not in the app. |
| **Teacher Studio** (PT-BR) | Lessons are listed and grouped by date. Forms and bulk paste for vocab, phrases, idioms, corrections, grammar and cloze. Each item is marked draft or ready. Lesson lists (mine and the teacher's) show one status per lesson: **unreviewed** while it still has cards I haven't approved or screenshots waiting to be read, and **reviewed** once it has none. The first bulk-paste format is a simple best guess. It changes when the teacher sends a feature request, so the paste parser sits in one place and is easy to swap. |
| **Capture** (Bemba) | Upload Preply screenshots. They wait in a **reading queue** until I process them. **Download batch** builds a zip in the browser with up to 20 waiting screenshots (each named by its ID), a `PROMPT.md` and a JSON schema. **Import results** takes the JSON file the AI tool returned (uploaded or pasted), checks it against the schema, and creates suggested cards linked to their screenshots. Importing the same file twice changes nothing, and a screenshot missing from the results stays in the queue. Bemki itself never calls an AI service, and its screens never name a particular model or tool. Both the text and the original image are kept, so a card can always be checked against its source. |
| **Card inbox** | One inbox for both courses. Edit, approve in bulk, merge, remove duplicates, search and filter. A card is suggested, then approved, then exported. Each card has a **note type**, chosen in the app: Basic, Basic (and reversed), Basic (type in the answer) or Cloze. Content types get a sensible default (vocab → Basic (and reversed), cloze → Cloze, correction → Basic), and it can be changed per card or in bulk. |
| **Anki export** | CSV first, then `.apkg`, then optional AnkiConnect. The CSV uses Anki's file headers (`#separator`, `#html`, `#guid column`, `#notetype column`, `#deck column`, `#tags column`), so one file can hold mixed note types and decks. Each card's stable ID is its Anki GUID, so re-imports update the existing note instead of making a duplicate (requires Anki 2.1.55 or later). Deck mapping, e.g. `PT-BR::Idioms`. |
| **Calendar** | Optional, set per course. PT-BR: on. Bemba: off by default, because Preply already does this. Either of us sets or changes the next class in Bemki. Each user gets a private calendar feed (an `.ics` URL with a secret token, which can be revoked) to subscribe to once in Google Calendar, Apple Calendar or anything else. Each class keeps one stable event ID, so a change moves the event instead of adding a new one. Subscribed feeds can take hours to refresh in Google Calendar, so each class also has an "Add to calendar" button that downloads it as a file straight away. |
| **Homework Hub** | Title, instructions, due date, attachments and status (not started, in progress, done). Handing homework in marks it done. Works on phone and laptop. |
| **Feedback** | Any user can send a bug report or a feature request. **Bug report:** what they did, what they expected, what happened instead, plus an uploaded file, a screenshot taken in the app and/or a screen recording. **Feature request:** a description and an importance rating from 5 (essential) down to 1 (might be nice one day). Admins see every report in a feedback inbox, where they can filter by type, rating and status (new, planned, done, won't do). The person who sent a report gets a notification each time its status changes. |
| **Notifications** | An in-app inbox (a bell in the header), since Bemki sends no email. It covers homework due soon, new lesson content from the teacher, cards imported from a batch, class time changes, status changes on feedback you sent, and new feedback (admins only). Items are marked read or unread. |
| **Dashboard** | The home screen after login. Homework due, cards waiting for approval, screenshots waiting in the reading queue, recent lessons, export backlog. Next class is added once Calendar ships. |

---

## Data model

`User` (name, `is_admin` flag, `locale`, `onboarding_completed`, calendar feed token), Better Auth's own tables (sessions, accounts), `Course`, `CourseMembership`, `Invite`, `PasswordResetLink`, `Lesson` (keyed by date), `ClassSession` (date, time, stable event UID), `ContentEntry`, `SourceArtifact` (Bemba screenshots, plus the extracted text and reading status: waiting, in batch, read), `ReadingBatch` (which screenshots, when downloaded, when imported), `Card` (stable GUID, note type, fields, deck, status, source), `DeckMapping`, `Notification`, `Homework`, `Submission`, `ExportJob`, `Tag`, `Feedback` (type, fields, rating, status), `FeedbackAttachment`

---

## Stack

One TypeScript app, with no separate backend.

- **App:** Next.js PWA on Vercel. Server logic lives in route handlers and server actions.
- **UI:** Mantine, themed with the Bemki tokens (see [_shared/design.md](_shared/design.md)).
- **Database:** Neon Postgres, through Drizzle ORM and Neon's serverless driver. Drizzle also runs the migrations.
- **Auth:** Better Auth, running inside Next.js, with its tables in Neon.
- **Hosting:** Vercel's free Hobby plan, at `bemki.vercel.app`, or `bemki-two.vercel.app` if that's taken. There's no custom domain for now.
- **File storage:** Neon Object Storage, which is S3-compatible (path-style addressing, SigV4) and branches along with the database. The bucket stays private. The server checks the session, then hands out a short-lived presigned URL for that one file. Storage credentials never reach the browser.
- **Uploads and downloads skip the server.** Vercel functions can't send or receive more than 4.5 MB per request. So files go straight between the browser and storage through presigned URLs, and the screenshot batch zip is built in the browser.
- **Calendar:** an `.ics` feed generated by Bemki, with no Google API.
- **No email, no background jobs, no AI calls, no scheduled jobs.** Notifications are in-app and worked out when a page loads. Screenshot reading happens outside Bemki, in batches (see Capture). `.apkg` decks are small enough to build in a normal request.
- **No integration with:** Miro, or Preply (it has no export or public API)

---

## Environments

There are two environments, dev and prod, and no preview deployments.

| | Dev | Prod |
|---|---|---|
| **Runs on** | My machine (`next dev`) | Vercel, production deployments from `main` only |
| **Database** | Neon branch `dev`, made from `main` | Neon branch `main` |
| **Files** | The `dev` branch's buckets (copy-on-write from prod) | The `main` branch's buckets |
| **Secrets** | `.env.local` (git-ignored) | Vercel's Production environment variables |

- **No previews.** `vercel.json`'s `ignoreCommand` skips any build not on `main` (`[ "$VERCEL_GIT_COMMIT_REF" != "main" ]`, which exits 0 and so skips the build). Pushing a non-`main` branch therefore deploys nothing.
- **Migrations** run straight on `dev` (reset it from `main` if one goes wrong), then on `main` as part of the release: Vercel builds, then migrates. CI replays every migration on seeded data before merge, and a guard refuses SQL that deletes data unless it's marked. This is the "Database migration" workflow below.
- **Tests.** Pull requests run the fast checks. Merges to `main` also run the Playwright e2e suite against a seeded Postgres in CI (`npm run e2e` locally).
- **Refreshing dev.** Reset `dev` from its parent when it drifts. This also resets its files. Dev holds real lesson data, so it stays private like prod.

---

## Working on Bemki (ICM)

Once Bemki is built, the repo gets an ICM layer ([Interpretable Context Methodology](https://arxiv.org/abs/2603.16021)) so that I and coding agents can change it safely. Users never see it. It doesn't change the app's code layout, which Next.js decides. Live data (cards, homework, feedback) stays in Neon. The ICM layer tracks only development work.

```
AGENTS.md        short routing file: where things live, where to go for each task
CLAUDE.md        one line pointing to AGENTS.md
_shared/         rules every task reads (see below), stack, branding
map/
  objects/       one note per data type: card.md, lesson.md, invite.md, class-session.md …
  processes/     one note per flow: approve-card.md, export-anki.md, reading-batch.md,
                 redeem-invite.md, calendar-feed.md, onboarding.md …
  impact.md      built by a script: "change X → check Y"
workflows/       numbered steps for repeated work, each ending at a check
decisions/       why things are built the way they are
incidents/       what went wrong and what changed because of it
_templates/      copied to start any new note
_tools/          link check, impact.md rebuild, locale key check
```

**The map.** Each note lists the files that make it up, what uses it, and the rules it must keep. For example, `card.md` lists the inbox filters, dedupe, CSV columns and headers, the `.apkg` builder, deck mapping and AnkiConnect, plus the rule that a card's stable ID never changes. An agent reads the note before changing a card, so it finds every export path first. The map also records the boundaries most likely to break: Better Auth's tables, and the batch format that Claude's results must follow.

**Rules every task reads** (`_shared/rules.md`):
- Anki does the reviewing. Never add spaced repetition.
- Every card suggested from a screenshot needs my approval before export.
- Bemki never calls an AI service. Screenshot reading goes through the batch download and import.
- The batch result format is versioned. The importer rejects a version it doesn't know, and a change to the format updates `PROMPT.md`, the schema and the importer together.
- A class keeps its event UID forever, so a change moves the event instead of creating a new one.
- Every user-facing string exists in both English and Portuguese.
- A card's stable ID never changes, so re-exports don't create duplicates.
- Colours come from the design tokens (see Design). The logo orange `#EE9475` is the only accent. Accent text uses `accent-strong`.

**Workflows.** Repeated work runs as numbered steps. Each step leaves a file I can open, and nothing moves on until that file passes its check.

| Work | Steps | Check |
|---|---|---|
| Feedback item → fix | triage → spec → build → verify | I approve the spec; tests pass |
| Changing the Anki export | change → regenerate a known-good sample deck → compare | script compares old and new exports; no stable ID changed |
| Database migration | write → apply to dev → ship | CI replays it on seeded data with no rows lost; no unmarked destructive SQL |
| New UI text | add → translate | script checks that EN and PT have the same keys |
| Changing the batch format | change prompt, schema and importer → run a saved sample batch → compare | the sample's results still import, and its cards are unchanged |

I add other workflows only after the same work has come up a few times. Feedback stays in the admin inbox. An item gets a workflow folder only when it becomes real work.

**Keeping it accurate.** The link check and the `impact.md` rebuild run in CI. A stale map misleads agents, so a PR that changes a data type or flow updates its note too.

---

## Roadmap

**Phase 0 — MVP**
- ~~First-run setup of the student-admin~~
- ~~Invite-only sign-up and roles, with admin-made password reset links~~
- ~~Three-step onboarding: email and password, app language, name~~
- ~~App available in English and Portuguese~~
- ~~Logo, favicon and PWA icons~~
- ~~The two courses~~
- ~~Teacher Studio, organised by lesson date~~
- ~~Bemba screenshot upload, reading queue, batch download and results import~~
- ~~Card inbox with edit and approve, and a note type chosen per card~~
- ~~Homework CRUD~~
- ~~CSV export with Anki file headers and stable GUIDs~~
- ~~Dashboard (homework due, cards waiting, reading queue, recent lessons, export backlog)~~
- ~~In-app notifications~~
- ~~Responsive PWA~~
- ~~ICM groundwork: `AGENTS.md`, `_shared/rules.md`, decision notes for auth without email, batch screenshot reading and the single Next.js stack~~

**Phase 0 — manual steps** (the code is built; these need a person with the accounts)
- ~~**Neon project:** create a project on the Free plan. Its default branch is `main` (prod). Create a branch `dev` from `main`. Copy each branch's pooled connection string.~~
- ~~**Neon Object Storage:** turn it on for the project and create a private bucket on `main` (the `dev` branch gets a copy-on-write copy). Create an access key and note the endpoint, region and bucket name.~~
- ~~**Bucket CORS:** allow the browser to upload and download directly: `npm run storage:cors -- https://bemki.vercel.app http://localhost:3000` with the bucket's credentials in `.env.local`. If Neon's bucket API refuses it, set the same rules (GET, PUT, HEAD from those origins) in the Neon console.~~
- ~~**`.env.local` for dev:** copy `.env.example` and fill in the `dev` branch's `DATABASE_URL`, a new `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), a `SETUP_TOKEN` (`openssl rand -hex 16`) and the `NEON_STORAGE_*` values (or leave `NEON_STORAGE_*` empty to store files on local disk).~~
- ~~**Migrate dev:** `npm run db:migrate`. To check the screens against Figma, also `npm run db:seed -- --yes`. Seeding wipes the database, so only do it before real lessons go in.~~
- ~~**Vercel project:** import the GitHub repo on the Hobby plan and name it `bemki`, so it lives at `bemki.vercel.app` (`bemki-two` if that's taken). Set the production branch to `main`. `vercel.json` already skips every build not on `main` and runs migrations before each production build.~~
- ~~**Vercel environment variables (Production only):** the `main` branch's `DATABASE_URL`, a different `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` set to the real URL (e.g. `https://bemki.vercel.app`), `SETUP_TOKEN` and the `NEON_STORAGE_*` values.~~
- ~~**First deploy:** merge `phase-0-mvp` into `main`. Then open the site, go through `/setup` with the `SETUP_TOKEN`, and finish onboarding as the student-admin.~~
- ~~**Invite the teacher:** in Settings, under Courses and invites, copy the Portuguese invite link and send it to Camila by hand.~~
- ~~**Phone:** open the site on the phone and add it to the home screen to install it as an app.~~
- ~~**Anki:** check that desktop Anki is 2.1.55 or later, so CSV re-imports update notes by GUID instead of duplicating them.~~

**Phase 1**
- ~~PT-BR class scheduling with the `.ics` feed and "Add to calendar", plus next class on the dashboard~~
- ~~`.apkg` export~~
- ~~Tags, deck mapping, dedupe, export status~~
- ~~AnkiConnect~~
- ~~Homework reminders in the notifications inbox~~
- ~~Bug report and feature request forms, with the admin feedback inbox~~
- ~~ICM map of Phase 0 data types and flows, `impact.md`, and CI checks~~
- ~~Workflows for Anki export changes and migrations~~

**Phase 1 — manual steps**
- ~~**Migrate:** follow `workflows/database-migration/` for `drizzle/0001_phase1.sql`: run `npm run db:migrate` on `dev`. Open the screens that use the new tables, then paste the output and what you checked into the run log, `workflows/database-migration/runs/0001-phase1.md`, and commit it before merging. Production migrates itself when the branch is merged into `main`.~~
- **Class times:** Camila (or I, while the course has no teacher) opens Calendar and sets the Portuguese class days and times.
- **Calendar feed:** on each phone or computer, copy the feed link from Calendar and subscribe to it (Google: Other calendars, then From URL; Apple: File, then New Calendar Subscription).
- **AnkiConnect:** in desktop Anki, Tools, then Add-ons, then Get Add-ons, code `2055492159`. Restart Anki, then send from Export and choose Yes when Anki asks to trust Bemki.
- ~~**CI:** the first PR runs `.github/workflows/ci.yml`. In GitHub, make the `checks` and `migrations` jobs required on `main`. The `e2e` job runs after each merge to `main`, or by hand from the Actions tab.~~
- **After merging to `main`:** check that the Vercel build log ends with "Migrations applied" and that the GitHub `e2e` job passes. Then open the live app and check Calendar, Export and the feedback inbox. If prod data looks wrong, restore Neon `main` to just before the deploy soon, because the Free plan's restore window is short. Tick "Applied" in the run log.
- **Local e2e (optional, only to run `npm run e2e` yourself):** keep Postgres running on localhost (`createdb bemki_e2e`) and run `npx playwright install chromium` once.

**Phase 2**
- Browser extension to capture Preply slides as screenshots
- Usage stats
- A Claude Code skill in the repo that downloads a batch, reads it and imports the results in one step, still using my subscription

**Later (needs a custom domain)**
- Email through Resend: verification, password reset, reminders
- Google sign-in
- Two-way Google Calendar sync, with the event on my calendar and the teacher as a guest. The Google consent screen is published to production, unverified, because in Testing mode refresh tokens expire after 7 days

---

## Risks

- **Teacher adoption matters most.** Content entry must be very fast, so bulk paste and templates matter most. The first paste format is a guess, so the teacher's feedback requests decide how it changes.
- **Claude makes mistakes,** especially with Bemba, a low-resource language. Every Bemba card needs my approval before it goes to Anki, and the inbox shows each card next to its source screenshot.
- **Batch reading is manual.** If I skip it, the reading queue grows, so the dashboard shows how many screenshots are waiting and for how long. Subscription usage limits also apply, so batches stay small.
- **No email means no recovery by email.** If I lose my own password, an admin reset needs another admin, so there's a command-line script that makes a reset link straight from the database.
- **Anki has no cloud write API.** Use file export, plus AnkiConnect on desktop.
- **Calendar feeds refresh slowly.** Google Calendar can take hours to pick up a change to a subscribed feed. A changed class time also shows in the notifications inbox, and "Add to calendar" gives an instant copy.
- **The calendar feed URL is a secret.** Anyone who has it can see class times, so it can be revoked and reissued from settings.
- **Free-tier limits.** Neon's Free plan gives 5 GB of storage and 5 GB of transfer a month per project, shared between Postgres and files. Past the transfer limit, the project stops serving until the next month. Screen recordings are the likeliest cause, so uploads have a size cap, and the dashboard shows usage to admins.
- **Beta service.** Neon's bucket API is labelled beta. Storage access sits behind a small interface so it can be replaced.
- **In-app screenshots** use the browser's screen-capture prompt (`getDisplayMedia`), which doesn't exist on iPhone or iPad. There, users upload a screenshot instead.
- **Screen recording in the browser** works on desktop Chrome, Edge and Firefox. It doesn't work on iPhone or iPad. There, users record with the phone's built-in screen recorder and upload the video.
- **Don't build a flashcard app.** Bemki organises the cards; Anki does the reviewing.
- **The ICM map can go stale.** If notes stop matching the code, agents trust the wrong thing. CI checks links and rebuilds `impact.md`, and a PR that changes a data type or flow updates its note.

## Measures of success

- Time from a PT-BR lesson to approved Anki cards
- How long the teacher takes to enter a lesson
- Manual Anki typing avoided each week
- Export backlog (cards approved but not yet exported)
- Share of Bemba screenshots turned into cards without retyping
