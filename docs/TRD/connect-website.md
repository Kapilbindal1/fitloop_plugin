# TRD: Connect the FitLoop plugin to the FitLoop website

**Version**: 1.0.0
**Status**: Draft
**Created**: 2026-12-30
**Last Updated**: 2026-12-30
**Author**: @technical-architect
**Source PRD**: [docs/PRD/connect-website.md](../PRD/connect-website.md) (version 1.1.1, not yet audited)
**Task ID Prefix**: CONN

**Two repositories.** The plugin is this repository (`Kapilbindal1/fitloop_plugin`); its paths are written bare, such as
`hooks/register.tsx`. The website is `Kapilbindal1/fitloop`; its paths start with "website:", such as
website:apps/api/src/common/access.guard.ts. No task touches both.

**How claims are marked.** **[read]** was read in the code or in Claude Code's bundled type file on 2026-12-30, the
owner's uncommitted website changes included. **[ran]** was tried on Claude Code 2.1.358. Anything else about how
Claude Code behaves is listed under "Could Not Verify" and is tried by CONN-P001 before the plugin relies on it.

---

## Changelog

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-30 | Initial TRD creation | @technical-architect |

---

## Objectives

The acceptance criteria are copied from the PRD, in full and unchanged. Eight are marked **Must pass**: without them the
owner's five requests are not met.

| ID | Objective | Source | Must pass |
|----|-----------|--------|-----------|
| AC-F1.1 | A signed-in person sees a button named "Connect Claude Code". Pressing it lets them create a personal token that belongs to the account they are signed in to. | PRD F1 | yes |
| AC-F1.2 | The button is on the Today page, on wide screens only. | PRD F1 |  |
| AC-F1.3 | The token is shown once, when it is created, so the person can copy it. FitLoop keeps it only in a form it cannot show again, and the page says so. | PRD F1 |  |
| AC-F1.4 | An account can have several active tokens, one for each computer. The person gives each a name when creating it, such as "Work laptop". | PRD F1 |  |
| AC-F1.5 | The token can do one thing: record a completed exercise in its own account. Every other request made with it is refused, including reading activity, meals or the profile, and changing or deleting the account. | PRD F1 | yes |
| AC-F1.6 | When the token is shown, the page says how to give it to the plugin. | PRD F1 |  |
| AC-F2.1 | A signed-in person can revoke their own token, and only their own. | PRD F2 |  |
| AC-F2.2 | Once revoked, a token is refused and records nothing. It never works again. | PRD F2 | yes |
| AC-F2.3 | Revoking one token leaves the others working, and the person can create a new one at any time. | PRD F2 |  |
| AC-F2.4 | Exercises already recorded stay in the account. | PRD F2 |  |
| AC-F2.5 | A token has no expiry date. It works until it is revoked or the account is deleted. | PRD F2 |  |
| AC-F2.6 | A deleted account's tokens are refused, as its sign-in already is, and do not start working again if the account is restored. | PRD F2 |  |
| AC-F2.7 | The Profile page lists the account's active tokens by name, each with its own Revoke button, on every screen size. It never shows the tokens themselves. | PRD F2 |  |
| AC-F2.8 | The Today page's button leads to that list as well as to creating a token. | PRD F2 |  |
| AC-F3.1 | The person can give the plugin their token, and it is still there after Claude Code restarts. | PRD F3 |  |
| AC-F3.2 | The token is kept in Claude Code's own credential storage. It is never written to `settings.json` or to the plugin's ordinary data file. | PRD F3 | yes |
| AC-F3.3 | The token is hidden while it is entered. It never appears in plugin messages, in the conversation Claude reads, or in the saved transcript. | PRD F3 |  |
| AC-F3.4 | The plugin sends the token only to FitLoop. | PRD F3 |  |
| AC-F3.5 | The person can replace a saved token with a new one without reinstalling the plugin. | PRD F3 |  |
| AC-F3.6 | Without a token, reminders, Start and Snooze work exactly as they do today and the plugin contacts nothing. With one, it contacts FitLoop only when `/fitloop-done` is run or while a confirmed exercise is waiting to be sent. | PRD F3 |  |
| AC-F3.7 | The README explains how to connect, replace a token and use `/fitloop-done`, including the finished timer and the 5-minute limit. Its two statements that stop being true are corrected: "FitLoop connects to no account, API, or database" and "FitLoop keeps no record of whether you did the exercise". | PRD F3 |  |
| AC-F4.1 | `/fitloop-done` sends the completed exercise to the website, where it is marked completed. | PRD F4 | yes |
| AC-F4.2 | The exercise is the one whose timer finished most recently on that computer, in any session. The timer must have reached zero no more than 5 minutes before the command is run. The command takes no exercise name. | PRD F4 |  |
| AC-F4.3 | The reply names the exercise that was recorded. | PRD F4 |  |
| AC-F4.4 | Nothing is recorded, and the reply says why, when the timer is still running (with the time left), when it finished more than 5 minutes ago, or when no exercise was started: the reminder was ignored, snoozed, or none has been shown. | PRD F4 |  |
| AC-F4.5 | The exercise is recorded in the account that owns the token, even when the Claude Code email is different. | PRD F4 | yes |
| AC-F4.6 | It counts as any completion made on the website does: in Today's totals, in completed history, and in open challenges the person has joined and agreed to share with. | PRD F4 |  |
| AC-F4.7 | The completion time is when the timer finished, also when the exercise is sent later. | PRD F4 |  |
| AC-F4.8 | With no saved token, or one the website refuses, nothing is recorded. The reply says so and points to Connect Claude Code on the website. | PRD F4 |  |
| AC-F4.9 | If the website cannot be reached or does not confirm, the plugin saves the exercise and sends it when the website is reachable again. The reply says it is saved and not yet recorded. | PRD F4 |  |
| AC-F4.10 | The command does not pause or change Claude's task, ask Claude to do anything, or change when the next reminder comes. | PRD F4 |  |
| AC-F4.11 | A saved exercise survives closing Claude Code. It is sent only while a Claude Code session is open. Several can wait at once, and each keeps its own time. | PRD F4 |  |
| AC-F4.12 | A saved exercise not sent within 24 hours of its timer finishing is dropped and never sent, and the person is told which one. | PRD F4 |  |
| AC-F4.13 | A saved exercise is sent only with the token that was in place when the command was run. If that token is revoked or replaced first, the exercise is dropped and the person is told. | PRD F4 |  |
| AC-F4.14 | Messages about saved exercises are shown to the person and add nothing to the conversation Claude reads. | PRD F4 |  |
| AC-F5.1 | A reminder that appears, or closes by itself, records nothing. | PRD F5 | yes |
| AC-F5.2 | Pressing Start or Snooze records nothing, and neither does a timer reaching zero. | PRD F5 |  |
| AC-F5.3 | Each reminder is recorded at most once. This holds when the command is run again, run in two sessions at the same moment, or when a saved exercise is sent again after the website's reply was lost. | PRD F5 | yes |
| AC-F5.4 | Running the command for an exercise already recorded, or already saved to be sent, says so. | PRD F5 |  |
| AC-F5.5 | Changing to another account's token does not let a recorded reminder be recorded again. | PRD F5 |  |
| AC-F5.6 | A snoozed exercise that comes back is a new reminder and can be recorded. | PRD F5 |  |
| AC-F5.7 | When the same exercise is recorded from the plugin and completed on the website by the same person, with the two completion times 10 minutes apart or less, it counts once: in totals, history and challenges. This holds whichever arrives first, and when the plugin's is sent later. | PRD F5 |  |
| AC-F5.8 | In that case both the plugin and the website tell the person the exercise is completed, not that something failed. A website suggestion they completed is still marked completed. | PRD F5 |  |
| AC-F5.9 | Two different plugin reminders are never merged, and neither are two completions made on the website. | PRD F5 |  |
| AC-N1 | Other users, organizers and admins cannot read an exercise recorded through the plugin. | PRD NFR-1; `constitution.md` principle 4 |  |
| AC-N2 | Every privacy or safety promise in the new website text is kept by the code and covered by a test, and is listed in website:docs/privacy-claims.md with that test. | PRD NFR-2; `constitution.md` principle 4 |  |
| AC-N3 | The owner approves the login, authorization and database changes before their code is merged. Website work starts from a GitHub issue. | PRD NFR-3; `constitution.md` Approval Requirements; `process.md` |  |
| AC-N4 | No new text makes a medical or weight-loss claim or shames anyone, including when nothing was recorded. | PRD NFR-4; `constitution.md` Prohibited Patterns 11 and 12 |  |

### Derived objectives

| ID | Objective | Source | Must pass |
|----|-----------|--------|-----------|
| O1 | Someone misusing a token cannot use up the person's own request allowance on the website | domain-derived: both would otherwise share the limit of 120 requests a minute per user, and the person could then be kept off the page where they revoke the token |  |
| O2 | The website's data export includes the names and dates of connected computers | Website PRD AC-F1.3, "an export of their own data": the name is text the person typed |  |
| O3 | With no plugin completion nearby, the website records completions exactly as it does today | PRD R7, "keep the website's existing tests passing" |  |

Test coverage objectives (QO-1 to QO-3) are in section 6.1.

---

## 1. Overview

### 1.1 Technical Summary

**On the website**, a signed-in person creates a token named after a computer. The server keeps only a hash of it. The
token opens exactly one new route, "record a completed exercise". The shared access check refuses it everywhere else,
before it looks at what the route allows. That route uses the same code that records a completion today, so totals,
history and challenges follow without changes. One rule is added there: a plugin completion and a website completion of
the same exercise within 10 minutes share **one row**, so nothing that counts rows needs to change.

**In the plugin**, Claude Code keeps the token as a hidden setting. The plugin remembers each exercise whose timer
finished. `/fitloop-done` marks the latest one as waiting, saves that, and only then sends it. If FitLoop does not
confirm, it stays waiting and is tried again every minute while a session is open. Every try carries the same id and the
same time, so repeating it is safe.

### 1.2 Key Technical Decisions

**Website**

