# PRD: Connect the FitLoop plugin to the FitLoop website

**Version**: 1.1.1
**Status**: Draft. This is the plan the owner asked to see first; nothing is built from it until the owner says so
**Created**: 2026-12-30
**Last Updated**: 2026-12-30
**Author**: @product-manager
**Stakeholders**: FitLoop owner
**Checked against the conversation**: 2026-12-30, by a session-fidelity pass; no contradictions, weakenings or omissions (version 1.0.0). Not yet audited (`/audit-prd`)

**Inputs, in order of authority**

1. The owner's answers during `/refine-prd`, 2026-12-30 (section 8), then the owner's request of the same day, verbatim in
   `docs/PRD/connect-website.brief.md`. Where they differ, the later answers win.
2. The project rules in `.claude/rules/constitution.md` and `process.md`.
3. The code of both repositories, read on 2026-12-30. Appendix A lists what was found and where. "Website:" paths are
   in `Kapilbindal1/fitloop`; all others are in this repository.
4. Earlier FitLoop documents, for decisions and rejections only.

**How to read the tags.** `[Owner]` is the owner's words. `[Owner, refine]` is an answer given during `/refine-prd`. `[Rule]` is the constitution. `[Derived]` follows from the
request, with the reason given. `[Assumed OQ-n]` is a choice the owner has not confirmed; the open question with that
number explains it.

---

## Changelog

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-30 | Initial PRD | @product-manager |
| 1.1.0 | 2026-12-30 | Owner's answers from `/refine-prd` to OQ-1 to OQ-12. **Changed**: one token per computer (AC-F1.4); the button is on the Today page, wide screens only (AC-F1.2); `/fitloop-done` works only after the exercise timer has finished, and for 5 minutes after it (AC-F4.2, AC-F4.4); the time saved is when the timer finished (AC-F4.7); an unsent exercise is saved and sent later (AC-F4.9, NG6, AC-F3.6). **Added**: list of connected computers on Profile (AC-F2.7, AC-F2.8); saved exercises are sent within 24 hours or dropped (AC-F4.11, AC-F4.12); the same exercise from plugin and website within 10 minutes counts once (AC-F5.7, AC-F5.8); R7, R8; OQ-13 to OQ-15. **Removed**: the assumption that Start is optional | Owner, `/refine-prd` |
| 1.1.1 | 2026-12-30 | Facts settled by a test with a throwaway plugin and a fake token (Appendix A, "Saving a token"): a token can be entered and replaced after installation, so R3 is lowered; the Linux credential file is **not** encrypted. No requirement changed | `/create-trd` |

---

## 1. Product Summary

### 1.1 Problem Statement

The plugin reminds the owner to exercise, but an exercise done from a reminder never reaches their FitLoop account.
The plugin has no link to the website and keeps no record of what was done.

### 1.2 Proposed Solution

- On the website's Today page, a signed-in person presses **Connect Claude Code** and gets a personal token for that
  computer. The Profile page lists their connected computers, and each can be revoked.
- The plugin saves that token safely on their computer.
- They press Start on a reminder and the 2- or 5-minute timer runs. Once it has finished, they have 5 minutes to run
  `/fitloop-done`. The exercise is marked completed in the account that owns the token.
- If the website can't be reached, the plugin keeps the exercise and sends it later, for up to 24 hours.

A reminder or a finished timer on its own never counts, and the same exercise is never recorded twice.

### 1.3 Value Proposition

Exercise done while working in Claude Code counts in the person's FitLoop account, without opening the website.

### 1.4 What changes from the current plugin

The plugin's PRD (`docs/PRD/exercise-reminder-plugin.md`) ruled out two things that this request now asks for:

| Earlier decision | Now | Still ruled out |
|---|---|---|
| NG2: no connection to the web app | The plugin connects, only to record a completed exercise | Reading account data or showing challenges in the plugin |
| NG3: no "done", and no record of whether the exercise was done | `/fitloop-done` records it | A Skip button; a "done" button on the reminder |

The plugin's TRD repeats both decisions, and says the plugin handles no credentials and makes no network request
(sections 6.3 and the integration table). This request replaces those statements too.

