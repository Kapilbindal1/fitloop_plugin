# PRD: FitLoop exercise-reminder plugin for Claude Code

**Version**: 1.3.0
**Status**: Draft
**Created**: 2026-12-29
**Last Updated**: 2026-12-30
**Author**: @product-manager
**Stakeholders**: FitLoop owner
**Checked against the conversation**: 2026-12-29, by a session-fidelity pass; no contradictions, weakenings or omissions (version 1.0.0). Not yet audited (`/audit-prd`)

**Inputs, in order of authority**

1. The owner's answers during `/refine-prd`, 2026-12-29 (see Open Questions), then the owner's request of the same
   day, verbatim in `docs/PRD/exercise-reminder-plugin.brief.md`. Where they differ, the later answers win.
2. The project rules in `.claude/rules/constitution.md`.
3. Claude Code's own plugin documentation, read on 2026-12-29: the public pages at
   `code.claude.com/docs/en/plugins/`, and the reference and type file bundled with version 2.1.358. It
   describes what Claude Code can do; none of it has been tried for this plugin.
4. Earlier FitLoop documents in the product repository, `Kapilbindal1/fitloop`, for decisions and rejections only: `docs/PRD/fitloop.md`,
   `docs/TRD/suggestion-timing.md`, `docs/review/activity-catalog-v1.md`.

**How to read the tags.** `[Owner]` is the owner's words. `[Owner, refine]` is an answer given during `/refine-prd`. `[Rule]` is the constitution. `[Derived]` follows from
the owner's words, with the reason given. `[Assumed OQ-n]` is a choice the owner has not confirmed; the open
question with that number explains it.

---

## Changelog

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-29 | Initial PRD | @product-manager |
| 1.1.0 | 2026-12-29 | Owner's answers from `/refine-prd`. Added: website address; reminders appear only in the session being looked at (AC-F1.4) and wait while the owner is in another app (AC-F1.5, AC-F1.6); reminders stay for 1 minute (AC-F1.7); 5-minute activities. Changed: one countdown shared by all sessions replaces one per session (AC-F1.3); invalid intervals use 45 minutes (AC-F4.4). Still open: the repository (OQ-2). Removed: the risk of duplicate reminders across sessions (old R4), now designed out | Owner, `/refine-prd` |
| 1.1.1 | 2026-12-29 | The owner chose the repository: `Kapilbindal1/fitloop_plugin`, private and empty on this date. OQ-2 answered; F5 and R2 updated | Owner |
| 1.1.2 | 2026-12-29 | The owner asked for all plugin work to happen in `Kapilbindal1/fitloop_plugin`. This document moved there. No requirement changed | Owner |
| 1.2.0 | 2026-12-30 | Start and Snooze added as F7, replacing that part of NG3. AC-F1.6, AC-F1.7 and AC-F3.1 now allow for them | Owner, `/amend` |
| 1.3.0 | 2026-12-30 | Added "replaced by" notes in §1.2, NG2, and NG3 pointing to `docs/PRD/connect-website.md` (recording completed exercises via a personal token and `/fitloop-done`) | CONN-D001 |

---

## 1. Product Summary

### 1.1 Problem Statement

The owner works in Claude Code and wants to be reminded to exercise while doing so, including while Claude is
busy with a task.

### 1.2 Proposed Solution

A Claude Code plugin called FitLoop. Every 45 minutes it shows "It's time for exercise!" with one short activity
and a link to https://fitloop.whitenapp.cloud. It appears in the Claude Code session the owner is looking at. The activity changes each time, the interval can be changed, and the plugin
installs on other computers from GitHub.

It is separate from the FitLoop web app: it uses no FitLoop account, API or data. *(Replaced in part by `docs/PRD/connect-website.md` on 2026-12-30: optionally recording a confirmed exercise to the FitLoop API with a personal token.)*

### 1.3 Value Proposition

The reminder appears where the owner is already looking, and Claude's work carries on untouched.

### 1.4 A limit to know about

A plugin's timers run inside an open Claude Code session (bundled plugin reference, 2.1.358). **When Claude Code
is closed, no reminder appears.**

---

## 2. User Analysis