| ID | Decision | Choice | Serves Objective | Rationale | Alternatives Considered |
|----|----------|--------|------------------|-----------|------------------------|
| D1 | What a token looks like | `flp_<id>_<secret>`: the row's id (32 hex digits) and 32 random bytes in base64url | AC-F1.5, AC-F4.13 | The prefix tells it apart from a Supabase sign-in without a lookup. The id is not secret, so the plugin can note which token an exercise was saved with, without storing any of the secret | A random string alone: the plugin would have to store a hash of the token in its plain data file. A signed token (JWT): cannot be revoked without a lookup anyway. Revisit if tokens must be checked without the database |
| D2 | What the server keeps | A SHA-256 hash of the secret, compared in constant time | AC-F1.3 | The secret is 256 random bits, so it cannot be guessed back from the hash. This **departs from group invites**, which use a server key, because an invite code is only 8 characters and could be guessed | A keyed hash as for invites: a new server secret to create, deploy and rotate for no added safety here. Revisit if tokens ever become short enough to type |
| D3 | Revoking | Delete the row | AC-F2.2, AC-F2.3, AC-F2.4 | Nothing is left that could work again. Completions do not point to the token, so they stay | Keep the row with a revoked date: stores a computer's name for no stated use. Revisit if the owner wants to see past connections |
| D4 | What a token may do | A new access level, `plugin`, used by one route. A caller who came with a token is refused (404) on every other level, checked **before** the level is read. An ordinary sign-in is refused on the `plugin` route | AC-F1.5 | One central rule covers every route, including ones added later. 404 is the website's existing answer for "wrong kind of caller" | A list of allowed routes on the token: more than one permission was not asked for. Accepting the token on `POST /v1/activity-events`: it would also allow start, snooze, skip and replace. Revisit if the plugin should read or change account data |
| D5 | Finding the account | A second identity resolver, chosen by the `flp_` prefix. It uses the existing filter for active accounts and returns no organization and no group roles | AC-F4.5, AC-F2.6, AC-N1 | The account comes only from the token. A deleted account is refused by the same filter as elsewhere. Supabase tokens take the same path as today | Put it inside the Supabase resolver: mixes two unrelated checks in the most sensitive file |
| D6 | Tokens of a deleted account | `leaveSharedSpaces` also deletes them | AC-F2.6 | It already ends the account's other connections, and runs both when an account is closed and again just before a restore. Permanent deletion removes them with the user row | Delete them in the deletion request: if queuing the job fails, the request is undone, but the tokens would be gone |
| D7 | Counting once | One row for the pair. `ActivityEvent` gains where it came from (`website` or `plugin`) and the second request's key and hash. Each row can take in **one** completion from the other side | AC-F5.7, AC-F5.9, O3 | Totals, history, challenges, suggestions, statistics and the export all read these rows. With one row, none of them changes. "One each" is what keeps two website completions from being merged through a plugin one | Two rows, one marked as a duplicate: every reader would need a filter, and one that forgets it counts twice. Revisit if the owner wants to see both. Comparing in the plugin: it may not read the account (NG1) |
| D8 | Which one it is compared with | Same user, same exercise, the other side, not yet paired, at most 10 minutes apart inclusive. The nearest in time wins | AC-F5.7, AC-F5.9 | All under the lock the website already takes for each user, so two arriving together cannot miss each other | A database rule: Postgres can express it only with an extension, and not "nearest" |
| D9 | The plugin's key on the server | Stored as `plugin:<key>`, per user and not per token | AC-F5.3 | A plugin key can never match a website one. The same reminder under two tokens of one account is still one | Per token: replacing a token would let a reminder count twice |
| D10 | A completion older than 24 hours | Refused (422) on the plugin route. The website's own route still moves it to 24 hours ago | AC-F4.12, AC-F4.7 | The plugin drops these itself; the server check covers a request sent at the last moment | Moving the time, as the website does: the PRD rejects it |
| D11 | Request limit | Token requests are counted under their own name, at the same 120 a minute | O1 | A misused token cannot stop the person from using the website | A lower limit for tokens: nobody asked for one. Revisit if tokens are abused |
| D12 | The button | A small card at the end of Today, shown from 768px up. It opens the existing `Modal`: name the computer, create, copy, instructions, and a link to the list on Profile | AC-F1.2, AC-F1.6, AC-F2.8 | 768px is where the site switches to its desktop layout, and is the width the desktop widget's plan uses too. The card shows even when the day's data fails to load | A separate page: more to build for one short task. Revisit if the widget's card makes Today crowded (R8) |
| D13 | The list | A "Connected computers" card on Profile. Revoke is confirmed inside the card, with the existing `ConfirmPanel`. Each row shows the name and the date it was created | AC-F2.7 | The privacy redesign ruled that such confirmations open in place. The date separates two computers given the same name | Forcing names to be different: an extra rule nobody asked for |
| D14 | The Privacy page | It lists connected computers through its existing "Connected apps and services" card, as "Claude Code" with the date | AC-N2 | The card says "No apps or services are connected to your account." Without this, that promise becomes false. The page already draws whatever the API returns | Leaving it empty: breaks the rule that privacy text must be true |

**Plugin**

| ID | Decision | Choice | Serves Objective | Rationale | Alternatives Considered |
|----|----------|--------|------------------|-----------|------------------------|
| D15 | Where the token is kept | A hidden plugin setting, `website_token`, marked `sensitive` and not required | AC-F3.1, AC-F3.2, AC-F3.3, AC-F3.5 | Claude Code keeps it with its other credentials, outside `settings.json`, and it can be replaced [ran] | The plugin's data file, or typing it at the prompt: rejected in the PRD |
| D16 | Which exercise | The shared schedule gains the id of a started exercise. An exercise is **finished** when a session that was already open before the end sees the end pass | AC-F4.2, AC-F5.1, AC-F5.2, AC-F5.6 | Start already writes the schedule in one step that only one session can win, so the id is safe with it. A fresh id per Start makes a returned snooze a new exercise. A session opened after the end cannot claim to have seen it (PRD OQ-15) | A separate record written at Start: two writes that can disagree. Only the session where Start was pressed: closing that window would lose the exercise although Claude Code is still open |
| D17 | What is remembered | One shared list, `exercises`: finished, waiting, recorded or dropped. Every change is a conditional write. Entries are removed 24 hours after they finish, once nothing is left to send or tell | AC-F5.3, AC-F5.4, AC-F5.5, AC-F4.11 | The same "only one session wins" method the reminder already uses. After 24 hours an exercise can no longer be recorded, so its entry has no use | One entry per exercise under its own key: needs a key scan on every check. Revisit if the list ever grows large |
| D18 | Save, then send | The command first saves the exercise as waiting, then sends it | AC-F4.9, AC-F4.11, AC-F5.3 | If Claude Code closes halfway, it is sent later and nothing is lost. Its id is the request's key, so a second copy is answered with the first record | Send first and save on failure: a crash in between loses it |
| D19 | Sending later | The existing 5-second check also sends a waiting exercise, oldest first, at most once a minute each. Each try is given up after 10 seconds | AC-F4.9, AC-F3.6 | No new timer. The one-minute mark also stops two sessions, or the command and the check, from sending at once. The two times are our settings, not requirements | Waiting longer after each failure: saves little over 24 hours at one request a minute. Revisit if the website sees a burst after an outage |
| D20 | Which token is "in place" | The token id that the most recently loaded session read at start, kept in the shared data as `connection`. An exercise keeps the id it was saved with. Only a session holding that token sends it | AC-F4.13, AC-F3.5 | A session reads its settings only when it loads, so an older window can still hold an old token. Without this it could send to the wrong account, or drop an exercise saved with the new token | Each session trusts its own token: wrong for the reasons given |
| D21 | What counts as confirmed | Only a 2xx answer whose body is `{"recorded": true}`. Redirects are not followed | AC-F4.9, AC-F3.4 | A hotel or office sign-in page also answers 200. Not following redirects keeps the token on one address | Any 2xx: could report an exercise as recorded when it was not |
| D22 | The address | One constant, `https://fitloop-api.whitenapp.cloud`, in one file | AC-F3.4 | A setting would let the token be sent elsewhere. The live test runs a temporary copy with this one line changed | A setting for the address: rejected for that reason. Revisit when the site moves to its final address (OQ-5) |
| D23 | Matching exercises | The plugin's 13 exercises carry the website's ids | AC-F4.2, AC-F4.6 | All 13 ids exist today [read]. Renaming an exercise on the website does not break the match. An unknown id is refused, never guessed (PRD R6) | Match by name and length: breaks when a word changes |
| D24 | How the command runs and answers | Registered to run at once, also while Claude is working. Its answer is text marked as shown to the person only. If CONN-P001 finds that Claude still reads it during a task, the answer becomes a pop-up message with no text | AC-F4.10, AC-F4.14 | Waiting for a long task to end could use up the 5 minutes. The type file describes both options, but leaves open whether the mark holds during a task | A Markdown command: Claude would have to act on it, which AC-F4.10 forbids |
| D25 | Messages about saved exercises | A pop-up that stays 60 seconds, shown by one session that is not known to be out of view. A message is marked as told before it is shown | AC-F4.12, AC-F4.13, AC-F4.14 | Pop-ups leave the conversation and Claude alone [read]. Marking first means it is never shown twice. 60 seconds is how long a reminder stays | The row above the prompt: could cover a reminder |

**Inherited**, not decided again: one `/v1` API with Zod contracts; ownership enforced in the API; one completion per key
through a database rule (website TRD D6); challenge scoring in the same transaction (website TRD D7); the plugin's shared
data, pure rules and thin adapter (`docs/TRD/exercise-reminder-plugin.md`).

**Departures from earlier documents**

| Earlier statement | Now | Why |
|---|---|---|
| Plugin TRD, integration table and section 6.3: no network request, no credentials | One request, one credential | PRD 1.4 |
| Plugin TRD, NG2 and NG3 | Recording a completion is allowed; the rest stands | PRD 1.4 |
| Website TRD 3.1: three access levels | Four, with `plugin` | D4 |
| Website TRD: completions with different keys always count separately | One exception | D7, AC-F5.7 |
| Website privacy redesign: nothing is ever listed as connected | Connected computers are listed | D14 |

### 1.3 Technology Stack

No new dependency in either repository.

| Layer | Technology | Purpose | Notes |
|-------|------------|---------|-------|
| Website API | NestJS 11, Zod contracts | Four routes and one access level | Existing |
| Website data | PostgreSQL 16, Prisma | One table, one enum, three columns | Needs owner approval |
| Website screens | Next.js 15, React 19, Tailwind CSS 4, `packages/ui` | Today card, Profile card | Existing components |
| Plugin | TypeScript (strict), Claude Code function hooks | Command, sending, saved exercises | No packages |

### 1.4 Integration Points

| System | Type | Direction | Notes |
|--------|------|-----------|-------|
| Plugin to FitLoop API | HTTPS | Out | `POST /v1/plugin-completions` only |
| Claude Code | Plugin API | Both | Hidden setting, command, HTTP, shared data, pop-ups |
| Supabase Auth | HTTPS | None new | Unchanged. Plugin tokens never reach it |

### 1.5 Before the website work starts

1. **The account-restore work must be committed first.** It is in the website's working tree, uncommitted, in the same
   login and account files (PRD R4). D5 and D6 build on code that exists **only** there: `RestorableDeletion`,
   `activeAccountWhere` and `leaveSharedSpaces`. A separate copy made from `main` would not have them, so the PRD's other
   option, a separate copy, is not enough. If the two collide, stop and ask the owner.
2. **Each website task is one GitHub issue, one branch and one pull request**, taken from the board (website
   `process.md`). `/implement-trd` is not used for them unless the owner asks. Creating the issues needs the owner's
   go-ahead.
3. **Approval in the issue, before merge**, label `needs-owner-approval`:

| Task | What needs approval |
|------|---------------------|
| CONN-B001 | New table for tokens; a new kind of credential; account deletion changes |
| CONN-B002 | New sign-in path and access level |
| CONN-B003 | New columns on completions, and the "count once" rule |

### 1.6 Fit with the planned desktop widget

Read in website:docs/TRD/desktop-break-widget.md (1.0.0, not built, still being worked on). Neither plan needs the other.

| Point | Finding |
|-------|---------|
| Sign-in | The widget gets an ordinary Supabase session through a single-use code. The plugin gets a token that can only record. Both stay as ruled |
| Tables | No clash: the widget adds a column to suggestions and keeps its codes in Redis |
| Access levels | The widget adds `public`, this plan adds `plugin`. Both edit the same type, the same check and the same authorization tests. Because D4 refuses a token before reading the level, a token is refused on `public` routes too |
| Recording | The widget uses the website's own route, so its completions count as website ones and pair with the plugin's in the same way (OQ-3) |
| Today | Both add a card for wide screens. The second to be built puts its card beside the first |
| Order | Account restore first, for both. After that either may go first, and the second adapts. We suggest this one: it is smaller, and the widget's plan is still changing |