### 1.5 Solution Architecture

```mermaid
sequenceDiagram
    actor P as Person
    participant W as FitLoop website
    participant C as FitLoop plugin
    P->>W: Sign in, press Connect Claude Code
    W-->>P: Personal token
    P->>C: Enter the token
    C->>C: Save it in Claude Code's credential storage
    C-->>P: Exercise reminder (nothing is sent)
    P->>C: Start; the timer runs and finishes (nothing is sent)
    P->>C: /fitloop-done, within 5 minutes
    C->>W: Completed exercise, with the token
    W->>W: Record it once, in the token owner's account
    W-->>C: Recorded
    C-->>P: Names the exercise that was recorded
    Note over C,W: If the website can't be reached, the plugin<br/>saves the exercise and sends it later (24 hours at most)
```

---

## 2. User Analysis

| User | Need |
|------|------|
| A person with a FitLoop account who uses the plugin | Exercise done from a reminder counts in their account |
| A person whose Claude Code email differs from their FitLoop email | It still goes to the right account |
| A person using the plugin without an account | Reminders keep working as they do today |

The request describes no other users, so there are no personas. The flow is the diagram in 1.5.

---

## 3. Goals and Non-Goals

### 3.1 Goals

| ID | Goal | How we know | Priority |
|----|------|-------------|----------|
| G1 | A person can connect the plugin to their own account, and end that connection | F1 and F2 criteria pass | P0 |
| G2 | The token is kept safely on the person's computer | F3 criteria pass | P0 |
| G3 | A completed exercise reaches the token owner's account | F4 criteria pass | P0 |
| G4 | Only real completions count, each one once | F5 criteria pass | P0 |

### 3.2 Non-Goals (Explicit Scope Exclusions)

| ID | Non-Goal | Rationale |
|----|----------|-----------|
| NG1 | Showing anything from the account in the plugin: totals, history, challenges, or the account's name | Not in the request. The rest of the plugin PRD's NG2 stands |
| NG2 | A Skip button, or a "done" button on the reminder | The request asks for a command. The rest of the plugin PRD's NG3 stands |
| NG3 | Choosing the account by the Claude Code email, or requiring the emails to match | The owner ruled this out |
| NG4 | Using the token for anything other than recording a completed exercise | Owner, refine (OQ-4) |
| NG5 | Recording an exercise that was not started from a plugin reminder and timed to the end | Owner, refine (OQ-7) |
| NG6 | Sending a completion the person has not confirmed with `/fitloop-done`. Only a confirmed one is saved and sent later | Owner's request; later sending added by the owner (OQ-10) |
| NG7 | Undoing or deleting a recorded exercise | Not in the request. The website's activity routes have no delete today |
| NG8 | Changing how people sign in to the website, or how the planned desktop widget signs in | Not in the request; see section 8 |

---

## 4. Feature Requirements

Every feature is P0 because the owner asked for each one and ranked none lower. There are no P1 or P2 features.

### 4.1 P0 - Core Features (Must Have)

#### F1: Connect Claude Code button
**Priority**: P0
**Description**: A signed-in person creates a personal token on the website.

**User Story**: As a FitLoop user, I want to create a token for my account so that my plugin can record exercises in it.

**Acceptance Criteria**:
- [ ] AC-F1.1: A signed-in person sees a button named "Connect Claude Code". Pressing it lets them create a personal token that belongs to the account they are signed in to. `[Owner]`
- [ ] AC-F1.2: The button is on the Today page, on wide screens only. `[Owner, refine]`
- [ ] AC-F1.3: The token is shown once, when it is created, so the person can copy it. FitLoop keeps it only in a form it cannot show again, and the page says so. `[Owner, refine]`
- [ ] AC-F1.4: An account can have several active tokens, one for each computer. The person gives each a name when creating it, such as "Work laptop". `[Owner, refine: one per computer; the name assumed, OQ-13]`
- [ ] AC-F1.5: The token can do one thing: record a completed exercise in its own account. Every other request made with it is refused, including reading activity, meals or the profile, and changing or deleting the account. `[Owner, refine]`
- [ ] AC-F1.6: When the token is shown, the page says how to give it to the plugin. `[Derived: the token is no use until that is done]`