| User | Need |
|------|------|
| The owner, working in Claude Code | A regular nudge to move that does not disturb Claude's work |
| Anyone installing the plugin on another computer | Steps that work on a computer that has never had the plugin |

The request describes no other users, so there are no personas. The journey is one message, so there is no diagram.

---

## 3. Goals and Non-Goals

### 3.1 Goals

| ID | Goal | How we know | Priority |
|----|------|-------------|----------|
| G1 | The owner is reminded to exercise at a regular interval they control | F1, F3 and F4 criteria pass | P0 |
| G2 | The reminder never disturbs what Claude is doing | F2 criteria pass | P0 |
| G3 | The plugin can be installed on another computer from GitHub | F5 criteria pass | P0 |
| G4 | The owner knows what was tested and what was not | F6 criteria pass | P0 |

### 3.2 Non-Goals (Explicit Scope Exclusions)

| ID | Non-Goal | Rationale |
|----|----------|-----------|
| NG1 | Reminders while Claude Code is closed | A plugin's timers run only inside a session (§1.4). It would need a separate background program, which was not asked for |
| NG2 | Any connection to the FitLoop web app: accounts, API, stored activity, team challenges | Not in the request. *(Replaced in part by `docs/PRD/connect-website.md` on 2026-12-30: recording a completed exercise through a personal token is now in scope; reading account data, totals, history or challenges remains excluded.)* |
| NG3 | Skip or "done" buttons, and any record of whether the exercise was done | Not in the request. Start and Snooze were excluded here until the owner asked for them on 2026-12-30 (F7). *(Replaced in part by `docs/PRD/connect-website.md` on 2026-12-30: recording a finished exercise via `/fitloop-done` is now in scope; Skip and reminder "done" buttons remain excluded.)* |
| NG4 | Quiet hours, work hours or a daily limit on reminders | Not in the request. The web app has quiet hours and a daily cap; see §8 |
| NG5 | Asking Claude to write or choose the activity | Not in the request. The activities are a fixed list |
| NG6 | Listing the plugin in Anthropic's public plugin directory | The owner asked for installation from GitHub |

---

## 4. Feature Requirements

Every feature is P0 because the owner asked for each one and ranked none lower. There are no P1 or P2 features.

### 4.1 P0 - Core Features (Must Have)

#### F1: Timed reminder
**Priority**: P0
**Description**: While a Claude Code session is open, a reminder appears each time the interval passes.

**User Story**: As someone working in Claude Code, I want a regular reminder to exercise so that I don't sit
through the whole day.

**Acceptance Criteria**:
- [ ] AC-F1.1: With the interval never changed, a reminder falls due every 45 minutes while Claude Code is open. `[Owner]`
- [ ] AC-F1.2: Each reminder contains the exact text "It's time for exercise!" and exactly one short activity. `[Owner]`
- [ ] AC-F1.3: All open sessions share one countdown. Opening or restarting a session does not reset it: with 30 of 45 minutes gone, the reminder still comes 15 minutes later. The first ever reminder, and the first after Claude Code has been closed for longer than the interval, comes after one full interval. `[Owner, refine]`
- [ ] AC-F1.4: With several sessions open, each reminder appears once, in the session the owner is looking at, and in no other. `[Owner, refine]`
- [ ] AC-F1.5: If no Claude Code session is in view when a reminder falls due, it waits and appears when the owner returns to one. However many fell due meanwhile, only one appears. `[Owner, refine]`
- [ ] AC-F1.6: After a late reminder, the next comes one full interval after it was shown, unless Start or Snooze was selected (F7). `[Derived: otherwise two could appear back to back]`
- [ ] AC-F1.7: A reminder stays on screen for 1 minute, or until Start or Snooze is selected. `[Owner, refine; amend 2026-12-30]`
- [ ] AC-F1.8: Where Claude Code cannot tell whether its window is in view, the reminder appears on time in the session used most recently. `[Assumed OQ-9]`

**Dependencies**: None

#### F2: Shown during a task, without touching it
**Priority**: P0
**Description**: The reminder is for the person. Claude does not see it or react to it.

**User Story**: As someone waiting on a long task, I want the reminder to appear anyway, and the task to carry on
as if it hadn't.