---

## 2. System Architecture

### 2.1 Architecture Overview

```mermaid
graph TB
    subgraph Computer["The person's computer"]
        Cred[("Claude Code credentials<br/>token")]
        Reg["hooks/register.tsx<br/>command, checks, messages"]
        Pure["completion.ts, website.ts<br/>rules, no Claude Code"]
        Store[("Shared plugin data<br/>exercises, token id")]
    end
    subgraph Site["FitLoop website"]
        Web["Today and Profile"]
        Id["Identity step<br/>flp_ or Supabase"]
        Guard["Access check"]
        Tok["Token routes"]
        Comp["Completion route"]
        Events["ActivityEventsService<br/>pairing"]
        PG[("PostgreSQL")]
    end
    Cred --> Reg
    Reg --> Pure
    Reg <--> Store
    Reg -->|"token, exercise id, time"| Id
    Web -->|"Supabase sign-in"| Id
    Id --> Guard
    Guard -->|"user"| Tok
    Guard -->|"plugin"| Comp
    Guard -->|"user: complete"| Events
    Comp --> Events
    Tok --> PG
    Events --> PG
```

### 2.2 Component Architecture

| Component | Responsibility | Depends on |
|-----------|----------------|------------|
| website:packages/contracts/src/plugin.ts | The four route contracts | Zod |
| website:apps/api/src/plugin/ | Create, list and revoke tokens; the completion route | Prisma, `ActivityEventsService` |
| website:apps/api/src/identity/ | Token format and hash; the second resolver and the choice between the two | Prisma |
| website:apps/api/src/activity-events/ | Pairing (D7, D8) | Prisma |
| website:apps/web/src/features/connect/ | The Today card and dialog, and the Profile card | `packages/ui` |
| `hooks/completion.ts` | Rules for finished, waiting, recorded and dropped exercises; what the command does and says | Nothing |
| `hooks/website.ts` | Reading the token id, building the request, reading the answer | Nothing |
| `hooks/register.tsx` | Connects both to Claude Code | The two above |

### 2.3 Data Flow

```mermaid
sequenceDiagram
    actor P as Person
    participant S as Session
    participant D as Shared plugin data
    participant A as FitLoop API
    P->>S: Start
    S->>D: schedule with a new exercise id
    Note over S: timer reaches zero, nothing is sent
    S->>D: exercise finished
    P->>S: /fitloop-done
    S->>D: finished to waiting (only one session can)
    S->>A: exercise, finish time, key = exercise id
    alt recorded: true
        A-->>S: recorded, or already recorded
        S->>D: recorded
        S-->>P: Recorded: Hallway loop.
    else token refused (401)
        S->>D: back to finished
        S-->>P: Not recorded, and why
    else anything else
        S-->>P: Saved, not yet recorded
        loop at most once a minute, up to 24 hours
            S->>A: the same request
        end
    end
```

### 2.4 State of one exercise

```mermaid
stateDiagram-v2
    [*] --> Running: Start
    Running --> [*]: no session open at the end
    Running --> Finished: seen by an open session
    Finished --> Waiting: /fitloop-done within 5 minutes
    Waiting --> Finished: refused on the very first try
    Waiting --> Recorded: website confirms
    Waiting --> Dropped: 24 hours, token revoked or replaced, or exercise not accepted
    Finished --> [*]: removed after 24 hours
    Recorded --> [*]: removed after 24 hours
    Dropped --> [*]: removed once the person is told
```

**Why a later refusal drops it and a first one does not.** After an unanswered try, the website may already have
recorded the exercise. Letting the person record it again with another account's token would break AC-F5.5. On the very
first try, a refusal proves nothing was recorded.

---

## 3. Technical Specifications

### 3.1 Tokens (website)

**Purpose**: F1, F2.

```prisma
model PluginToken {
  id         String   @id @default(uuid(7)) @db.Uuid
  userId     String   @db.Uuid
  name       String
  secretHash String   // SHA-256, hex
  createdAt  DateTime @db.Timestamptz(3) // clock
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId])
}
```

| Route | Level | Request | Response |
|-------|-------|---------|----------|
| `POST /v1/plugin-tokens` | user | `name`: 1 to 60 characters after trimming | `id`, `name`, `createdAt`, `token` |
| `GET /v1/plugin-tokens` | user | none | `items`: `id`, `name`, `createdAt`, newest first |
| `DELETE /v1/plugin-tokens/{id}` | user | none | empty |
| `POST /v1/plugin-completions` | **plugin** | `activityId`, `completedAt`, header `Idempotency-Key` | `recorded: true` |

**Behavior**:
- `token` appears in the create answer and nowhere else, logs included.
- Another person's token id gives the same 404 as one that does not exist.
- No limit on how many tokens an account has: none was asked for.
- The data export lists each computer's name and date, never the hash (O2).
- `GET /v1/privacy` returns one entry per token: type "Claude Code", and its date (D14).

### 3.2 Access with a token (website)

**Purpose**: AC-F1.5, AC-F2.2, AC-F2.6, AC-F4.5.

```typescript
interface CallerIdentity {
  readonly context: RequestContext;
  readonly authSubject: string;
  readonly credential: 'session' | 'plugin_token'; // new, required
}
type AuthLevel = 'user' | 'org_admin' | 'operator' | 'plugin';
```

- `credential` is required, so forgetting it is a compile error rather than full access.
- The identity step sends a bearer value starting with `flp_` to the token resolver, and everything else to the resolver
  used today. A token that is malformed, unknown, wrong, revoked or belongs to a deleted account gives an anonymous caller.

| Caller | `plugin` route | Any other route |
|--------|----------------|-----------------|
| No or bad token | 401 | 401 |
| Valid plugin token | allowed | 404 |
| Ordinary sign-in | 404 | as today |

### 3.3 Recording and counting once (website)

**Purpose**: AC-F4.6, F5.

`ActivityEvent` gains `source` (`website` by default, or `plugin`), `pairedKey` and `pairedHash` (both empty by default),
and the rule that `pairedKey` is unique per user.

**Behavior**, inside the existing transaction and user lock:
1. **Repeat?** Look for the key in both key columns. Same details: return the row. Other details: 422, as today.
2. Plugin only: finished more than 24 hours ago gives 422 `completion_too_old`. A time in the future is held to now, as today.
3. Check the exercise, and apply the answer to a website suggestion, exactly as today. So a suggestion is marked completed whether or not a pair is found.
4. For a completion, look for its pair (D8). **Found**: write the key and hash onto that row, and the suggestion's id if the row has none. Return it. No scoring and no `activity_completed` statistic run again. The row keeps its first time.
5. **Not found**: create the row and run the rest, as today.

| Situation | Counts |
|-----------|--------|
| Plugin 10:00, website 10:10 | 1 |
| Plugin 10:00, website 10:10:01 | 2 |
| Website 10:03, plugin's 10:00 sent an hour later | 1 |
| Plugin 10:00, website 10:02 and 10:05 | 2: the plugin's pairs with 10:02 only |
| Two computers 10:00 and 10:06, website 10:05 | 2: the website's pairs with 10:06 |
| Different exercises | each one |

**Error handling on the plugin route**: missing or malformed key, or unknown exercise: 400. Too old, or a key reused with
other details: 422. Over the limit: 429. The answer never says that a website completion was found, because that would
tell the plugin something about the account (NG1).

### 3.4 Website screens

**Purpose**: AC-F1.1 to AC-F1.6, AC-F2.1, AC-F2.3, AC-F2.7, AC-F2.8.

- **Today**: a card with one line of text and the button "Connect Claude Code", hidden below 768px.
- **Dialog, step 1**: "Name this computer", with "Create token".
- **Dialog, step 2**: the token with Copy, the "shown once" promise, and three steps:
  1. In Claude Code, run `/plugin configure fitloop@fitloop`.
  2. Paste the token into "FitLoop website token".
  3. Restart Claude Code.
- Both steps link to "Connected computers" on Profile. Closing the dialog removes the token from the page. Someone who
  closes it too soon revokes that one and creates another.
- **Profile**: "Connected computers", on every screen size, shown even when the rest of the profile fails to load. It has
  loading, empty and error states. Revoke asks in place and names the computer.

New promises, each under a `privacy.claim` key with a row in website:docs/privacy-claims.md:

| Promise | Proven by |
|---------|-----------|
| The token is shown only now. FitLoop cannot show it again. | No stored or returned value contains it after creation |
| It can only record a completed exercise. It cannot read or change your account. | The test over every route |
| Revoke it at any time. It stops working at once, and exercises already recorded stay. | Revoke, then record; read the history |

### 3.5 Plugin rules (`hooks/completion.ts`, `hooks/schedule.ts`)

**Purpose**: F4, F5. Pure; the time is passed in.

```typescript
interface Exercise {
  id: string;              // a new UUID at each Start; also the request's key
  activityId: string;      // the website's id
  finishedAt: number;      // planned end of the timer
  state: 'finished' | 'waiting' | 'recorded' | 'dropped';
  tokenId?: string;        // while waiting
  tries?: number;
  nextTryAt?: number;
  reason?: 'expired' | 'token' | 'not_accepted';
}
interface Connection { tokenId: string | null; loadedAt: number }
```

**Finishing.** `Schedule` gains `exerciseId`, written by Start. A session adds the exercise to the list when
`loadedAt <= end <= now` and its id is not there yet. Claiming, snoozing, joining and a clock moved back already write a
schedule without it, which cancels a running exercise. An exercise started by a session still running version 0.2.0 has
no id and cannot be recorded, so the README asks for a restart after updating.

**What `/fitloop-done` does.** It first updates the list, then takes the first row that applies:

| # | Situation | Result |
|---|-----------|--------|
| 1 | No token in place | Not connected |
| 2 | The latest finished exercise ended 0 to 5 minutes ago and was not sent | **Save and send it** |
| 3 | A timer is running | Still running, with the time left |
| 4 | The latest finished exercise ended up to 5 minutes ago, or no reminder has come since | By state: already recorded, already saved, dropped, or too late |
| 5 | The last started exercise ended with no session open | Closed before the end |
| 6 | Anything else | Nothing started |

Row 2 comes before row 3 because at a short interval a new timer can start inside the 5 minutes. The person can then
still record the one they finished (OQ-1).

**Times.** 5 minutes and 24 hours are both inclusive. An exercise waiting longer than 24 hours is dropped before any try.

**Token changes.** At load, a session writes `connection`, unless a later-loaded one already did. A waiting exercise whose
token is no longer the one in `connection` is dropped with the reason `token`. If the command runs in a session holding an
older token, the exercise is saved for the token in place, and a session that holds it sends it.

### 3.6 Talking to the website (`hooks/website.ts`)

**Purpose**: AC-F3.4, AC-F4.7, AC-F4.8, AC-F4.9.

`POST https://fitloop-api.whitenapp.cloud/v1/plugin-completions`, with the token as bearer, the exercise id as
`Idempotency-Key`, the body `{ activityId, completedAt }`, redirects not followed, and a 10-second limit.