**Dependencies**: The owner's approval of the login and database changes (NFR-3)

#### F2: Revoke
**Priority**: P0
**Description**: The person can see their connected computers and disconnect any of them from the website.

**User Story**: As a FitLoop user, I want to revoke my token so that a lost or shared one stops working.

**Acceptance Criteria**:
- [ ] AC-F2.1: A signed-in person can revoke their own token, and only their own. `[Owner; "only their own" Rule: per-user ownership]`
- [ ] AC-F2.2: Once revoked, a token is refused and records nothing. It never works again. `[Derived: the meaning of revoke]`
- [ ] AC-F2.3: Revoking one token leaves the others working, and the person can create a new one at any time. `[Owner, refine: "one per computer", each revoked separately]`
- [ ] AC-F2.4: Exercises already recorded stay in the account. `[Derived: the request revokes the token, not the history]`
- [ ] AC-F2.5: A token has no expiry date. It works until it is revoked or the account is deleted. `[Owner, refine]`
- [ ] AC-F2.6: A deleted account's tokens are refused, as its sign-in already is, and do not start working again if the account is restored. `[Owner, refine]`
- [ ] AC-F2.7: The Profile page lists the account's active tokens by name, each with its own Revoke button, on every screen size. It never shows the tokens themselves. `[Owner, refine; every screen size derived: a lost laptop may leave only a phone]`
- [ ] AC-F2.8: The Today page's button leads to that list as well as to creating a token. `[Owner, refine]`

**Dependencies**: F1

#### F3: Save the token safely
**Priority**: P0
**Description**: The person gives the token to the plugin once, and the plugin keeps it safely.

**User Story**: As a plugin user, I want my token kept safely on my computer so that I connect once and nobody else can
use it.

**Acceptance Criteria**:
- [ ] AC-F3.1: The person can give the plugin their token, and it is still there after Claude Code restarts. `[Owner; the restart part derived from "save"]`
- [ ] AC-F3.2: The token is kept in Claude Code's own credential storage. It is never written to `settings.json` or to the plugin's ordinary data file. `[Derived: "safely"; accepted by the owner for Linux, refine]`
- [ ] AC-F3.3: The token is hidden while it is entered. It never appears in plugin messages, in the conversation Claude reads, or in the saved transcript. `[Derived: "safely"]`
- [ ] AC-F3.4: The plugin sends the token only to FitLoop. `[Derived: "safely"]`
- [ ] AC-F3.5: The person can replace a saved token with a new one without reinstalling the plugin. `[Derived: revoking makes this necessary]`
- [ ] AC-F3.6: Without a token, reminders, Start and Snooze work exactly as they do today and the plugin contacts nothing. With one, it contacts FitLoop only when `/fitloop-done` is run or while a confirmed exercise is waiting to be sent. `[Derived: the request adds a command; later sending from OQ-10]`
- [ ] AC-F3.7: The README explains how to connect, replace a token and use `/fitloop-done`, including the finished timer and the 5-minute limit. Its two statements that stop being true are corrected: "FitLoop connects to no account, API, or database" and "FitLoop keeps no record of whether you did the exercise". `[Derived; Rule: privacy claims must be true]`

**Dependencies**: F1

#### F4: `/fitloop-done`
**Priority**: P0
**Description**: The person says they did the exercise, and it is marked completed in their account.

**User Story**: As a plugin user, I want to say "done" in Claude Code so that the exercise counts in my FitLoop account.