**Acceptance Criteria**:
- [ ] AC-F2.1: A reminder that falls due while Claude is in the middle of a task, in the session being looked at, appears then, not after the task ends. A running task is never a reason to wait. `[Owner]`
- [ ] AC-F2.2: The running task is not paused, stopped or restarted, and it needs no key press or answer to continue. `[Owner]`
- [ ] AC-F2.3: The reminder adds nothing to the conversation Claude reads, so it cannot change what Claude does. `[Derived: "don't … change that task"]`

**Dependencies**: F1

#### F3: Rotating activities and website link
**Priority**: P0
**Description**: Each reminder shows the next activity from a fixed list, with a link to the owner's website.

**User Story**: As someone who sees this several times a day, I want a different activity each time and a way
to reach the website.

**Acceptance Criteria**:
- [ ] AC-F3.1: Every activity in the list is shown once before any is shown again, and two reminders in a row never show the same one, except that a snoozed activity comes back (AC-F7.4). `[Derived: "rotate through different activities"]`
- [ ] AC-F3.2: Every reminder includes the link https://fitloop.whitenapp.cloud. `[Owner, refine]`
- [ ] AC-F3.3: The rotation is shared by all sessions and carries on after a restart. `[Derived: one shared schedule needs one shared rotation]`
- [ ] AC-F3.4: The activities are the 13 listed in Appendix A, each shown with its length and shortened to fit a reminder. `[Owner, refine: "2- and 5-minute ones"; leaving out the non-exercise ones derived]`

**Dependencies**: F1

#### F4: Change the interval
**Priority**: P0
**Description**: The person can set how often the reminder appears.

**User Story**: As a user, I want to change the interval so that the reminders fit my day.

**Acceptance Criteria**:
- [ ] AC-F4.1: The user can change the interval, in minutes, without editing the plugin's code. `[Owner; "without editing code" derived: an edit to an installed copy would be lost at the next update]`
- [ ] AC-F4.2: After a change, reminders follow the new interval, and it is still in force in later sessions. `[Derived: a setting that is forgotten has not been changed]`
- [ ] AC-F4.3: One minute is accepted. `[Owner: "Test it with a 1-minute interval"]`
- [ ] AC-F4.4: There is no maximum. A value below one minute, or one that is not a number, is replaced by 45 minutes. `[Owner, refine]`
- [ ] AC-F4.5: The install steps say how to change the interval. `[Derived: the owner must be able to find it]`

**Dependencies**: F1

#### F5: Install from GitHub
**Priority**: P0
**Description**: The plugin lives in a GitHub repository that Claude Code can install from, with written steps.

**User Story**: As a user with more than one computer, I want to install the plugin from GitHub by following
short steps.

**Acceptance Criteria**:
- [ ] AC-F5.1: Someone with access to the repository can install the plugin on a computer that has never had it, using only the written steps. `[Owner]`
- [ ] AC-F5.2: The plugin is presented to the user under the name "FitLoop". `[Owner]`
- [ ] AC-F5.3: The owner is given the install steps, with the real repository name filled in. The repository's README holds the same steps. `[Owner; README derived: another computer has only the repository]`
- [ ] AC-F5.4: The steps state what the computer needs first, including the Claude Code version and, if the repository is private, GitHub access. `[Derived: without these the steps fail on another computer]`

**Dependencies**: The repository `Kapilbindal1/fitloop_plugin` (OQ-2, answered)

#### F6: One-minute test and an honest report
**Priority**: P0
**Description**: The plugin is run with a one-minute interval, and the owner is told what that did not cover.

**User Story**: As the owner, I want to know what was really tried so that I know what to check myself.

**Acceptance Criteria**:
- [ ] AC-F6.1: The plugin is run in a real Claude Code session with the interval set to one minute, long enough to see at least two reminders with different activities. `[Owner; two derived: one reminder cannot show repetition or rotation]`
- [ ] AC-F6.2: During that test, at least one reminder falls due while Claude is in the middle of a task, and the task is checked to have finished normally. `[Derived: tests F2]`
- [ ] AC-F6.3: The owner receives a list of everything that was not tested, each with the reason. Automated tests or reading the documentation do not count as having seen a reminder appear. `[Owner]`

**Dependencies**: F1 to F5