| Answer | Meaning | During the command | While sending later |
|--------|---------|--------------------|---------------------|
| 2xx and `recorded: true` | Recorded | Recorded | Recorded, and said so |
| 401 | Token refused | First try: back to finished. Otherwise dropped | Dropped, `token` |
| 422 `completion_too_old` | Too old | Dropped, `expired` | Dropped, `expired` |
| Other 400 or 422 | Exercise not accepted | Dropped, `not_accepted` | Dropped, `not_accepted` |
| Anything else, or no answer | Not confirmed | Stays waiting | Stays waiting |

A 404 is "not confirmed": it is what a website without this feature answers (PRD R5).

A value that is not shaped like a FitLoop token counts as no token. The token is never put in a message, a log line, the
shared data or an error.

### 3.7 What the plugin says

`X` is the exercise's name. The first eleven answer the command. The last three are pop-ups; the two "dropped" ones also
answer the command when that is the exercise's state.

| When | Text |
|------|------|
| Recorded | Recorded: X. |
| Still running | X is still running: 01:24 left. Run /fitloop-done when it finishes. |
| Too late | Not recorded: X finished more than 5 minutes ago. /fitloop-done works for 5 minutes after the timer finishes. |
| Closed before the end | Not recorded: Claude Code was closed when the timer for X ran out. |
| Nothing started | Nothing to record yet. Press Start on a reminder, then run /fitloop-done when its timer finishes. |
| Already recorded | X is already recorded. |
| Already saved | X is already saved. It will be sent when FitLoop can be reached. |
| Not reachable | Saved, not yet recorded: X. FitLoop can't be reached right now. It will be sent while Claude Code is open, within 24 hours. |
| Older token in this session | Saved, not yet recorded: X. This session has an older token. Restart Claude Code to send it. |
| No token, or refused | Not recorded. Open Today on fitloop.whitenapp.cloud, press Connect Claude Code, and give the new token to the plugin. |
| Could not save | Not recorded: the plugin couldn't save it. Run /fitloop-done again. |
| Sent later | Recorded: X. |
| Dropped after 24 hours | Not recorded: X couldn't be sent within 24 hours. |
| Dropped, other reasons | Not recorded: X. Its token was revoked or replaced. / Not recorded: FitLoop doesn't know the exercise X. Update the plugin. |

---

## 4. Master Task List

### 4.1 Conventions

`CONN-<category><number>`: `P` setup, `B` backend or plugin code, `F` frontend, `T` testing, `D` documentation. Unit tests
are part of each task and are written first. `[LIVE]` tasks run against something real and keep their evidence in
.trd-state/connect-website/evidence/live/<task-id>/ of the repository they belong to.

**Split on purpose.** CONN-B001, CONN-B002 and CONN-B003 share contract, schema and authorization-test files, so they run
one after another. They stay separate because each needs its own approval (section 1.5) and has criteria that cannot be
judged as one unit: managing tokens, what a token may reach, and how completions are counted.

### 4.2 Phase 1: Website server

| Task ID | Description | Serves | Skills | Dependencies | Acceptance Criteria |
|---------|-------------|--------|--------|--------------|---------------------|
| CONN-B001 | [LIVE] Website: `PluginToken` table and migration; token format and hash; create, list and revoke routes (§3.1); deletion through `leaveSharedSpaces`; entries on the Privacy page and in the data export. **Owner approval: database and credential** | AC-F1.1, AC-F1.3, AC-F1.4, AC-F2.1, AC-F2.3, AC-F2.6, AC-N2, O2, D1, D2, D3, D6, D14 | `nestjs`, `using-prisma`, `developing-with-typescript`, `jest` | None (starts after §1.5 item 1) | Against real Postgres: two named tokens exist at once; revoking one leaves the other. Another user's token is a 404 on revoke and absent from the list. After creation, no row and no answer contains the secret. Closing an account, and restoring one, leaves it with no token; so does permanent deletion. The privacy answer lists one entry per token and none after revoking. The export names each computer and holds no hash. The authorization tests have an entry for each new route and pass |
| CONN-B002 | [LIVE] Website: the `plugin` level, the token resolver, the access rule, the separate request count, and `POST /v1/plugin-completions` recording through the existing service (§3.2). One line on the new level in website:docs/TRD/fitloop-v2.md §3.1. **Owner approval: login and authorization** | AC-F1.5, AC-F2.2, AC-F2.4, AC-F2.5, AC-F2.6, AC-F4.5, AC-F4.6, AC-F4.7, AC-F5.3, AC-N1, O1, D4, D5, D9, D10, D11 | `nestjs`, `developing-with-typescript`, `jest` | CONN-B001 | A test walks **every** route the API serves with a valid token: only the completion route admits it, and a route added later is covered without editing the test. An ordinary sign-in gets 404 on that route. Malformed, unknown, wrong-secret and revoked tokens get 401 and record nothing, as does a token of an account deleted either way, before and after a restore. A token works with the clock moved years ahead. The completion lands in the token owner's account, with the time sent, in Today's totals, history and an agreed challenge. Sent twice, one record; two at once, one record. More than 24 hours old: 422. Unknown exercise: 400. Another user, an organizer and an admin cannot read it. Using up the token's allowance leaves the person's own requests working. All 13 plugin exercises exist in the catalogue under the ids in Appendix B |
| CONN-B003 | [LIVE] Website: `source`, `pairedKey`, `pairedHash` and the "count once" rule (§3.3). One line on the exception in website:docs/TRD/fitloop-v2.md §3.3. **Owner approval: database** | AC-F5.7, AC-F5.8, AC-F5.9, AC-F5.3, O3, D7, D8 | `using-prisma`, `nestjs`, `jest` | CONN-B002 | Every row of the §3.3 table holds against real Postgres, for totals, history and a challenge score. Exactly 10 minutes pairs; one millisecond more does not. Both arrive at once: one. A website completion of a suggestion that pairs is answered with success and its suggestion is completed. Each side's request, sent again after pairing, returns the same record. The existing activity, Today, challenge, privacy and export tests pass **unchanged** |

### 4.3 Phase 2: Website screens

| Task ID | Description | Serves | Skills | Dependencies | Acceptance Criteria |
|---------|-------------|--------|--------|--------------|---------------------|
| CONN-F001 | Website: the Today card and dialog, the Profile card, their text, and the privacy-claims rows (§3.4) | AC-F1.1, AC-F1.2, AC-F1.3, AC-F1.4, AC-F1.6, AC-F2.1, AC-F2.3, AC-F2.7, AC-F2.8, AC-N2, AC-N4, D12, D13 | `developing-with-react`, `styling-with-tailwind`, `jest` | CONN-B001, CONN-B002, CONN-B003 | Component tests: an empty name is refused; the token appears once with Copy, the promise and the three steps, and is gone after closing; both steps link to the list. The list shows names and dates, never a token; Revoke asks first, names the computer, and removes only that row. Loading, empty and error states exist. A failed request says so and can be repeated. No accessibility violation. The privacy-claims check passes. No new text breaks AC-N4 |
| CONN-T001 | [LIVE] Website: Playwright test of the whole journey, with the plugin's request made by the test | AC-F1.1, AC-F1.2, AC-F1.3, AC-F1.4, AC-F1.6, AC-F2.1, AC-F2.3, AC-F2.7, AC-F2.8, AC-F5.8, AC-N2, AC-N3 | `writing-playwright-tests`, `playwright-automation` | CONN-F001 | At 360px there is no button on Today, and Profile lists and revokes. At 768px and 1280px: create a token, copy it, send a completion with it, and see it in Today's total. Complete the same exercise from a suggestion within 10 minutes: the page says completed, the suggestion is done, and the total does not rise. Revoke: the next completion is refused and the earlier one stays. The three issues in §1.5 carry the owner's approval |

### 4.4 Phase 3: Plugin groundwork

| Task ID | Description | Serves | Skills | Dependencies | Acceptance Criteria |
|---------|-------------|--------|--------|--------------|---------------------|
| CONN-P001 | [LIVE] Try, with a throwaway plugin and a fake token in a separate settings folder, what §1.2 assumes about Claude Code, and write the results to `.trd-state/connect-website/platform-notes.md` | D15, D19, D24, D25, AC-F3.3, AC-F4.10, AC-F4.14 | | None | The notes answer each, with what was seen: is the token hidden while typed in `/plugin configure`; does a new one need a restart, or is `/reload-plugins` enough; does the command run at once during a long task, and does the task finish; does Claude's next request or the saved transcript contain the command's answer, idle and during a task; can the plugin send to a local test server from a background check, and how does an unreachable one, a redirect and a slow one look to it; does the token appear in the debug log or to another plugin. D24 is settled by the answer. If the token can leak, stop and tell the owner |
| CONN-B004 | Plugin rules: `hooks/completion.ts` and `hooks/website.ts` (§3.5, §3.6, §3.7), `exerciseId` in `hooks/schedule.ts`, website ids in `hooks/reminder.ts`, and both new files in `scripts/coverage.sh` | AC-F4.2, AC-F4.3, AC-F4.4, AC-F4.7, AC-F4.8, AC-F4.9, AC-F4.11, AC-F4.12, AC-F4.13, AC-F5.1, AC-F5.2, AC-F5.4, AC-F5.5, AC-F5.6, AC-N4, QO-1, D16, D17, D20, D21, D22, D23 | `developing-with-typescript` | CONN-B002 | All 13 exercises, against Appendix B. Every row of the command table in §3.5 and of the answer table in §3.6 has a test. 5 minutes and 24 hours, just inside and just outside. A session opened after the end does not finish an exercise. A clock moved back cancels it. A sign-in page answering 200 is not a confirmation. Every text is checked against §3.7, and none contains a token. The existing tests pass |

### 4.5 Phase 4: Plugin

| Task ID | Description | Serves | Skills | Dependencies | Acceptance Criteria |
|---------|-------------|--------|--------|--------------|---------------------|
| CONN-B005 | Plugin: the hidden setting and version 0.3.0 in `.claude-plugin/plugin.json`; the command, finishing, sending, sending later and messages in `hooks/register.tsx` | AC-F3.1, AC-F3.3, AC-F3.4, AC-F3.5, AC-F3.6, AC-F4.1, AC-F4.8, AC-F4.9, AC-F4.10, AC-F4.11, AC-F4.12, AC-F4.13, AC-F4.14, AC-F5.1, AC-F5.2, AC-F5.3, AC-F5.5, AC-F5.6, QO-2, D15, D18, D19, D20, D24, D25 | `developing-with-typescript` | CONN-P001, CONN-B004 | With `claude plugin test`, a fake website and a fake clock: a reminder, Start, Snooze and a finished timer send nothing. Without a token nothing is ever sent and the existing tests pass unchanged. The command sends one request, to the one address, with the finish time. Run twice, or in two sessions at once: one request, and an answer that explains it. Unreachable, then back: sent once with the first time and id, also after a restart, with two waiting. The website's reply lost: recorded, not repeated. Dropped at 24 hours, and when the token changed: one message, in one session. An older session neither sends nor drops an exercise saved with the newer token. A failed save sends nothing and says so. The schedule is the same before and after the command. If the command's name is taken, reminders still work. `claude plugin validate --strict .` passes |
| CONN-D001 | Plugin documents: README (connect, replace a token, `/fitloop-done`, finished timer, 5 minutes, saved exercises, restart after updating), and a "replaced by" note in the older plugin PRD and TRD where §1.2 lists a departure | AC-F3.7, AC-F1.6, AC-N4 | | CONN-B005 | The two README sentences the PRD quotes are gone or corrected, and no sentence left says the plugin contacts nothing or keeps no record. It says where the token is kept, that on Linux it is a plain file only the person's account can read, and how to disconnect: revoke on the website. The steps match the website dialog's and what CONN-P001 saw |