**Acceptance Criteria**:
- [ ] AC-F4.1: `/fitloop-done` sends the completed exercise to the website, where it is marked completed. `[Owner]`
- [ ] AC-F4.2: The exercise is the one whose timer finished most recently on that computer, in any session. The timer must have reached zero no more than 5 minutes before the command is run. The command takes no exercise name. `[Owner, refine: "Only after the exercise timer is completed", "Within 5 min"; "in any session" derived; closed mid-timer: assumed, OQ-15]`
- [ ] AC-F4.3: The reply names the exercise that was recorded. `[Derived: otherwise a wrong one would go unnoticed]`
- [ ] AC-F4.4: Nothing is recorded, and the reply says why, when the timer is still running (with the time left), when it finished more than 5 minutes ago, or when no exercise was started: the reminder was ignored, snoozed, or none has been shown. `[Owner, refine; the reasons derived]`
- [ ] AC-F4.5: The exercise is recorded in the account that owns the token, even when the Claude Code email is different. `[Owner]`
- [ ] AC-F4.6: It counts as any completion made on the website does: in Today's totals, in completed history, and in open challenges the person has joined and agreed to share with. `[Derived: "mark it completed"; challenges: Owner, refine]`
- [ ] AC-F4.7: The completion time is when the timer finished, also when the exercise is sent later. `[Owner, refine]`
- [ ] AC-F4.8: With no saved token, or one the website refuses, nothing is recorded. The reply says so and points to Connect Claude Code on the website. `[Derived: the person must know it did not count]`
- [ ] AC-F4.9: If the website cannot be reached or does not confirm, the plugin saves the exercise and sends it when the website is reachable again. The reply says it is saved and not yet recorded. `[Owner, refine]`
- [ ] AC-F4.10: The command does not pause or change Claude's task, ask Claude to do anything, or change when the next reminder comes. `[Derived: the plugin PRD's goal G2, and the request changes no timing]`
- [ ] AC-F4.11: A saved exercise survives closing Claude Code. It is sent only while a Claude Code session is open. Several can wait at once, and each keeps its own time. `[Derived: "save it and send later"; a plugin runs only inside a session]`
- [ ] AC-F4.12: A saved exercise not sent within 24 hours of its timer finishing is dropped and never sent, and the person is told which one. `[Owner, refine]`
- [ ] AC-F4.13: A saved exercise is sent only with the token that was in place when the command was run. If that token is revoked or replaced first, the exercise is dropped and the person is told. `[Assumed OQ-14: it must not land in another account]`
- [ ] AC-F4.14: Messages about saved exercises are shown to the person and add nothing to the conversation Claude reads. `[Derived: the plugin PRD's AC-F2.3]`

**Dependencies**: F1, F3, and the website part being live before this plugin version is published

#### F5: Only real completions, once each
**Priority**: P0
**Description**: What counts, and how often.

**User Story**: As a FitLoop user, I want only exercise I really did to count, once, so that my totals are true.

**Acceptance Criteria**:
- [ ] AC-F5.1: A reminder that appears, or closes by itself, records nothing. `[Owner]`
- [ ] AC-F5.2: Pressing Start or Snooze records nothing, and neither does a timer reaching zero. `[Owner, refine: the finished timer allows the command; it does not replace it]`
- [ ] AC-F5.3: Each reminder is recorded at most once. This holds when the command is run again, run in two sessions at the same moment, or when a saved exercise is sent again after the website's reply was lost. `[Owner; the cases derived]`
- [ ] AC-F5.4: Running the command for an exercise already recorded, or already saved to be sent, says so. `[Derived: AC-F5.3 needs an answer the person can understand]`
- [ ] AC-F5.5: Changing to another account's token does not let a recorded reminder be recorded again. `[Derived: it is the same exercise]`
- [ ] AC-F5.6: A snoozed exercise that comes back is a new reminder and can be recorded. `[Derived: Snooze puts the exercise off]`
- [ ] AC-F5.7: When the same exercise is recorded from the plugin and completed on the website by the same person, with the two completion times 10 minutes apart or less, it counts once: in totals, history and challenges. This holds whichever arrives first, and when the plugin's is sent later. `[Owner, refine]`
- [ ] AC-F5.8: In that case both the plugin and the website tell the person the exercise is completed, not that something failed. A website suggestion they completed is still marked completed. `[Derived: they did the exercise]`
- [ ] AC-F5.9: Two different plugin reminders are never merged, and neither are two completions made on the website. `[Derived: the owner's answer covers plugin against website only]`

**Dependencies**: F4

---

## 5. Non-Functional Requirements

| ID | Requirement | Source |
|----|-------------|--------|
| NFR-1 | Exercises recorded through the plugin are as private as those recorded on the website: no employer, organizer or other user can see an individual one | `constitution.md`, principle 4 and Prohibited Pattern 9 |
| NFR-2 | Every privacy or safety promise in the new website text is kept by the code and covered by a test | `constitution.md`, principle 4; website: `docs/privacy-claims.md` |
| NFR-3 | The owner approves the login, authorization and database changes before their code is merged. Website work starts from a GitHub issue | `constitution.md`, Approval Requirements; `process.md`, "Work Comes From the GitHub Board" |
| NFR-4 | New text makes no medical or weight-loss claim and shames no one, including when nothing was recorded | `constitution.md`, Prohibited Patterns 11 and 12 |

No speed, uptime or volume figure was requested, so none is given.

---

## 6. Acceptance Criteria Summary

### Feature Acceptance Criteria

| ID | Feature | Criterion | Verification Method |
|----|---------|-----------|---------------------|
| AC-F1.1 | F1 | Button creates a token for the signed-in account | Integration + E2E |
| AC-F1.2 | F1 | Button is on the Today page, wide screens only | E2E at wide and phone widths |
| AC-F1.3 | F1 | Token shown once, kept only in a form that cannot be shown | Integration + E2E |
| AC-F1.4 | F1 | Several named tokens can be active | Integration + E2E |
| AC-F1.5 | F1 | Token refused everywhere except recording a completion | Integration, over every website API route |
| AC-F1.6 | F1 | Page says how to give the token to the plugin | E2E |
| AC-F2.1 | F2 | Person can revoke their own token only | Integration + E2E |
| AC-F2.2 | F2 | Revoked token records nothing, for good | Integration |
| AC-F2.3 | F2 | Revoking one leaves the others working; new one can be created | Integration + E2E |
| AC-F2.4 | F2 | Recorded exercises stay | Integration |
| AC-F2.5 | F2 | No expiry | Integration with a simulated clock |
| AC-F2.6 | F2 | Deleted account's token refused, and not revived by a restore | Integration |
| AC-F2.7 | F2 | Profile lists tokens by name with Revoke, never the token | Integration + E2E at wide and phone widths |
| AC-F2.8 | F2 | Today button leads to the list | E2E |
| AC-F3.1 | F3 | Token saved and kept across restarts | Real Claude Code session |
| AC-F3.2 | F3 | Token only in credential storage | Real session; search the settings and plugin data files |
| AC-F3.3 | F3 | Token never shown, and never in the conversation or transcript | Real session; search the transcript |
| AC-F3.4 | F3 | Token sent only to FitLoop | Automated test |
| AC-F3.5 | F3 | Token can be replaced without reinstalling | Real session |
| AC-F3.6 | F3 | Reminders unchanged; contact only for a confirmed exercise | Automated test |
| AC-F3.7 | F3 | README explains the feature and holds no untrue statement | Read it |
| AC-F4.1 | F4 | Completed exercise appears on the website | Real session against a running website |
| AC-F4.2 | F4 | Records the exercise whose timer finished in the last 5 minutes | Automated test for all 13 exercises, and just inside and outside 5 minutes |
| AC-F4.3 | F4 | Reply names the exercise | Automated test |
| AC-F4.4 | F4 | Timer running, too late or never started: nothing recorded, reason given | Automated test of each case |
| AC-F4.5 | F4 | Goes to the token's account when the emails differ | Integration + real session |
| AC-F4.6 | F4 | Counts in totals, history and agreed challenges | Integration |
| AC-F4.7 | F4 | Time is when the timer finished | Automated test |
| AC-F4.8 | F4 | Missing or refused token explained | Automated test |
| AC-F4.9 | F4 | Website unreachable: saved, said so, sent later | Automated test + real session |
| AC-F4.10 | F4 | Claude's task and the reminder schedule untouched | Automated test + real session |
| AC-F4.11 | F4 | Saved exercises survive a restart, each with its own time | Automated test + real session |
| AC-F4.12 | F4 | Dropped after 24 hours, and the person is told | Automated test with a simulated clock |
| AC-F4.13 | F4 | Sent only with the token in place at the time | Automated test |
| AC-F4.14 | F4 | Messages stay out of the conversation | Automated test |
| AC-F5.1 | F5 | Reminder alone records nothing | Automated test |
| AC-F5.2 | F5 | Start, Snooze and a finished countdown record nothing | Automated test |
| AC-F5.3 | F5 | At most once per reminder in all three cases | Automated test + integration |
| AC-F5.4 | F5 | Says when already recorded | Automated test |
| AC-F5.5 | F5 | Not recorded again under another token | Automated test |
| AC-F5.6 | F5 | Returned snoozed exercise can be recorded | Automated test |
| AC-F5.7 | F5 | Plugin and website completions within 10 minutes count once, in either order | Integration, just inside and outside 10 minutes |
| AC-F5.8 | F5 | Both sides say completed; suggestion marked completed | Integration + E2E |
| AC-F5.9 | F5 | Plugin reminders never merge with each other, nor website completions | Integration |

### Non-Functional Acceptance Criteria

| ID | Requirement | Criterion | Verification Method |
|----|-------------|-----------|---------------------|
| AC-N1 | NFR-1 | Other users, organizers and admins cannot read an exercise recorded through the plugin | Integration |
| AC-N2 | NFR-2 | Each new promise is listed in `docs/privacy-claims.md` with its test | The website's existing check of that list |
| AC-N3 | NFR-3 | Approval is recorded in the issue before merge | Read the issue |
| AC-N4 | NFR-4 | No new text breaks the rule | Read the full list |

---

## 7. Risk Assessment

| ID | Risk | Likelihood | Impact | Mitigation Strategy |
|----|------|------------|--------|---------------------|
| R1 | Someone else gets the token and records false exercises, which could also count in challenges | Low | Medium | The token can only record (AC-F1.5), is kept in credential storage (F3), and can be revoked (F2) |
| R2 | A real exercise is not counted because the person ran the command more than 5 minutes after the timer finished | Medium | Medium | The reply says why (AC-F4.4) and the README states the limit. The owner chose 5 minutes |
| R3 | The person does not find where to enter or change the token. The hidden setting does not appear in `/config` | Low | Medium | `/plugin configure` and `claude plugin configure` both exist; the second was tested. The website page and README name the exact step (AC-F1.6, AC-F3.7) |
| R4 | This work changes website login and account files that already hold the owner's uncommitted account-restore changes | High | High | Finish and commit that work first, or build in a separate copy. Never overwrite it |
| R5 | The plugin is published before the website part is live, so `/fitloop-done` fails for everyone | Medium | Medium | Publish the website part first and check it on the live site |
| R6 | An exercise is renamed or removed on the website and no longer matches the plugin's list | Low | Medium | All 13 match today. A failed match is reported as not recorded, never recorded as something else |
| R7 | Counting plugin and website completions once changes how the website saves exercises, which every website user depends on. A mistake could drop real completions or challenge scores | Medium | High | Compare only a plugin completion with a website one (AC-F5.9), and keep the website's existing tests passing |
| R8 | The planned desktop widget also puts a button on the Today page, and its plan is being worked on in the same repository | Medium | Low | Agree the placement when the second of the two is built |

### Contingency Plans

**R4**: If the two pieces of work collide, stop and ask the owner. Do not resolve it by discarding either.

---

## 8. Decisions and Rejected Alternatives

| Proposal / Challenge | Verdict | Rationale | Revisit when |
|----------------------|---------|-----------|--------------|
| Choose the account by the Claude Code email | Rejected | The owner asked for the token to decide | Never: it contradicts the request |
| Accept the token as an ordinary website sign-in | Rejected | An ordinary sign-in also reaches meals, the profile and account deletion | The owner wants the plugin to read or change account data |
| Use the desktop widget's sign-in: a short-lived, single-use code, "never a reusable credential" (website: `docs/PRD/desktop-break-widget.md`, AC-F7.4) | Not adopted | That ruling is for the widget. Here the owner asked for a personal token. Neither document changes the other | The owner wants one sign-in method for both |
| Count a finished timer as completed, as the widget will (same PRD, AC-F5.5) | Rejected | The owner wants the timer finished and the command run | The owner wants the plugin and widget to behave the same |
| Keep the token in the plugin's ordinary data file | Rejected | It is a plain file, which is not "safely" | Never, while credential storage is available |
| Give the token by typing it at the Claude Code prompt | Rejected | It could be kept in the saved transcript | Claude Code offers a command whose typed text is not kept |
| One token for the whole account | Rejected | The owner chose one per computer | Never, unless the owner asks |
| Ask the person to run the command again when the website cannot be reached | Rejected | The owner chose to save it and send later | Saved exercises prove unreliable |
| Record the latest reminder whether or not Start was pressed | Rejected | The owner requires a finished timer | The owner finds it too strict |
| Allow the command until another timer finishes, or until the next reminder | Rejected | The owner chose 5 minutes | Exercises are often missed (R2) |
| Send a saved exercise after 24 hours, or accept older times | Rejected | The website would move it to the wrong day; the owner chose to drop it | People are often offline for more than a day |
| Count both when the plugin and the website record the same exercise | Rejected | The owner chose to count one, within 10 minutes | Real sessions are being merged |
| Put the button on the Profile page | Rejected | The owner chose the Today page, with the list on Profile | The Today page becomes crowded (R8) |
| Let the token read totals; make it expire; show it again later | Rejected | The owner chose record-only, no expiry, shown once | A later feature needs to read the account |

### Confirmed grounding — do not re-litigate

The owner's answers during `/refine-prd`, 2026-12-30:

- Tokens: one per computer
- When the command works: "Only after the exercise timer is completed only than we can use /fitloop-done command"
- How long after the timer: "Within 5 min"
- Linux credential file: safe enough
- Website unreachable: save it and send later; after 24 hours, drop it and say so
- Same exercise on the plugin and the website: count only one, within 10 minutes
- Team challenges: count like any other completion
- Time saved: when the timer finished
- Button: Today page, wide screens only; the list of computers and Revoke on the Profile page
- Token: shown once, only records exercises, works until revoked

The owner's words, 2026-12-30:

- "Add a "Connect Claude Code" button on the website that creates a personal token for the logged-in user, with an option to revoke it."
- "Let the plugin save that token safely on the user's computer."
- "Add a /fitloop-done command that sends the completed exercise to the website."
- "Mark it completed in the account that owns the token, even if the Claude Code email is different."
- "Don't count a reminder as completed, and don't record the same one twice."
- "First check how my website handles login and saves exercises, then show me your plan before changing anything."

---

## Open Questions

OQ-1 to OQ-12 were answered by the owner on 2026-12-30 (section 8). These three came out of the answers. Each has a
working default, so none holds up the technical plan.

| ID | Question | What I assumed | Why it matters | If I'm wrong |
|----|----------|----------------|----------------|--------------|
| OQ-13 | How does a person tell their computers apart in the list? | They type a name when creating the token | Without one, they could revoke the wrong computer | The list shows something else, such as the date created |
| OQ-14 | What happens to a saved exercise if its token is revoked or replaced before it is sent? | It is dropped and the person is told | Otherwise it could land in another person's account | Reconnecting to the same account would need a way to prove it is the same one |
| OQ-15 | If Claude Code is closed while the timer runs, has the timer finished? | No. It must reach zero in an open session | It decides whether that exercise can be recorded | The plugin works out from the start time that it has finished |

---

## Could Not Verify

Each of these is **belief, not fact**.

| Claim | How I'd check it |
|-------|------------------|
| A `sensitive` setting is masked while typed in `/plugin configure`, and goes to the Keychain on macOS. Storage on Linux was tested | Enter a test value in a real session; repeat on a Mac |
| Text typed at the prompt is kept in the transcript | Type a marker word, then search the transcript file |
| A plugin can keep sending in the background while the person works, with no effect on Claude | Leave an exercise unsent, bring the website back, and watch a real session |
| `/fitloop-done` can run while Claude is busy without disturbing the task. The type file describes an option for this | Run it during a long task in a real session |
| The live website runs the code that was read | Compare the deployed version with the repository |
| The plugin can reach the live website API from inside Claude Code. From this computer the API answers (`/health` 200, `/v1/me` 401 without sign-in) | Send one request to it from a test plugin |

---

## Appendix A: What the check found

Read on 2026-12-30, in the files named. The website files include the owner's uncommitted changes.

**How the website handles login**

| Finding | Where |
|---|---|
| People sign in through Supabase, and each request carries that sign-in | website: `apps/web/src/lib/api.ts`, `getAccessToken` |
| The API matches the sign-in to one user by its Supabase identity, not by email. Email is used only to restore a deleted account | website: `apps/api/src/identity/provisioning-resolver.ts`, `resolve`, `tryRestore` |
| Deleted accounts are refused on every request | same file, the check on `deletionRequestedAt` and `restorableDeletion` |
| Access levels are `user`, `org_admin` and `operator`. None means "may only record an exercise", so F1 needs a new kind of access | website: `apps/api/src/common/access.guard.ts`, `canActivate` |
| I found no personal token in the API or the database schema. F1 needs somewhere to store one | search of website: `apps/api/src` and `packages/db/prisma/schema.prisma` |
| Group invites already store secrets only as keyed hashes | website: `apps/api/src/invites/invite-secrets.ts`, `hashSecret` |

**How the website saves exercises**

| Finding | Where |
|---|---|
| A completion can already be recorded without a website suggestion, so plugin exercises fit | website: `packages/contracts/src/activity-events.ts`, `ActivityEventRequest` |
| Each request carries a key that is unique per user. The same request sent again returns the first record; the same key with different details, including another time, is refused. Nothing today compares two completions with different keys, so AC-F5.7 is new website behaviour | website: `apps/api/src/activity-events/activity-events.service.ts`, `replay`, `requestHash`; `schema.prisma`, `@@unique([userId, idempotencyKey])` |
| A completion time more than 24 hours old is moved to 24 hours ago, which is why AC-F4.12 drops older ones | same service, `clampOccurredAt` |
| Completions count in Today's totals, and in open challenges only with active consent and current group membership | website: `apps/api/src/today/today.service.ts`; `apps/api/src/challenges/challenge-scoring.hook.ts`, `onCompleted` |

**The plugin**

| Finding | Where |
|---|---|
| All 13 exercises have the same name and length as one on the website, but the plugin holds no website ids | `hooks/reminder.ts`, `ACTIVITIES`; website: `packages/db/seed/activities.v1.json` |
| The plugin remembers only the current schedule. It keeps no record of which timers finished, so F4 and F5 need it to remember that, what was recorded and what is waiting to be sent | `hooks/schedule.ts`, `Schedule` |
| It sends nothing today | `hooks/register.tsx`, `hooks/schedule.ts`, `hooks/reminder.ts`: no HTTP call |

**Saving a token** (tested 2026-12-30, Claude Code 2.1.358 on Linux, throwaway plugin, fake token, separate config folder)

| Finding | How it was seen |
|---|---|
| A plugin installed without a token can be given one afterwards | `claude plugin configure <plugin> --values-stdin` saved it; the install message also names `/plugin configure` |
| The plugin's code can read it, after a restart or reload | The test plugin reported the right length |
| It is stored in `.credentials.json`, readable only by the person's own account (mode 600), and not in `settings.json` | Search for the fake token |
| **It is stored as plain text, not encrypted**, on Linux | The same search found it readable in that file |
| A new value replaces the old one. An empty value does not clear it | Saved a second value, then an empty one |
| A plugin's slash command runs and answers by itself | `claude -p "/probe-done"` returned the plugin's text |

## Appendix B: Related documents

- `docs/PRD/connect-website.brief.md`: the request and the first check
- `docs/PRD/exercise-reminder-plugin.md` and `docs/TRD/exercise-reminder-plugin.md`: the current plugin
- Website: `docs/PRD/fitloop.md` (F5, completions) and `docs/PRD/desktop-break-widget.md` (planned, not built)