#### F7: Start or snooze
**Priority**: P0
**Description**: Each reminder offers two choices, Start and Snooze. Choosing neither is fine.

**User Story**: As someone who sees a reminder, I want to start the exercise with a timer, or put it off, so that
the next reminder fits what I did.

**Acceptance Criteria**:
- [ ] AC-F7.1: Every reminder shows a Start and a Snooze option, and the person can select either one. `[Owner, amend 2026-12-30]`
- [ ] AC-F7.2: Start replaces the reminder with a visible countdown of the activity's own length, 2 or 5 minutes. `[Owner, amend 2026-12-30]`
- [ ] AC-F7.3: After Start, the next interval begins when the countdown ends, in every open session. `[Owner, amend 2026-12-30]`
- [ ] AC-F7.4: Snooze removes the reminder. The same activity comes back one full interval after Snooze was selected, using the interval the person has set. `[Owner, amend 2026-12-30; "after Snooze was selected" derived]`
- [ ] AC-F7.5: If neither is selected, the reminder disappears after 1 minute and the next one, with the next activity, comes one full interval after it appeared. `[Owner, amend 2026-12-30]`
- [ ] AC-F7.6: Selecting either option does not pause or change Claude's task and adds nothing to the conversation. `[Derived: AC-F2.2, AC-F2.3]`

**Dependencies**: F1, F3, F4

---

## 5. Non-Functional Requirements

| ID | Requirement | Source |
|----|-------------|--------|
| NFR-1 | Reminder text makes no medical or weight-loss claim and uses no shame or punishment wording | `constitution.md`, Prohibited Patterns 11 and 12 |

The owner stated no others.

---

## 6. Acceptance Criteria Summary

### Feature Acceptance Criteria

| ID | Feature | Criterion | Verification Method |
|----|---------|-----------|---------------------|
| AC-F1.1 | F1 | Reminder due every 45 minutes by default | Automated test with a simulated clock; a real 45-minute wait, or listed as untested |
| AC-F1.2 | F1 | Exact text plus one short activity | Automated test + one-minute test |
| AC-F1.3 | F1 | One shared countdown that survives opening and restarting sessions | Automated test + manual |
| AC-F1.4 | F1 | Shown once, only in the session being looked at | Manual with two sessions open |
| AC-F1.5 | F1 | Waits while the owner is in another app; one on return | Automated test + manual |
| AC-F1.6 | F1 | Full interval after a late reminder | Automated test |
| AC-F1.7 | F1 | Stays for 1 minute | One-minute test, observed |
| AC-F1.8 | F1 | On time in the last-used session when the window's state is unknown | Automated test |
| AC-F2.1 | F2 | Appears in the middle of a task | One-minute test, observed |
| AC-F2.2 | F2 | Task not paused, stopped or restarted; no input needed | One-minute test, observed |
| AC-F2.3 | F2 | Nothing added to the conversation Claude reads | Inspect the session's messages after the test |
| AC-F3.1 | F3 | Full rotation before any repeat | Automated test |
| AC-F3.2 | F3 | Website link in every reminder | Automated test; open the link by hand |
| AC-F3.3 | F3 | Rotation shared by sessions and kept after a restart | Automated test + manual |
| AC-F3.4 | F3 | The 13 activities in Appendix A | Compare the list with the appendix |
| AC-F4.1 | F4 | Interval can be changed without editing code | Manual |
| AC-F4.2 | F4 | New interval is followed and remembered | Manual |
| AC-F4.3 | F4 | One minute accepted | One-minute test |
| AC-F4.4 | F4 | Invalid values use 45 minutes; no maximum | Automated test |
| AC-F4.5 | F4 | Install steps explain how to change the interval | Read the steps |
| AC-F5.1 | F5 | Installs from GitHub on a computer that never had it | Manual on another computer, or listed as untested |
| AC-F5.2 | F5 | Shown as "FitLoop" | Manual |
| AC-F5.3 | F5 | Owner has the steps; README matches | Read both |
| AC-F5.4 | F5 | Steps state what is needed first | Read the steps |
| AC-F6.1 | F6 | Real one-minute run with at least two different reminders | Observed, with evidence kept |
| AC-F6.2 | F6 | One of them during a task that finishes normally | Observed, with evidence kept |
| AC-F6.3 | F6 | Owner told what was not tested, and why | Read the report |
| AC-F7.1 | F7 | Start and Snooze shown and selectable | Automated test + real session |
| AC-F7.2 | F7 | Start runs a visible 2- or 5-minute countdown | Automated test + real session |
| AC-F7.3 | F7 | Next interval begins when the countdown ends | Automated test |
| AC-F7.4 | F7 | Snooze brings the same activity back after one interval | Automated test + real session |
| AC-F7.5 | F7 | Neither: gone after 1 minute, next after a full interval | Automated test |
| AC-F7.6 | F7 | Selecting changes nothing for Claude | Automated test |