### 4.6 Phase 5: Prove it

| Task ID | Description | Serves | Skills | Dependencies | Acceptance Criteria |
|---------|-------------|--------|--------|--------------|---------------------|
| CONN-T002 | [LIVE] Real Claude Code sessions against a website running on this computer, from a clean checkout of its `main` (never the owner's working tree). The plugin is a temporary copy with only the address changed. Report in `docs/review/connect-website-test.md` | AC-F3.1, AC-F3.2, AC-F3.3, AC-F3.5, AC-F4.1, AC-F4.5, AC-F4.9, AC-F4.10, AC-F4.11, AC-F4.14, QO-3 | `playwright-automation`, `smoke-test-api` | CONN-B005, CONN-D001, CONN-T001 | With evidence for each: the token is entered by the README's steps, survives a restart, and is replaced without reinstalling. A search finds it in Claude Code's credential file and not in `settings.json`, the plugin's data, the transcript or the debug log. An exercise done from a real reminder shows on Today, in an account whose email differs from Claude Code's. The command runs during a long task, which finishes normally, and the transcript has no message about a saved exercise. With the website stopped, two exercises are saved, survive a restart, and arrive with their own times once it is back. The report lists what was not tested and why, macOS and Windows included |

---

## Deferred by design

| Task ID | Why it cannot run now |
|---------|----------------------|
| CONN-T003 | Needs the website deployed by the owner, the 401 seen on the live API, and the owner recording one real exercise. The TRD already defers it. |
| CONN-T002 | Not marked as deferred in the TRD. It runs against a clean checkout of the website's main, which has the feature only after the owner has approved and merged CONN-B001, B002, B003, F001 and T001. It can run without a deploy, but not in the run that builds the website part. |

| Task ID | Task | Serves | Dependencies | Why it cannot run now |
|---------|------|--------|--------------|----------------------|
| CONN-T003 | [LIVE] After the owner deploys the website part: check that the live API answers 401, not 404, to `POST /v1/plugin-completions` with a made-up token; then the owner connects and records one real exercise. Add the result to `docs/review/connect-website-test.md` | AC-F4.1, AC-F1.6, D22 | CONN-T002 | Deploying the website, and pushing the plugin, each need the owner's go-ahead. **The plugin version must not reach the `main` branch on GitHub before the 401 is seen**, because people update from there (PRD R5) |

---

## 5. Execution Plan

### 5.1 Phase Overview

| Phase | Repository | Focus | Prerequisites | Parallelizable Sessions |
|-------|------------|-------|---------------|------------------------|
| 1 | Website | Tokens, access, counting once | §1.5 | None: shared files, in the order given |
| 2 | Website | Screens, then the journey test | Phase 1 done | None |
| 3 | Plugin | Facts about Claude Code; rules | Phase 2 done | 3A and 3B |
| 4 | Plugin | The working plugin, then its documents | Phase 3 done | None |
| 5 | Plugin | Real sessions | Phase 4 done | None |

Website phases come first because the plugin has nothing to talk to without them. CONN-P001 needs nothing from the
website; it can be brought forward if the owner wants the Claude Code answers earlier.

### 5.2 Session Details

| Session | Tasks | Agent |
|---------|-------|-------|
| 1A | CONN-B001, CONN-B002, CONN-B003 | @backend-implementer |
| 2A | CONN-F001 | @frontend-implementer |
| 2B | CONN-T001 | @verify-app |
| 3A | CONN-P001 | @verify-app |
| 3B | CONN-B004 | @backend-implementer |
| 4A | CONN-B005, CONN-D001 | @backend-implementer |
| 5A | CONN-T002 | @verify-app |

### 5.3 Critical Path

CONN-B001, CONN-B002, CONN-B003, CONN-F001, CONN-T001, then CONN-B004 (beside CONN-P001), CONN-B005, CONN-D001,
CONN-T002.

---

## 6. Quality Requirements

### 6.1 Testing Requirements

| ID | Type | Target | Source | Scope |
|----|------|--------|--------|-------|
| QO-1 | Unit tests | 80% | `constitution.md` Quality Gates | Website code touched; `hooks/completion.ts`, `hooks/website.ts`, `hooks/schedule.ts`, `hooks/reminder.ts` |
| QO-2 | Integration tests | 70% | `constitution.md` Quality Gates | The website API, against real Postgres and Redis. `hooks/register.tsx` is tested by behaviour: `claude plugin test` reports no coverage figure (OQ-4) |
| QO-3 | End to end | The flows in CONN-T001 and CONN-T002 pass | `constitution.md`, `e2e-required` | Website in a browser; plugin in real sessions |

### 6.2 Code Quality Standards

Strict TypeScript, and a Zod schema on every new route (`stack.md`, `constitution.md`).

### 6.3 Security Requirements

These are objectives already listed, gathered for the reviewer: AC-F1.3, AC-F1.5, AC-F2.1, AC-F2.2, AC-F2.6, AC-F3.2,
AC-F3.3, AC-F3.4, AC-N1 and O1. No secret is added to either repository or to the server's settings.

---

## 7. Risk Assessment

### 7.1 Risks Imported from PRD

| PRD Risk ID | Risk | Technical Mitigation |
|-------------|------|---------------------|
| R1 | Someone else gets the token | It only records (D4), only its hash is stored (D2), it can be revoked (D3), and misuse cannot block the person (D11) |
| R2 | The command comes more than 5 minutes late | The answer says so (§3.7); it also runs during a task (D24) |
| R3 | The person cannot find where to enter the token | The exact step is in the dialog and the README. Claude Code's own text names `/plugin configure <plugin>` [read] |
| R4 | Collision with the uncommitted account-restore work | §1.5 item 1: it lands first |
| R5 | The plugin is published before the website is ready | CONN-T003's 401 check, and nothing reaches `main` before it |
| R6 | An exercise is renamed or removed on the website | Matched by id (D23); a website test names the 13 ids; an unknown one is refused |
| R7 | Counting once drops real completions | One pair each, plugin against website only (D7, D8); existing tests unchanged (O3) |
| R8 | Two cards on Today | §1.6 |

### 7.2 Technical Risks

| ID | Risk | Likelihood | Impact | Mitigation |
|----|------|------------|--------|------------|
| TR1 | Claude reads the command's answer during a task, although it is marked for the person only | Medium | Low | CONN-P001 tries it first; D24 has the replacement ready |
| TR2 | Another plugin on the same computer can see the token as the request is sent | Medium | Medium | CONN-P001 checks. If so, the owner decides; the token can only record |
| TR3 | The owner's other session changes the same website files while this is built | Medium | Medium | One issue at a time from the board, on a branch from an updated `main` |

### 7.3 Contingency Plans

**R4**: stop and ask the owner. Discard neither piece of work.

**R7**: if a real completion is found missing after release, set the pairing window aside by reverting CONN-B003's rule.
The columns can stay. Exercises already paired keep both keys, so they can be found.

---

## 8. Non-Goals (Scope Boundaries)

The following are **explicitly out of scope** per the PRD. Implementation agents MUST reject requests that fall into
these categories.

| PRD ID | Non-Goal | Rationale |
|--------|----------|-----------|
| NG1 | Showing anything from the account in the plugin: totals, history, challenges, or the account's name | Not in the request. The rest of the plugin PRD's NG2 stands |
| NG2 | A Skip button, or a "done" button on the reminder | The request asks for a command |
| NG3 | Choosing the account by the Claude Code email, or requiring the emails to match | The owner ruled this out |
| NG4 | Using the token for anything other than recording a completed exercise | Owner, refine (OQ-4) |
| NG5 | Recording an exercise that was not started from a plugin reminder and timed to the end | Owner, refine (OQ-7) |
| NG6 | Sending a completion the person has not confirmed with `/fitloop-done`. Only a confirmed one is saved and sent later | Owner's request; later sending added by the owner (OQ-10) |
| NG7 | Undoing or deleting a recorded exercise | Not in the request. The website's activity routes have no delete today |
| NG8 | Changing how people sign in to the website, or how the planned desktop widget signs in | Not in the request |

Nothing the PRD asks for has been left out of this plan.

---

## Verification Artifacts

| Skill | Inputs | Why it applies |
|-------|--------|----------------|
| verify-flow-as-built | designed flow: `docs/PRD/connect-website.md` (diagram in 1.5) | The PRD draws a journey from Today, through the token and the timer, to a recorded exercise |
| verify-data-fidelity | screen and source: `docs/TRD/connect-website.md` (§3.1, §3.4: "Connected computers" on /profile, read from GET /v1/plugin-tokens; "Connected apps and services" on /privacy, read from GET /v1/privacy) | Both cards show rows from the API |

Both run against the website checkout, not this repository. The design comparison does not apply: there are no design
frames.

---

## Task Grounding

### CONN-B001
- **Touches:**
  - website:packages/db/prisma/schema.prisma (`model PluginToken`, plus the back-relation on `model User`); a new migration under website:packages/db/prisma/migrations/ with a timestamp after `20261229000000_restorable_deletion`
  - website:packages/db/src/factories/index.ts, website:packages/db/test/schema-shape.spec.ts
  - website:packages/db/src/account/leave.ts, website:packages/db/src/account/leave.spec.ts
  - website:apps/api/src/identity/identity.spec.ts (fake transaction only); new token format and hash file in website:apps/api/src/identity/ [inferred name]
  - new website:packages/contracts/src/plugin.ts; website:packages/contracts/src/index.ts; website:packages/contracts/src/privacy.ts (comment)
  - new website:apps/api/src/plugin/; website:apps/api/src/app.module.ts, website:apps/api/src/app.module.spec.ts
  - website:apps/api/src/privacy/privacy.service.ts
  - website:apps/worker/src/export/collect.ts, website:apps/worker/src/export/pdf.ts, website:apps/worker/src/export/export.spec.ts
  - website:apps/api/test/authorization-matrix/matrix.ts, report.ts and the committed files in report/; website:apps/api/test/route-metadata.spec.ts; new specs under website:apps/api/test/plugin/
- **Reuse:**
  - `defineRoute` (contracts `route.ts`), `@ApiRoute`, `@RouteInput()`, `@CurrentContext()`. website:apps/api/src/privacy/privacy.controller.ts is a minimal example. [read]
  - `leaveSharedSpaces` in website:packages/db/src/account/leave.ts. All three callers already go through it: `closeAccount` (worker `account-close.ts`), `deleteAccount` (worker `account-delete.ts`) and `tryRestore` (`provisioning-resolver.ts`). Add the delete there and nowhere else. [read]
  - `DOMAIN_CLOCK` for `createdAt`; `ApiException(404, ERROR_CODES.notFound, 'Not found')` for another person's id. [read]
- **Replaces:**
  - `integrations: []` in `PrivacyService.get`. Delete the literal and build one `{ type: 'Claude Code', connectedAt }` entry per token. [read]
  - The comment on `Integration` in contracts `privacy.ts` ("None exists in P0, so the list is always empty for now"). Correct it. [read]
- **Follow:**
  - `generateToken` in website:apps/api/src/invites/invite-secrets.ts (`randomBytes(...).toString('base64url')`). D2 uses plain SHA-256, not the HMAC in that file. [read]
  - `DELETE /v1/push/subscriptions/{id}` in contracts `push.ts`: `id: z.string().uuid()`, `response: z.object({})` for "empty". [read]
  - `RestorableDeletion` in schema.prisma for a `// clock` column with no `@default` and `onDelete: Cascade`. [read]
- **Careful:**
  - These existing checks break unless updated in the same change [read]:
    - `LeaveSharedSpacesClient` is a `Pick<>`: add `'pluginToken'`. Add the mock to `fakeTx` in `leave.spec.ts` and to the fake `tx` in `identity.spec.ts` (the one with `pushSubscription: { deleteMany`).
    - `packages/db/test/factories.spec.ts` "exist for every model": add `createPluginToken` and its `PluginToken` map entry.
    - `schema-shape.spec.ts` `CLOCK_WRITTEN`: add `['PluginToken', 'createdAt']`.
    - `export.spec.ts` `prismaWith` fakes each model: add `pluginToken`.
    - `app.module.spec.ts` lists every module in `FEATURE_MODULES`; `route-metadata.spec.ts` lists every OpenAPI path.
    - Matrix: every route needs an entry (DELETE is kind `owned`), and `SECTIONS` in `report.ts` has no `/v1/plugin-tokens` prefix.
  - `collectExport` returns named documents (`'profile.json'` and so on) and `pdf.ts` titles them through `SECTION_TITLES`. Add both. Select `name` and `createdAt` only, never the hash. [read]
  - The privacy claim row `privacy.claim.integrations` cites the PrivacyCenter.spec test 'says there are no integrations when the list is empty'. It stays true for an empty list, and the web screen needs no change (it already draws `{type}, connected {date}`). [read]
  - The matrix spec's export test reads a ZIP although the export is now a PDF, so it is likely red before you start (see findings). [inferred]
  - `leave.ts`, its spec, the 20261229 migration and `test/identity/account-restore.spec.ts` are uncommitted or untracked owner work; `schema.prisma`, `matrix.ts`, `app.module.spec.ts` and `identity.spec.ts` carry uncommitted edits. TRD 1.5 item 1 must be done first. [ran, `git status`]
  - Collisions: with CONN-B002 (`plugin.ts`, contracts `index.ts`, `apps/api/src/plugin/`, `apps/api/src/identity/`, `matrix.ts`, `report.ts`, `route-metadata.spec.ts`) and with CONN-B003 (`schema.prisma`). The declared order serializes them.

### CONN-B002
- **Touches:**
  - website:packages/contracts/src/route.ts (`AuthLevel`), website:packages/contracts/src/plugin.ts (completion contract and the `completion_too_old` code)
  - website:apps/api/src/common/identity.ts, access.guard.ts, rate-limit.ts; their specs access.guard.spec.ts, rate-limit.spec.ts, access-rules.spec.ts, identity-decorators.spec.ts
  - website:apps/api/src/identity/identity.module.ts, provisioning-resolver.ts, identity.spec.ts; new token resolver in website:apps/api/src/identity/ [inferred name]
  - website:apps/api/test/support/test-identity.ts
  - website:apps/api/src/plugin/ (completion route)
  - website:apps/api/src/activity-events/activity-events.module.ts, activity-events.service.ts, activity-events.service.spec.ts
  - website:apps/api/test/authorization-matrix/matrix.ts, authorization-matrix.spec.ts, report.ts and report/; website:apps/api/test/route-metadata.spec.ts; new specs under website:apps/api/test/plugin/
  - website:docs/TRD/fitloop-v2.md (section 3.1, "API platform")
- **Reuse:**
  - `ActivityEventsService.record`: the user lock (`lockUser`), replay, catalogue check, completion hooks (challenge scoring) and `activity_completed` analytics. Do not write a second completion path; it is the only `activityEvent.create` in the API and worker. [read]
  - `bearerToken(req)` in `common/identity.ts`; `activeAccountWhere` from `@fitloop/db` (`findFirst({ where: { id, user: activeAccountWhere } })`); `requestHash` and `IdempotencyKey`. [read]
  - `validationFailed([...])` and `IDEMPOTENCY_KEY_REUSE` already give the 400 and 422 answers of section 3.3. [read]
- **Replaces:** the `IDENTITY_RESOLVER` factory in `identity.module.ts` that returns `ProvisioningIdentityResolver` directly. It returns the chooser instead; leave no second binding. [read]
- **Follow:** `ActivityEventsController.record` (`@Headers(IDEMPOTENCY_KEY_HEADER)`). `tokenNamesSubject` in website:apps/api/test/support/access-stubs.ts with `createTestApp({ identity: 'production' })`, as the matrix spec does. [read]
- **Careful:**
  - `AccessGuard.canActivate` throws `unauthorized()` for a null caller before reading `auth`. The token check goes after that and before any level admits anyone. If the widget's `public` level lands first, put the token check above its public admission, or section 1.6's "refused on public routes too" is false. [read]
  - A required `credential` breaks every hand-built `CallerIdentity` at typecheck: `HeaderIdentityResolver`, and the `caller`/`resolve` fixtures in `access.guard.spec.ts`, `access-rules.spec.ts`, `rate-limit.spec.ts`, `identity-decorators.spec.ts`. `identity.spec.ts` compares the resolved caller with `toEqual({ authSubject, context })`, so add `credential: 'session'` there. [read]
  - `ApiThrottlerGuard.getTracker` returns `user:${userId}` and runs before the access guard. Give token callers their own prefix (D11), so requests refused with 404 also count against the token's bucket. [read]
  - `ActivityEventsModule` has no `exports`. Export `ActivityEventsService` and import the module; do not provide a second instance. [read]
  - Order inside `record`: replay first, then the 24-hour refusal, then `clampOccurredAt`, or a retry of an already recorded exercise gets 422. Validate the raw key, then prefix `plugin:`. See the D9 finding: website clients can also send that prefix. [read]
  - The handler must return `{ recorded: true }`. Returning the `ActivityEvent` fails the response schema (500). Nest answers POST with 201, which D21's "2xx" covers. [inferred]
  - Validate the token's shape (`flp_`, 32 hex, 43 base64url) before querying, so a malformed id is anonymous and not a database error. The secret may contain `_`, so do not split on every `_`. Compare hashes with `timingSafeEqual`. [inferred]
  - With no Supabase settings the factory returns `AnonymousIdentityResolver`, and `createTestApp` by default overrides `IDENTITY_RESOLVER` with the header resolver. Token tests need `identity: 'production'` and an `IDENTITY_VERIFIER` override. [read]
  - Matrix spec: `has no unauthenticated /v1 route` allows only `['user','org_admin','operator']`, and `gives each entry the access kind its route level implies` maps unknown kinds to `user`. Add a `plugin` kind to `Kind`, `EXPECTATIONS` (anonymous 401, every signed-in role 404), `entitledRoles` (which otherwise falls through to `['operator']`) and both tests. [read]
  - A walk over every route with one token can exceed 120 requests a minute as routes are added; clear the counters between calls, as the matrix `send` does. [read]
  - All 13 ids of Appendix B are in website:packages/db/seed/activities.v1.json. [ran]
  - `access.guard.spec.ts`, `matrix.ts`, `identity.spec.ts`, `provisioning-resolver.ts`, `identity.module.ts`, `rate-limit.ts` and `fitloop-v2.md` carry uncommitted owner edits. [ran]
  - Collisions: CONN-B001 (contracts `plugin.ts`, `plugin/`, `identity/`, `matrix.ts`, `report.ts`, `route-metadata.spec.ts`) and CONN-B003 (`activity-events.service.ts` and its spec, `fitloop-v2.md`).

### CONN-B003
- **Touches:**
  - website:packages/db/prisma/schema.prisma (a new enum for the source; `source`, `pairedKey`, `pairedHash` and `@@unique([userId, pairedKey])` on `model ActivityEvent`) and a new migration under website:packages/db/prisma/migrations/
  - website:apps/api/src/activity-events/activity-events.service.ts, activity-events.service.spec.ts
  - new specs under website:apps/api/test/activity-events/
  - website:docs/TRD/fitloop-v2.md (section 3.3, "Delivery ledger, Today and activity events")
- **Reuse:** the `lockUser(tx, userId)` transaction already around `record` (an advisory lock per user), so D8 needs no new lock. `completionHooks.run` and the `activity_completed` record stay inside the "not found" branch only. [read]
- **Replaces:** nothing is removed. The single-key `replay()` is extended to both key columns.
- **Follow:** the existing `@@unique([userId, idempotencyKey])` and the `P2002` to 409 handling around `activityEvent.create`. [read]
- **Careful:**
  - `pairedKey` and `pairedHash` must be nullable (NULL when empty). An empty-string default would break the unique rule on the second row. [inferred]
  - `activity-events.service.spec.ts` fakes `tx.activityEvent.findUnique` for the repeat check, and its rows carry no `idempotencyKey`. Keep that lookup as is and add a second `findUnique` on `userId_pairedKey`; one `OR` query that picks the hash by comparing keys would break the existing replay test. The fake has no `update`. [read]
  - Prisma cannot order by time distance: fetch the candidates within 10 minutes inclusive (`action: 'complete'`, other `source`, `pairedKey: null`) and pick the nearest in code. [inferred]
  - `suggestion_answered` is recorded after the create step (`if (answered && input.action !== 'start')`). It must still run when the request pairs; only `activity_completed` and the hooks are skipped. [read]
  - The website service worker sends keys shaped `push:<action>:<decisionId>:<showing>` through the same method, so the lookup must accept any valid key. [read]
  - `EVENT_SELECT` and `collectExport` name their fields, so the new columns stay out of answers and the export without further change. [read]
  - `schema.prisma` carries uncommitted account-restore edits. [ran]
  - Collisions: `schema.prisma` with CONN-B001; `activity-events.service.ts` and `fitloop-v2.md` with CONN-B002.

### CONN-B004
- **Touches:** `hooks/completion.ts` and `hooks/completion.test.ts` (new), `hooks/website.ts` and `hooks/website.test.ts` (new), `hooks/schedule.ts`, `hooks/schedule.test.ts`, `hooks/reminder.ts`, `hooks/reminder.test.ts`, `scripts/coverage.sh`; `scripts/testing-stand-in.mjs` only if a new matcher is needed
- **Reuse:** `parseSchedule`, `start`, `OFFER_MS` in `hooks/schedule.ts`; `activityAt`, `formatRemaining` (the "01:24 left" text) in `hooks/reminder.ts` [read]. The running or last exercise is `activityAt(schedule.next - 1)` while `exerciseId` is present, as `applyChoice` computes `position` [read]. `crypto.randomUUID()` is a global in hook modules [read d.ts]; pass the id in, to keep `schedule.ts` pure.
- **Follow:** pure rules with `now` passed in, shape-checking parsers that return `undefined` (`parseSchedule`, `asRow`), one `run_cov` line per source file in `scripts/coverage.sh` [read].
- **Careful:**
  - `parseSchedule` rebuilds the object from `countFrom`, `next`, `exerciseMs` only, so `exerciseId` must be added there or every read drops it [read].
  - Make `exerciseId` optional in `start()`'s input and omit the key when absent: `register.tsx` (CONN-B005's file) still calls it without one, and `toEqual` is deep strict [read].
  - `reminder.test.ts:76` does `toEqual(EXPECTED_ACTIVITIES)`; adding ids to `ACTIVITIES` requires adding them there [read]. All 13 Appendix B ids exist in the website seed with matching names and minutes [ran].
  - The coverage script runs tests on plain Node with a stand-in that offers only `toBe`, `toEqual`, `toBeUndefined`, `toBeDefined`, `toBeLessThan`, `toBeGreaterThan`, `toContain` (no `.not`, `toBeNull`, `toThrow`, `test.each`) [read]. `completion.ts` and `website.ts` may only `import type` from `'claude-code'` [inferred].
  - The token's base64url secret can contain `_`: match the whole `flp_<32 hex>_<43 chars>` shape, never `split('_')` [inferred].
  - `claim`, `snooze`, `scheduleOnJoin` and `repairFutureStart` already build objects without extra fields, which gives the cancel behaviour in 3.5 [read]. `scheduleOnJoin` also drops it on a restart after a long closure (see findings).

### CONN-B005
- **Touches:** `.claude-plugin/plugin.json`, `hooks/register.tsx`, `hooks/register.test.ts`; `types/index.d.ts` only if new session state is added
- **Reuse:** in `hooks/register.tsx` [read]: `RuntimeState`, `safeCheck` and the one 5-second `$.clock.every` started in `session.start`, `parseSessionRecord` and `parseFocus` (for "not known to be out of view"), the versioned write `$.store.get(key, { isVersioned: true })` then `set(..., { ifVersion })`, `applyChoice` (where `start()` gets the new id). The 60-second pop-up matches `OFFER_MS`. No new timer, no second store-locking helper.
- **Follow:** every `$` call wrapped so a failure never stops reminders (`safeCheck`, `safeSaveInterval`, `safeMarkSessionClosed`) [read]; the fake store and `setupHarness` in `register.test.ts` [read].
- **Careful:**
  - `performCheck` returns early on: no surfaces, no schedule, a clock repair, and `candidate === undefined` (most ticks). Finishing and sending placed after these never run. Finishing must also come before the claim write, which drops `exerciseId` [read].
  - Do not await the 10-second send while `state.inFlight` is set, or reminder checks and the heartbeat wait behind it; use a separate flag [inferred].
  - Module variables reset on a plugin reload (the comment above `ROW`) [read], so a `loadedAt` kept there moves on reload and an exercise ending across a reload is missed [inferred].
  - Catch a rejected `$.command.register` (name taken) and spell the name as a literal so `plugin validate` can read it [read reference.md]. Register with `immediate: true` [read].
  - `$` calls do not count against a hook's time budget, but `$.clock` waits do (`HookBudget`) [read]; use `timeoutMs` on `$.http.fetch`, plus `redirect: 'manual'`.
  - `register.test.ts:644` asserts the exact schedule after Start and will need `exerciseId` (see findings). In the test kit nothing sits beneath the test's hooks, so add `command.register` and `http.fetch` stubs; `setLoseScheduleClaims` only loses writes to `schedule`, so extend it for `exercises` [read].
  - `register(on, options)` receives the sensitive value as `options.website_token`; tests pass it with `test(name, { options }, ...)` [read d.ts].
  - The 0.3.0 version must not reach `main` on GitHub before CONN-T003 sees the 401; `README.md` statements this makes false are CONN-D001's.