### Non-Functional Acceptance Criteria

| ID | Requirement | Criterion | Verification Method |
|----|-------------|-----------|---------------------|
| AC-N1 | NFR-1 | No activity or reminder text contains a medical, weight-loss or shaming statement | Read the full list |

---

## 7. Risk Assessment

| ID | Risk | Likelihood | Impact | Mitigation Strategy |
|----|------|------------|--------|---------------------|
| R1 | The reminder is missed. Claude Code shows a plugin's on-screen message for 4 seconds unless the plugin asks for longer (public plugin reference) | Low at 1 minute | High | Stays for 1 minute (AC-F1.7); judged during the one-minute test |
| R2 | Installation fails on another computer because the repository is private. `Kapilbindal1/fitloop_plugin` is private today (`gh repo view`, 2026-12-29), and Claude Code relies on GitHub access already set up on that computer | High on a computer without that access | High | State the access needed in the steps (AC-F5.4), or make the repository public if the owner decides to |
| R3 | The other computer runs a Claude Code version too old for this kind of plugin | Medium | High | State the minimum version in the steps (AC-F5.4) |
| R4 | The plugin cannot tell which session is in view. Claude Code reports a terminal window as focused, not focused or unknown (bundled type file, 2.1.358), and some terminals do not say. Two sessions in tabs or panes of one window may also be hard to tell apart | Medium | Medium | Use the most recently used session (AC-F1.8); try it in the owner's own terminal |

### Contingency Plans

**R1**: Show the reminder in a place that stays until the next one.
**R2**: Give the other computer's GitHub account access, or make the repository public if the owner decides to. It holds only the plugin. Nothing else in this PRD changes.
**R3**: Ask the user to update Claude Code.

---

## 8. Decisions and Rejected Alternatives

| Proposal / Challenge | Verdict | Rationale | Revisit when |
|----------------------|---------|-----------|--------------|
| Send the reminder to Claude as a prompt, so Claude tells the user | Rejected | It would add to the conversation and could change the running task (AC-F2.3) | Never: it contradicts the owner's request |
| One reminder in every open session | Rejected | The owner wants it only in the session being looked at | Never, unless the owner asks |
| While the owner is in another app: show it in the last-used session, or skip it | Rejected | The owner chose to have it wait | Waiting reminders prove annoying in use |
| Hold a reminder until the current task ends | Rejected | The owner asked for it "even if Claude is in the middle of a task" | The owner asks for it |
| Apply the web app's quiet hours and daily cap | Not adopted | Those rules were written for web-app reminders (`docs/PRD/fitloop.md`, F3). The owner asked here for a reminder every 45 minutes and named no exceptions | The owner is reminded at unwanted times |
| Stop, or wait longer, after a reminder is closed ("no repeated pushes after dismissal", `docs/PRD/fitloop.md` NG8 and constitution Prohibited Pattern 12) | Not adopted | The next reminder is a new one on the schedule the owner asked for, not the closed one sent again. A closed reminder is never shown again early. Revisited 2026-12-30 when Snooze was added: a snoozed reminder waits a full interval, so this still holds | The owner asks for a shorter snooze |

### Confirmed grounding — do not re-litigate

The owner's answers during `/refine-prd`, 2026-12-29:

- Sessions: "It should come in the session we are currenlty looking at"
- In another app: wait until the owner is back
- Time on screen: 1 minute
- Website: fitloop.whitenapp.cloud
- Activities: the 2- and 5-minute ones
- Countdown: shared, and kept when a session opens or restarts
- Interval: 1 minute or more, no maximum