### CONN-D001
- **Touches:** `README.md`, `docs/PRD/exercise-reminder-plugin.md`, `docs/TRD/exercise-reminder-plugin.md`
- **Reuse:**
  - The README sections that already exist: "## Install" (terminal, shell, desktop app), "## Updating", "## Removing" (`claude plugin uninstall fitloop@fitloop`) and "## Limits to know". Extend these rather than add parallel ones. [read]
  - Quote the message texts from TRD §3.7 word for word. [read]
  - `.trd-state/connect-website/platform-notes.md` is where CONN-P001 records what it saw. It did not exist at grounding time. [ran]
- **Replaces:**
  - `README.md` "## Start or Snooze": the sentence "FitLoop keeps no record of whether you did the exercise." (line 23). Delete or correct it. [read]
  - `README.md` "## Limits to know": the whole "**Standalone.** FitLoop connects to no account, API, or database. ... and FitLoop itself never visits it." bullet (line 105). Replace it. The part about the reminder's link opening only on a click stays true. [read]
  - Older documents get a "replaced by" note, not a deletion:
    - PRD: NG2 and NG3 rows (lines 93-94). [read]
    - TRD: "this plugin has no server and no connection to the product" (line 115, beside D4). [read]
    - TRD §1.4: "The plugin itself makes no network request" (line 135). [read]
    - TRD §6.3 "Security Requirements": "handles no credentials ... and makes no network request" (lines 629-630). [read]
    - TRD: NG2 and NG3 rows (lines 669-670). [read]
- **Follow:** how these two documents recorded their last replacement: a row in "## Changelog" plus a note inside the affected row (NG3: "Start and Snooze were excluded here until the owner asked for them on 2026-12-30 (F7)"). [read]
- **Careful:**
  - Install step 3 says the settings screen asks for the interval ("keep the default `45`"). A new `userConfig` field is also asked at install [read: earlier `platform-notes.md`, from the bundled docs], so that step probably needs to say the token can be left empty. [inferred] Check what the P001 notes say.
  - README line 60 says `/plugin` does not run in the desktop app. [read] `claude plugin configure <plugin>` only shows options or reads JSON from stdin (`--values-stdin`). [ran: `--help`] Do not tell people to put the token on a shell command line. A terminal session at user scope also serves desktop sessions (line 65). [read]
  - "## Updating" already asks for a restart and warns about version 0.1.0 (line 91). Add the 0.2.0 case from §3.5 there: such an exercise cannot be recorded. [read]
  - Uninstalling is not revoking. No task makes uninstall revoke the token, so say that disconnecting is done on the website. [inferred]
  - `marketplace.json` uses `"source": "./"` [read], so this README is what installers get once it reaches `main`. The CONN-T003 publishing gate covers it too.

### CONN-F001
- **Touches:**
  - new website:apps/web/src/features/connect/ (Today card and dialog, Connected computers list, their specs)
  - website:apps/web/src/features/today/TodayScreen.tsx
  - website:apps/web/src/features/profile/ProfileScreen.tsx, ProfileScreen.spec.tsx
  - new website:apps/web/messages/en-US/connect.json and website:apps/web/src/i18n/namespaces.ts [inferred: `today.json` plus `profile.json` would also work]
  - website:docs/privacy-claims.md
- **Reuse:**
  - `Modal`, `Button`, `TextField`, `ErrorBanner`, `Skeleton`, `EmptyState` from `@fitloop/ui`; `ConfirmPanel` in website:apps/web/src/features/profile/ConfirmPanel.tsx; `useLoad` in features/move/useLoad.ts; `formatDate` in lib/format.ts; `ROUTES.profile`. [read]
  - `getApi().call(contract, input)` is the only way to the API; no hand-written `fetch`. [read]
- **Follow:**
  - `copy()` in website:apps/web/src/features/teams/InviteForm.tsx (guards `navigator.clipboard`), and its shown-once promise, `admin.json` `privacy.claim.inviteShownOnce`. [read]
  - `Section` in ProfileScreen.tsx: it is not exported, so render the list inside it there, with an id such as `profile-computers`, and link the dialog to `/profile#<id>`. [read]
- **Careful:**
  - The jump to a `#` anchor runs only when the profile load is `ready`, and only for an `h2[tabindex="-1"]`, which `Section` gives. Place the card outside the `profile && (...)` branch so it shows when the profile fails. [read]
  - `serve()` in `ProfileScreen.spec.tsx` throws `'unexpected call'` for any route but three. Answer the token list there, or the new card renders an error banner and a second "Try again" in those tests. [read]
  - On Today, render the card outside the `data ?` branch (D12), hidden below `md`. `Modal` returns null when closed but the parent keeps its state, so clear the token in `onClose`. A backdrop click also closes it. [read]
  - `privacy-claims.spec.ts` fails for any `privacy.claim` string without a row, or a row citing a spec file or test name that does not exist. Copy the names of the CONN-B001 and CONN-B002 tests exactly. [read]
  - `namespaces.spec.ts` requires every catalog file to be registered, `catalog-safety.spec.ts` scans every catalog, and `design-rules.spec.ts` rejects hard-coded colours. [read]
  - `docs/privacy-claims.md` and `profile.json` carry uncommitted account-restore edits. [ran]
  - No file is shared with another CONN task. Outside this plan, the unbuilt widget task WDGT-F005 also edits `TodayScreen.tsx` (section 1.6). [read, widget TRD]

### CONN-P001
- **Touches:** `.trd-state/connect-website/platform-notes.md` (new), evidence under `.trd-state/connect-website/evidence/live/CONN-P001/`. The throwaway plugin goes in the scratchpad, not in the repository.
- **Reuse:** facts already recorded in `.trd-state/exercise-reminder-plugin/platform-notes.md` (read from docs, not run) [read]; its type-file path is from an older bundle folder, so use `.../f5740c64b790d2d29820e67cfa9c2c22/plugin-authoring/types/claude-code.d.ts` [ran]. Installed Claude Code is 2.1.358 [ran]. `claude plugin configure <plugin> --values-stdin` saves option values without the dialog [ran `--help`]; the "hidden while typed" check still needs the interactive `/plugin configure`.
- **Follow:** the earlier live runs: 80-column terminal, scratch directory, `CLAUDE*` variables unset, `--plugin-dir` (`docs/review/exercise-reminder-plugin-test.md`) [read].
- **Careful:**
  - Type file, to confirm live: `isTextDisplayOnly` says "a panel answered mid-turn keeps its text in requests", so D24's fallback may well apply [read]. `CommandSpec.immediate: true` is the run-at-once flag [read]. `$.http.fetch` takes `redirect: 'manual'` and `timeoutMs` (default 30 s) [read]. A hook on `http.fetch` can read url and headers; the `[redacted]` wording is about engine requests [read], so test the second-plugin case.
  - Also check whether a reload in an already-open session reads the newly saved token or the old one: D20 depends on it [inferred].
  - The Could Not Verify table also asks whether `fitloop@fitloop` is the name to give `/plugin configure`; a throwaway plugin under another name cannot show that [inferred].
  - The website dialog (CONN-F001) states these steps before this task runs. TRD 5.1 allows bringing this task forward.
  - A fresh settings folder is not signed in (see findings). Never change the owner's `~/.claude` settings without restoring them.