The owner's words, 2026-12-29:

- "Every 45 minutes, show "It's time for exercise!" with one short activity."
- "Show the reminder even if Claude is in the middle of a task, and don't pause or change that task."
- "Rotate through different activities and include a link to my website: [URL]."
- "Let me change the time interval."
- "Make it installable on other computers from GitHub, and give me the install steps."
- "Test it with a 1-minute interval and tell me what you couldn't test."

---

## Open Questions

| ID | Question | What I assumed | What breaks if that's wrong | Status |
|----|----------|----------------|------------------------------|--------|
| OQ-9 | What if Claude Code can't tell whether its window is in view? | Show the reminder on time in the session used most recently | The owner could miss it while in another app, or see it in the wrong tab | Open: a default applies |

**Answered by the owner, 2026-12-29**

| ID | Question | Answer | Where |
|----|----------|--------|-------|
| OQ-1 | Website address | https://fitloop.whitenapp.cloud. It responded on 2026-12-29 and redirects to its welcome page | AC-F3.2 |
| OQ-3 | Which activities | The 2- and 5-minute ones from the approved catalog | AC-F3.4, Appendix A |
| OQ-4 | When the first reminder comes | The countdown is shared and kept across sessions | AC-F1.3 |
| OQ-5 | Whether the rotation carries on | Yes; it follows from the shared countdown | AC-F3.3 |
| OQ-6 | Interval limits | 1 minute or more, no maximum; invalid values use 45 minutes | AC-F4.3, AC-F4.4 |
| OQ-7 | Time on screen | 1 minute | AC-F1.7 |
| OQ-8 | Several sessions open | Only the session being looked at | AC-F1.4, AC-F1.5 |
| OQ-2 | Which GitHub repository holds the plugin, and is it public? | `Kapilbindal1/fitloop_plugin`. It is private today and the owner has not asked to change that | F5, R2 |

---

## Could Not Verify

Each of these is **belief, not fact**. The documentation describes most of them; nobody has seen them happen.

| Claim | How I'd check it |
|-------|------------------|
| An on-screen message appears while Claude is in the middle of a task, and the task carries on | The one-minute test (AC-F6.1, AC-F6.2) |
| The message leaves the conversation and Claude untouched, as the type file's comment on `$.ui.toast` says | Read the session's messages after a reminder |
| A web address in the message can be clicked. The pages I read do not say | Click it in each app and terminal used |
| Changing the interval takes effect in a session already open. The reference says so for a plugin loaded from a folder; I found no such statement for an installed one | Install the plugin, change the setting, and time the next reminder |
| Version 2.1.287 is enough in the terminal. The public page gives it as the minimum for this kind of plugin, but a feature used here may need a later one | Install on that version, or check each feature used against the documentation |
| Reminders appear in the desktop app and the VS Code extension. The documentation says this kind of plugin works there; only the terminal is known to be available for this test | Run the one-minute test in each |
| What happens to the timer when the computer sleeps and wakes | Sleep the computer past one interval and watch |
| `/plugin install <name> --marketplace <owner>/<repo>` installs the finished plugin on another computer | Run it on a computer that has never had the plugin |
| Claude Code reports which session's window is in view, and does so in the owner's terminal. The type file documents the field, with "unknown" as one of its values | Open two sessions, switch between them and another app, and watch where reminders appear |
| Sessions running at the same time can share one countdown without showing a reminder twice. The type file documents storage that sessions share | Run two sessions with a one-minute interval |

---

## Appendix A: Activities

From the catalog the owner approved on 2026-12-10 (`packages/db/seed/activities.v1.json`). The shortened wording
shown in reminders is new and has not been reviewed.

| 2 minutes | 5 minutes |
|-----------|-----------|
| Seated shoulder rolls | Seated ankle and foot routine |
| Standing side reach | Standing calf raises |
| Seated side stretch | Seated hip and back stretch |
| Doorway chest opener | Standing leg stretch |
| Seated marching | Seated step-and-swing |
| Walk for a glass of water | Hallway loop |
| Stand and shake out | |

Left out because they are not exercise: box breathing (2 minutes), screen and eye break (5 minutes), window break
(5 minutes).