### CONN-T001
- **Touches:** `website:e2e/flows/connect-website.spec.ts` (new; screenshots to `website:.trd-state/connect-website/evidence/live/CONN-T001/`)
- **Reuse:** from `website:e2e/fixtures/index.ts` [read]: `test`, `expect`, `createUser`, `onboard`, `grantConsents`, `signIn`, `installClock`, `runActivityTimerPastHalfway`, `apiUrl`, `db`, `noHorizontalOverflow`, `expectReadable`, `WEB_URL`. Take `IDEMPOTENCY_KEY_HEADER` and `getToday` from `@fitloop/contracts`, as `flows/flow-a.spec.ts` imports them [read]. Do not write a new sign-up, sign-in or stack starter.
- **Follow:** `website:e2e/flows/move-live-suggestion.spec.ts` for the suggestion journey (Start, timer, `Complete`, status `Completed. Nicely done.`, decision status `completed`) [read]. `flows/privacy-redesign.spec.ts` for the `EVIDENCE` folder constant and branching on `page.viewportSize()!.width < 768` [read].
- **Careful:**
  - Make the plugin's request with a plain `fetch` to `${apiUrl()}/v1/plugin-completions`, with the headers and body of TRD 3.6, not through the web app's client [inferred].
  - Order matters. The suggestion must exist **before** the plugin completion: the recommender leaves out an activity completed this workday (`completedToday`, `activitySameDay` in `website:packages/recommender/src/engine.ts`) [read]. So open Today with `movement_suggestions` granted, read the suggested activity's id, then send that id, then complete the suggestion [inferred]. Whether the open suggestion stays on screen after the plugin completion was not run.
  - Today's total is the "Movement today" module in minutes (`TodayModules.tsx`; `today.service.ts` sums `action: 'complete'` rows) [read].
  - Widths: every test runs at `phone-360`; only tests tagged `@layout` also run at 768 and 1280 (`playwright.config.ts`) [read].
  - Call `installClock` before the activity screen loads (`fixtures/timer.ts`) [read]. The web stamps `occurredAt` from the browser clock (`ActivityActions.tsx`) [read], which is then ahead of the server.
  - Copying to the clipboard needs `context.grantPermissions(['clipboard-read','clipboard-write'])` in Chromium [inferred].
  - The run migrates and seeds the local database, builds the web app and needs ports 3000 and 4000 free (`e2e/README.md`) [read]. `e2e/fixtures/env.ts` has an uncommitted change that requires `ACCOUNT_RESTORE_KEY` in `.env`; it belongs to the account-restore work that must land first [ran `git diff`].
  - Existing Profile and Privacy layout specs must still pass (`privacy-redesign.spec.ts` asserts the "Connected apps and services" card's position) [read].

### CONN-T002
- **Touches:** `docs/review/connect-website-test.md` (new), `.trd-state/connect-website/evidence/live/CONN-T002/` (new), `.trd-state/connect-website/evidence/live-manifest.jsonl` (new)
- **Reuse:**
  - `docs/review/exercise-reminder-plugin-test.md` for the report's shape: key findings, seen live with evidence, automated only, not tested with reasons. [read]
  - The earlier run 3 installed this folder as a local marketplace, giving `fitloop@fitloop`, and then restored `settings.json` byte for byte. [read: that report] Install the temporary copy the same way so that the README's `/plugin configure fitloop@fitloop` step applies as written. A `--plugin-dir` load is keyed `fitloop` or `fitloop@inline`. [read: `claude-code.d.ts`, `PluginOptions` comment]
  - `website:e2e/fixtures/users.ts`: `createUser`, `createOnboardedUser`, `signIn`, `connectUser`. Do not write new account setup. [read: export lines]
  - Database set-up is the `db:migrate` then `db:seed` scripts, as `website:e2e/fixtures/stack.ts` runs them. [read]
- **Follow:** the manifest line format in `.trd-state/exercise-reminder-plugin/evidence/live-manifest.jsonl`: `ts`, `task`, `artifact`, `shows`, `environment`, `covers[{path, sha256}]`. [read]
- **Careful:**
  - The website work must be on the checkout being run. `main` today has neither it nor the account-restore code it builds on. [ran] Stop and report if the token routes are absent.
  - Make the clean checkout with `git clone` into a scratch folder. `git worktree add` writes into the owner's repository. [inferred]
  - Services are shared with the owner's stack:
    - Compose project `fitloop` is running from the owner's compose file (Postgres on 127.0.0.1:55432, Redis 6379, SeaweedFS 8333), and local Supabase `project_id` is also `fitloop`. [ran/read]
    - Do not run `pnpm dev` (it runs `docker compose up`), `docker compose up` or `supabase start` from the clone.
    - Use a separate database in the running Postgres and a separate Redis index. [inferred]
    - Start the apps singly: `pnpm --filter @fitloop/api dev` and the web package's `dev`. [read: package scripts]
    - Ports 3000 and 4000 were free at grounding time. [ran]
  - A fresh clone needs: `pnpm install`; `.env` from `.env.example` with the right Postgres port; `pnpm dev:env` for the Supabase keys; `apps/web/.env.local`; and `pnpm --filter @fitloop/db generate` (the generated client is git-ignored). [read]
  - In the temporary plugin copy, change only the D22 constant, to `http://localhost:4000` (the API's default port). [read: `.env.example`]
  - Run Claude Code with a separate `CLAUDE_CONFIG_DIR`. Search credential files by match count and never print their contents. [inferred]
  - No token, credential or owner email may reach the evidence: screen captures, Playwright traces or screenshots of the dialog, or logs. This repository's `.trd-state` evidence is committed [ran: `git ls-files`], and the repository is what people install.
  - CONN-T003 appends to the same report file, so it runs after this task.

### CONN-T003
- **Touches:** `docs/review/connect-website-test.md` (append), `.trd-state/connect-website/evidence/live/CONN-T003/` (new), `.trd-state/connect-website/evidence/live-manifest.jsonl`
- **Reuse:**
  - Deployment is the owner's manual procedure in `website:deploy/README.md`: copy the built images over, set `FITLOOP_VERSION`, then `fl up -d --wait`. Database changes run first. [read] Do not script a second one.
  - `fitloop-api.whitenapp.cloud` proxies to the API on port 3101 (`website:deploy/nginx/fitloop-staging.conf`). [read] This matches D22's address.
  - The report created by CONN-T002.
- **Follow:** the same manifest line format as CONN-T002.
- **Careful:**
  - Merging the website to `main` does not deploy it: `ci.yml` has no deploy job. [read] `website:deploy/` was not yet on `main` at grounding time. [ran]
  - The 401 and 404 distinction:
    - `AccessGuard.canActivate` throws 401 when `caller === null`, and only for a route that exists. [read] A site without the route should therefore answer 404. [inferred]
    - Use a made-up token with the real shape (`flp_` + 32 hex + `_` + 43 base64url), so the request reaches the table lookup and a missing migration shows as an error rather than 401. [inferred]
    - Never send a real token from the loop.
  - Order: see the 401; then the plugin change is merged to `main` with the owner's go-ahead (`origin/main` holds version 0.2.0 today [ran]); then the owner updates the plugin, connects and records.
  - The address is staging: test data only, and sign-up mail reaches only the Supabase project's team. [read: `deploy/README.md`] The real record is made by the owner, not by the loop (staging is read-only for the loop in `verification.md`).
  - Do not put the owner's token, email or account id in the report.

---

## Open Questions

| ID | Question | What I assumed | Why it matters | If I'm wrong |
|----|----------|----------------|----------------|--------------|
| OQ-1 | At a short interval, one exercise can be finished while the next timer is already running. Which wins? | The finished one is recorded, if it is within its 5 minutes. The PRD's AC-F4.2 says "the one whose timer finished most recently"; AC-F4.4 says nothing is recorded while a timer runs | At the default 45 minutes this cannot happen | The command answers "still running" and the first exercise is lost |
| OQ-2 | If the window where Start was pressed is closed, but another Claude Code window stays open, has the timer finished? | Yes: any window that was open before the end is enough (PRD OQ-15 only says "an open session") | It decides whether that exercise can be recorded | Only the starting window counts, and more exercises are lost |
| OQ-3 | Should an exercise recorded by the plugin and by the desktop widget within 10 minutes also count once? | Yes. The widget uses the website's own route, so this follows by itself | The owner's answer named only plugin and website, before the widget exists | The widget's completions need their own `source` value |
| OQ-4 | Is testing `hooks/register.tsx` by behaviour, without a coverage figure, acceptable? | Yes, as the earlier plugin plan does. The owner has not confirmed it there either (its TOQ-6) | `constitution.md` asks for 70% integration coverage and Claude Code offers no way to measure it here | A way to measure it has to be built |
| OQ-5 | Will the website's address change? The server's notes call today's address staging, with test data only | No. The plugin uses today's address | A change needs a new plugin version, and everyone must update | People's exercises are saved for 24 hours, then dropped, until they update |

---

## Could Not Verify

| Claim | How I'd check it |
|-------|------------------|
| The token is hidden while typed in `/plugin configure`, and `fitloop@fitloop` is the name to give it | CONN-P001 |
| A command registered to run at once does not disturb a running task | CONN-P001 |
| Text marked for the person only stays out of Claude's requests during a task. The type file says so for commands run between tasks and is unclear for this case | CONN-P001 |
| The plugin can send from its background check, and an unreachable website makes the call fail rather than hang | CONN-P001 |
| Other plugins and the debug log cannot see the token. The type file promises this only for Claude Code's own requests | CONN-P001 |
| On macOS the token goes to the Keychain | Repeat the check on a Mac |
| The live website will answer 404 to the new route until it is deployed, and 401 after | CONN-T003 |
| The pages the desktop widget's plan describes will still be as read here | Read it again when CONN-F001 starts; it is being edited |

---

## Appendices

### Appendix A: New and changed files

```
Plugin (this repository)
├── .claude-plugin/plugin.json      setting, version 0.3.0
├── hooks/completion.ts             new, with its test
├── hooks/website.ts                new, with its test
├── hooks/schedule.ts               exerciseId
├── hooks/reminder.ts               website ids
├── hooks/register.tsx              command, sending, messages
├── scripts/coverage.sh             the two new files
└── README.md

Website (Kapilbindal1/fitloop)
├── packages/contracts/src/plugin.ts            new
├── packages/contracts/src/route.ts             the plugin level
├── packages/db/prisma/                         two migrations
├── packages/db/src/account/leave.ts            tokens deleted
├── apps/api/src/plugin/                        new
├── apps/api/src/identity/                      token resolver
├── apps/api/src/common/                        access check, identity type, request count
├── apps/api/src/activity-events/               counting once
├── apps/api/src/privacy/privacy.service.ts     connected computers
├── apps/worker/src/export/                     connected computers
├── apps/web/src/features/connect/              new
├── e2e/flows/                                  one new flow
└── docs/privacy-claims.md                      three rows
```

### Appendix B: The 13 exercises and their website ids

Read in website:packages/db/seed/activities.v1.json on 2026-12-30.

| Plugin exercise | Minutes | Website id |
|-----------------|---------|------------|
| Seated shoulder rolls | 2 | `desk-shoulder-rolls-2` |
| Standing calf raises | 5 | `desk-calf-raises-5` |
| Seated side stretch | 2 | `stretch-seated-side-2` |
| Hallway loop | 5 | `walk-hallway-loop-5` |
| Doorway chest opener | 2 | `stretch-standing-chest-2` |
| Seated ankle and foot routine | 5 | `desk-ankle-circles-5` |
| Walk for a glass of water | 2 | `walk-water-break-2` |
| Seated hip and back stretch | 5 | `stretch-seated-hips-5` |
| Standing side reach | 2 | `desk-standing-reach-2` |
| Seated step-and-swing | 5 | `walk-seated-steps-5` |
| Stand and shake out | 2 | `reset-standing-shake-2` |
| Standing leg stretch | 5 | `stretch-standing-legs-5` |
| Seated marching | 2 | `walk-seated-march-2` |
