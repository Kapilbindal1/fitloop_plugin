# TRD: FitLoop exercise-reminder plugin for Claude Code

**Version**: 1.2.0
**Status**: Draft
**Created**: 2026-12-29
**Last Updated**: 2026-12-30
**Author**: @technical-architect
**Source PRD**: [docs/PRD/exercise-reminder-plugin.md](../PRD/exercise-reminder-plugin.md) (version 1.2.0, not yet audited)
**Task ID Prefix**: EXER

How platform claims are marked: **[ran]** was tried on 2026-12-29 with Claude Code 2.1.358, using a throwaway
plugin and the commands `claude plugin validate` and `claude plugin test`. **[docs]** was read in Claude Code's
bundled type file or public plugin pages. No reminder has yet been seen in a real session.

All paths are in `Kapilbindal1/fitloop_plugin` unless they are marked "product repository", which means `Kapilbindal1/fitloop`. The
`.claude/` folder is a local copy of the pipeline commands and project rules. It is excluded from Git and is not
part of the plugin.

---

## Changelog

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-29 | Initial TRD | @technical-architect |
| 1.0.1 | 2026-12-29 | EXER-B003 now names EXER-P001 as a direct dependency. Both edit `register.ts`, and without it the scheduler ordered them the wrong way round and found a cycle | main session |
| 1.0.2 | 2026-12-29 | The owner chose `Kapilbindal1/fitloop_plugin` (OQ-2). EXER-I001 now names it, and it becomes the plugin's home once published. The two tasks stay deferred: one needs a go-ahead to push, the other a second computer | Owner; main session |
| 1.0.3 | 2026-12-29 | The owner asked for all plugin work to happen in `Kapilbindal1/fitloop_plugin` (`/home/innow8/fitloop_plugin`). The plugin is built at the root of that repository, not in a folder of the product repository. Coverage (D13, EXER-P002) uses Node's own test runner, because the product's Jest setup is not here. EXER-I001 is now a push, not a copy | Owner; main session |
| 1.0.4 | 2026-12-29 | Audit against the PRD. Manifest fields completed (§3.4). Rules added for `/clear` (§3.3), a clock moved back (§3.2) and old session records (D6). The live test now covers a restart and names the 45-minute wait. EXER-T001 no longer waits for the README. Two questions added for the owner (TOQ-6, TOQ-7) | `/audit-trd` |
| 1.1.0 | 2026-12-30 | Start and Snooze added (AMEND-001, D14, D15). The reminder moves from a toast to the band above the prompt (D2). NG3 narrowed to match the PRD | Owner, `/amend` |
| 1.2.0 | 2026-12-30 | Added "replaced by" notes where `docs/TRD/connect-website.md` supersedes standalone/no-network/no-credential statements (§1.2, §1.4, §6.3, §8 NG2–NG3) | CONN-D001 |

---

## Objectives

IDs starting `AC-` are the PRD's own criteria. Five are marked **Must pass**. Without AC-F1.1, AC-F1.2, AC-F2.1 or
AC-F2.2 there is no usable reminder. AC-F4.1 is marked because the one-minute test the owner asked for cannot run
unless the interval can be changed. AC-F5.1 is not marked, because it needs the published repository and a second
computer.

| ID | Objective | Source | Must pass |
|----|-----------|--------|-----------|
| AC-F1.1 | With the interval never changed, a reminder falls due every 45 minutes while Claude Code is open | PRD F1 | yes |
| AC-F1.2 | Each reminder contains the exact text "It's time for exercise!" and exactly one short activity | PRD F1 | yes |
| AC-F1.3 | All open sessions share one countdown. Opening or restarting a session does not reset it. The first ever reminder, and the first after Claude Code has been closed for longer than the interval, comes after one full interval | PRD F1 | |
| AC-F1.4 | With several sessions open, each reminder appears once, in the session the owner is looking at, and in no other | PRD F1 | |
| AC-F1.5 | If no session is in view when a reminder falls due, it waits and appears when the owner returns to one. However many fell due meanwhile, only one appears | PRD F1 | |
| AC-F1.6 | After a late reminder, the next comes one full interval after it was shown | PRD F1 | |
| AC-F1.7 | A reminder stays on screen for 1 minute | PRD F1 | |
| AC-F1.8 | Where Claude Code cannot tell whether its window is in view, the reminder appears on time in the session used most recently | PRD F1 (assumed, OQ-9) | |
| AC-F2.1 | A reminder that falls due while Claude is in the middle of a task, in the session being looked at, appears then, not after the task ends | PRD F2 | yes |
| AC-F2.2 | The running task is not paused, stopped or restarted, and needs no key press or answer to continue | PRD F2 | yes |
| AC-F2.3 | The reminder adds nothing to the conversation Claude reads | PRD F2 | |
| AC-F3.1 | Every activity is shown once before any is shown again, and two reminders in a row never show the same one | PRD F3 | |
| AC-F3.2 | Every reminder includes the link https://fitloop.whitenapp.cloud | PRD F3 | |
| AC-F3.3 | The rotation is shared by all sessions and carries on after a restart | PRD F3 | |
| AC-F3.4 | The activities are the 13 in PRD Appendix A, each shown with its length and shortened to fit a reminder | PRD F3 | |
| AC-F4.1 | The user can change the interval, in minutes, without editing the plugin's code | PRD F4 | yes |
| AC-F4.2 | After a change, reminders follow the new interval, and it is still in force in later sessions | PRD F4 | |
| AC-F4.3 | One minute is accepted | PRD F4 | |
| AC-F4.4 | There is no maximum. A value below one minute, or one that is not a number, is replaced by 45 minutes | PRD F4 | |
| AC-F4.5 | The install steps say how to change the interval | PRD F4 | |
| AC-F5.1 | Someone with access to the repository can install the plugin on a computer that has never had it, using only the written steps | PRD F5 | |
| AC-F5.2 | The plugin is presented to the user under the name "FitLoop" | PRD F5 | |
| AC-F5.3 | The owner is given the install steps with the real repository name filled in, and the repository's README holds the same steps | PRD F5 | |
| AC-F5.4 | The steps state what the computer needs first: the Claude Code version and, if the repository is private, GitHub access | PRD F5 | |
| AC-F6.1 | The plugin is run in a real Claude Code session at one minute, long enough to see at least two reminders with different activities | PRD F6 | |
| AC-F6.2 | During that test, at least one reminder falls due while Claude is in the middle of a task, and the task is checked to have finished normally | PRD F6 | |
| AC-F6.3 | The owner receives a list of everything that was not tested, each with the reason. Automated tests and reading documentation do not count as having seen a reminder | PRD F6 | |
| AC-N1 | No activity or reminder text contains a medical, weight-loss or shaming statement | PRD NFR-1; `constitution.md` Prohibited Patterns 11 and 12 | |

Test coverage objectives are in §6.

---

## 1. Overview

### 1.1 Technical Summary

The plugin is a small TypeScript module that Claude Code loads into each session. Every 5 seconds, each session
checks a small file that all sessions share. The file holds when the current countdown started and which activity
is next. When a reminder is due, the session in view claims it by updating that file. The file accepts only one
such update, so only one session shows the reminder. It appears in a row above the prompt, with
Start and Snooze options.

Deciding whether to show a reminder is a plain function with no access to Claude Code. This follows the
project's rule that rules-first logic is pure. A thin adapter reads the clock, the window state and the shared
file, then shows the message.

The plugin is the root of its own repository, `Kapilbindal1/fitloop_plugin`. It uses no FitLoop API, account, database or
package.

### 1.2 Key Technical Decisions

| ID | Decision | Choice | Serves Objective | Rationale | Alternatives Considered |
|----|----------|--------|------------------|-----------|------------------------|
| D1 | Where the code lives | The root of `Kapilbindal1/fitloop_plugin` | AC-F5.1 | The owner's instruction, 2026-12-29. Claude Code can install straight from it | Building in the product repository and copying: rejected by the owner. A subfolder: adds nothing while the repository holds one plugin. Revisit if it ever holds a second |
| D2 | How the reminder is shown | A row in the band above the prompt (`AbovePrompt`), removed by the plugin after 60 seconds | AC-F1.7, AC-F2.1, AC-F2.2, AC-F2.3, AC-F7.1 | It can hold buttons, wraps, and has a real link element. It leaves the conversation and Claude untouched [docs] | A toast, used until 2026-12-30: it cannot hold a choice, and the live test showed the how-to cut short. A pane: takes more of the screen and can take the keyboard |
| D3 | How time is kept | Each session checks every 5 seconds whether `countFrom + interval` has passed | AC-F1.1, AC-F1.3, AC-F4.2, AC-F4.4 | A check copes with other sessions, a changed interval, sleep, and an interval of any length. The cost is that a reminder can be up to 5 seconds late | One long timer per reminder: must be cancelled whenever another session shows a reminder or the setting changes. Revisit if checking has a visible cost |
| D4 | How one reminder is shown once | The session claims it with a conditional write (`ifVersion`) to the shared store, and shows it only if the write succeeded | AC-F1.4, AC-F3.3, AC-F1.6 | The store decides one winner across sessions [docs]. The same write restarts the countdown and moves to the next activity, so they cannot disagree. A crash between the write and the message loses one reminder, which is better than showing two | A lock file, or one "leader" session: both need recovery when a session dies. Revisit if the live test shows a duplicate |
| D5 | Which session may show it | In view: shows. Not in view: waits. Unknown: shows only if no open session says it is in view and this is the most recently used of the unknown ones | AC-F1.4, AC-F1.5, AC-F1.8 | Uses Claude Code's `focus` value (`focused`, `blurred`, `unknown`) [docs]. A missing value counts as unknown. A session known to be out of view is never chosen | Always the last-used session: breaks AC-F1.5 where focus is known. Revisit if focus proves unreliable in the owner's terminal |
| D6 | How sessions know about each other | Each session keeps one record in the store, refreshed every 15 seconds. When choosing which session shows a reminder, a record older than 45 seconds, or marked closed, is ignored | AC-F1.3, AC-F1.8 | Without it, a crashed session could stay "most recently used" and swallow every reminder. The newest record of all, closed and old ones included, tells how long Claude Code has been closed | Rely on the session-end event alone: it is not raised on a crash. Revisit if the platform offers a session list |
| D7 | Type of the interval setting | A **text** setting, `interval_minutes`, default `"45"`, turned into a number by the plugin | AC-F4.1, AC-F4.3, AC-F4.4 | With a number setting, a stored non-number stops the whole plugin loading [ran], which breaks AC-F4.4. With a text setting, `"abc"` reaches the plugin, which uses 45 [ran]. A row appears in `/config` [docs] | Number setting with a minimum: rejected for the reason given. A `/fitloop` command: more to build and learn. Revisit if Claude Code falls back to the default on bad values |
| D8 | How every open session follows a changed interval | The interval in force is kept in the shared store. A session writes it when it loads and when it hears the setting change. All sessions read it from there | AC-F4.2, AC-F1.3 | Two sessions using different intervals for one countdown would disagree about when it ends. The documentation does not say that an installed plugin reloads in every open session after a change | Use only the value each session loaded with: stale sessions would keep the old interval. Revisit if reload in all sessions is confirmed |
| D9 | Rotation | A fixed order of 13, mixing 2- and 5-minute and seated and standing activities. The store holds the next position | AC-F3.1, AC-F3.3 | A fixed cycle meets both parts of AC-F3.1 with one number | Shuffle each round: needs the shuffled order stored and a check where rounds meet. Revisit if the order feels stale |
| D10 | Order of the message | Heading, activity and length, how-to, link, then the two options, each on its own line | AC-F1.2, AC-F3.2, AC-F3.4, AC-F7.1 | The band wraps, so nothing is lost on a narrow window. Seen uncut at 80 columns on 2026-12-30 | Link before how-to, used until 2026-12-30: it protected the link in a toast, which was cut at the end |
| D11 | Sessions with no screen | A session takes part only while it has somewhere to draw (`$.session.surfaces()` is not empty) | AC-F1.4 | A background `claude -p` run could otherwise claim a reminder nobody sees | Check `isInteractive` at start: false for sessions hosted by another app, which may still have a screen. Revisit if the desktop app shows no reminders |
| D12 | Minimum Claude Code version | `engines` and the README both require the version the live test ran on (2.1.358 today) | AC-F5.4 | Mods need at least 2.1.287 [docs], but nothing says when each feature used here arrived. The tested version is the only one we can stand behind | 2.1.287: unproven. Revisit if a computer cannot be updated; run the tests on the older version first |
| D13 | Measuring coverage | The two pure modules' tests also run under Node 22's own test runner with its coverage limit, through a small stand-in for `claude-code/testing` | QO-1 | `claude plugin test` has no coverage option [ran]. In a trial the same test file passed under both, and the Node run failed at 67% and passed at 100% against an 80% limit [ran]. Needs no packages | Jest, which `stack.md` names for unit tests: adds packages to a repository that otherwise has none (TOQ-7). No coverage figure: misses the constitution's floor. Revisit if the test kit gains coverage |
| D14 | How an option is selected | Two buttons with the hotkeys `1` (Start) and `2` (Snooze) | AC-F7.1, AC-F2.2 | A digit typed into an empty prompt presses a band button; so does a click, or ctrl+x tab and then the key [docs]. Nothing takes the keyboard away from the person | Letters: they work only after the band is given the keyboard |
| D15 | How Start and Snooze change the shared countdown | Start writes `{ countFrom: now, next, exerciseMs }`, and a reminder is due at `countFrom + exerciseMs + interval`. Snooze writes `{ countFrom: now, next: <the same position> }`. Each is a conditional write, made only if the schedule is still the one this reminder claimed | AC-F7.3, AC-F7.4, AC-F1.3 | One shared value keeps every session in step. The length is not a record of exercise: the next reminder overwrites it (NG3) | A `countFrom` in the future: `repairFutureStart` would undo it |

**Inherited**: pure rules-first modules, test-first development and the coverage floors (`constitution.md`).
**Departures from the parent plan** (product repository, `docs/TRD/fitloop-v2.md`): package layout (D1) and Postgres-based "do it
once" protection (D4), because this plugin has no server and no connection to the product (PRD NG2). *(Replaced in part by `docs/TRD/connect-website.md` on 2026-12-30: the plugin now sends confirmed completions to `POST /v1/plugin-completions` when configured with a personal token.)* The web app's
quiet hours, daily cap and suggestion timing do not apply (PRD §8).
**Departure from `stack.md`**: unit tests use Node's test runner, not Jest (D13). The owner has not confirmed this
(TOQ-7).

### 1.3 Technology Stack

| Layer | Technology | Purpose | Notes |
|-------|------------|---------|-------|
| Plugin | TypeScript (strict), Claude Code function hooks | All behaviour | No runtime dependencies, Node or DOM. Outside `stack.md`, which describes the web product |
| Shared data | Claude Code's plugin store (`$.store`) | Countdown, rotation, interval, session records | One JSON file per plugin, on the user's computer |
| Tests | `claude plugin test`, and Node 22's test runner | Behaviour; coverage of the pure modules | No packages |
| Checks | `claude plugin validate --strict` | Manifest and types | `validate` also reports type errors [ran] |

### 1.4 Integration Points

| System | Type | Direction | Notes |
|--------|------|-----------|-------|
| Claude Code | Plugin API | Both | Timer, store, window state, settings, the band above the prompt |
| GitHub | Plugin source | Out | Installation only, from `Kapilbindal1/fitloop_plugin` |
| fitloop.whitenapp.cloud | Link in text | Out | The plugin itself makes no network request *(Replaced in part by `docs/TRD/connect-website.md` on 2026-12-30: when configured with a token, the plugin posts confirmed completions to `https://fitloop-api.whitenapp.cloud/v1/plugin-completions`; the reminder link itself still opens only on click.)* |

---

## 2. System Architecture

### 2.1 What a session does at each check

```mermaid
flowchart TD
    A[Every 5 seconds, and when window focus changes] --> B{Has a screen?}
    B -- no --> Z[Do nothing]
    B -- yes --> C[Refresh own session record if needed]
    C --> D{Countdown finished?}
    D -- no --> Z
    D -- yes --> E{Window state}
    E -- not in view --> Z
    E -- in view --> G[Claim: restart countdown, move to next activity]
    E -- unknown --> F{Another open session in view, or used more recently and also unknown?}
    F -- yes --> Z
    F -- no --> G
    G --> H{Did the claim succeed?}
    H -- no --> Z
    H -- yes --> I[Show the reminder with Start and Snooze]
    I -- Start --> J[Count down 2 or 5 minutes, then begin the next interval]
    I -- Snooze --> K[Begin an interval now, keep the same activity]
    I -- neither for 1 minute --> L[Remove the reminder]
```

### 2.2 Components

| File | Responsibility | Depends on |
|------|----------------|------------|
| `hooks/reminder.ts` | The 13 activities in order, and the message text | Nothing |
| `hooks/schedule.ts` | Interval parsing and every timing and "which session" decision | Nothing |
| `hooks/register.tsx` | Connects those two to Claude Code, and draws the reminder and the countdown | Both, and the plugin API |
| `.claude-plugin/plugin.json` | Name, version, setting, minimum Claude Code version | |
| `.claude-plugin/marketplace.json` | Lets Claude Code install from the repository | |
| `README.md` | Install steps, changing the interval, limits | |
| `scripts/coverage.sh`, `scripts/coverage-hooks.mjs`, `scripts/testing-stand-in.mjs` | Coverage run for the pure modules; not loaded by the plugin | Node 22 |

### 2.3 Shared data

| Key | Value | Written when |
|-----|-------|--------------|
| `schedule` | `{ countFrom, next, exerciseMs? }`: when the countdown started (ms), the position of the next activity, and the length of an exercise that was started (D15) | First use, after a long closure, when the clock was moved back, at each claim, and at Start or Snooze. Always a conditional write |
| `interval` | Minutes in force | A session loads, or the setting changes |
| `session:<id>` | `{ focus, lastUsedAt, lastSeenAt, isOpen }` | On joining, on a change, every 15 seconds, and at session end |

Only session ids and times are stored. No prompt text, project name or exercise record is kept.

---

## 3. Technical Specifications

### 3.1 Reminder content (`hooks/reminder.ts`)

```typescript
export interface Activity { name: string; minutes: 2 | 5; how: string }
export const ACTIVITIES: readonly Activity[];
export const HEADING: string;   // "It's time for exercise!"
export const LINK: string;      // "https://fitloop.whitenapp.cloud"
export const KEY_HINT: string;  // "Keys: 1 Start, 2 Snooze"
export function activityAt(position: number): Activity;
export function formatRemaining(ms: number): string; // mm:ss, part seconds rounded up
```

The reminder row reads, one item to a line and wrapping: heading, `<name> (<minutes> min)`, how-to, the address as a
link, then the Start and Snooze buttons with the key hint. The countdown row reads: name, `<mm:ss> left`, how-to.

Names and lengths match PRD Appendix A and the product repository's `packages/db/seed/activities.v1.json`. The how-to sentences are
shortened from that catalog's steps and have not been reviewed by the owner (TOQ-2). They appear in this order:

| # | Activity | Min | How |
|---|----------|-----|-----|
| 1 | Seated shoulder rolls | 2 | Roll your shoulders back five times, then forward five times. |
| 2 | Standing calf raises | 5 | Hold your desk and rise slowly onto your toes ten times. Rest, then do two more rounds. |
| 3 | Seated side stretch | 2 | Lean gently to one side for three slow breaths, then the other. |
| 4 | Hallway loop | 5 | Walk an easy loop of your floor or hallway. |
| 5 | Doorway chest opener | 2 | Rest your forearms on a door frame and step forward until you feel a gentle stretch. |
| 6 | Seated ankle and foot routine | 5 | Circle each ankle ten times each way, then point and flex each foot. |
| 7 | Walk for a glass of water | 2 | Walk to the nearest water and take the longer way back. |
| 8 | Seated hip and back stretch | 5 | Lean forward a little with a straight back, then twist gently to each side. |
| 9 | Standing side reach | 2 | Raise one arm overhead and lean gently to the other side, three times each way. |
| 10 | Seated step-and-swing | 5 | March your knees, tap your heels in front, then tap your toes to the sides. |
| 11 | Stand and shake out | 2 | Shake out your arms, then each leg, then take three slow breaths. |
| 12 | Standing leg stretch | 5 | With your hands on the desk, step one foot back and press the heel down. Switch legs. |
| 13 | Seated marching | 2 | Lift your knees in turn, as if marching, at an easy pace. |

A position past the end wraps round, so a later version can change the list safely.

### 3.2 Decisions (`hooks/schedule.ts`)

```typescript
export type Focus = 'focused' | 'blurred' | 'unknown';
export interface Schedule { countFrom: number; next: number; exerciseMs?: number }
export type ReminderRow = FitloopRow; // the offer or countdown on screen, types/index.d.ts
export interface SessionRecord {
  id: string; focus: Focus; lastUsedAt: number; lastSeenAt: number; isOpen: boolean;
}

export function intervalMinutes(setting: unknown): number;

/** The schedule to write when a session joins, or undefined to leave it alone. */
export function scheduleOnJoin(input: {
  schedule: Schedule | undefined; lastSeenAt: number | undefined; now: number; intervalMs: number;
}): Schedule | undefined;

/** The schedule to claim with, or undefined to wait. */
export function claim(input: {
  schedule: Schedule; now: number; intervalMs: number;
  self: SessionRecord; others: readonly SessionRecord[];
}): Schedule | undefined;

/** The schedule to write when the clock was moved back, or undefined to leave it alone. */
export function repairFutureStart(input: { schedule: Schedule; now: number }): Schedule | undefined;

/** The stored schedule, or undefined when its shape is wrong. */
export function parseSchedule(value: unknown): Schedule | undefined;
/** countFrom + (exerciseMs ?? 0) + intervalMs. */
export function dueAt(schedule: Schedule, intervalMs: number): number;

/** The schedule to write for a choice, or undefined when it has moved on from the claim. */
export function start(input: {
  schedule: Schedule | undefined; claimed: Schedule; now: number; exerciseMs: number;
}): Schedule | undefined;
export function snooze(input: {
  schedule: Schedule | undefined; claimed: Schedule; now: number;
}): Schedule | undefined;

/** The stored row, or null when there is none or its shape is wrong. */
export function asRow(value: unknown): ReminderRow | null;
/** What the row should be at `now`: null when it is over. */
export function tickRow(row: ReminderRow | null, now: number): ReminderRow | null;
```

**Behaviour**
- `intervalMinutes`: a finite number of 1 or more is kept, decimals included. Anything else, including blank text,
  gives 45.
- `scheduleOnJoin`: with no schedule, start one now at the first activity. `lastSeenAt` comes from the newest session
  record of all, closed and old ones included. If it is older than the interval, or there is none, restart the
  countdown now and keep the rotation position. Otherwise change nothing. While a started exercise is still running,
  change nothing however long the closure was.
- `claim`: applies D5 once `dueAt` has passed. It writes no `exerciseMs`. It returns `countFrom: now`, so the next reminder
  is a full interval after this one was shown, however late that was.
- `repairFutureStart`: a `countFrom` in the future means the computer's clock was moved back. It returns
  `countFrom: now` with the rotation position unchanged. The adapter saves that through the same conditional write
  and shows no reminder.
- `parseSchedule`: `exerciseMs` is optional. Absent, as written by version 0.1.0, means 0, and an invalid value
  counts as absent.
- `start` and `snooze`: apply only while the stored `countFrom` and `next` are the ones the claim wrote. Snooze
  writes `next - 1`, the position of the activity on screen (D15).
- `tickRow`: an offer ends 60 seconds after its claim. A countdown's remaining time is read from the clock and it ends
  at zero. Either ends if the clock was moved back past its start.
- If a reminder fell due while Claude Code was closed for less than the interval, it appears when a session is
  next in view (TOQ-1).

### 3.3 Adapter (`hooks/register.tsx`)

| Claude Code event | What the plugin does |
|-------|----------------------|
| `session.start` | Starts the 5-second timer and one immediate check, without holding up the session. Restarts the 1-second timer if a row is already on screen, as after a reload |
| `ui.render` for `AbovePrompt` | Draws this session's reminder or countdown row from `$.state`. Passes the event on when there is nothing to show or a survey holds the band |
| `state.set` for the engine's `focus` | Runs a check at once, so a waiting reminder appears on return |
| `prompt.submit` | Only notes in memory that the person used this session; the next check saves it. Prompts from other agents, schedules or background tasks do not count |
| `config.set` for `fitloop.interval_minutes` | Lets the change through, then saves the accepted value to `interval` |
| `session.end` | Marks the ending session's record closed. After `/clear` or a resume the plugin carries on (see Rules) |

**Rules**
- Every hook passes the event on unchanged. The prompt hook makes no store call, so it cannot delay a prompt.
- **Joining** happens at the first check that finds a screen: save the loaded interval, run `scheduleOnJoin`, delete
  other sessions' expired records (after `scheduleOnJoin` has used them), then write this session's own. A
  plugin reload joins again. A record that is still fresh keeps its `lastUsedAt`, so a reload does not change which
  session was used last.
- **`/clear` and resume** raise `session.end`, but the process goes on under a new session id, and after `/clear` no
  `session.start` follows [docs]. The timer keeps running and nothing is remembered as "closed". Each check reads the
  current session id, and writes an open record under it that keeps this session's last-used time.
- The row on screen is kept in `$.state` (`fitloop.row`, contract in `types/index.d.ts`), so a reload keeps it. The
  1-second timer runs only while there is one.
- A press is applied once: a second press while one is in progress is ignored. A store failure or a refused write
  leaves the row so the person can press again.
- Checks never overlap within a session.
- Routine checks use plain reads. The versioned read, which may itself write [docs], is used only just before a
  conditional write to `schedule`. The claim decision is made on that fresh value.
- A function that receives `$` must be declared at the top of its file, or Claude Code refuses the module [ran].

**Error handling**
- A store read or write fails, for example because another session holds the lock: drop this check; the next retries.
- The claim is refused because another session won: show nothing.
- A press finds the schedule has moved on: remove the row and change nothing.
- Stored data has an unexpected shape: treat it as missing.

### 3.4 Manifest

`claude plugin validate --strict` fails if a `description`, the `author` or the `owner` below is missing [ran].

| File | Fields |
|------|--------|
| `plugin.json` | `name` `fitloop` (the platform asks for lower case), `displayName` `FitLoop`, `description`, `version`, `author` (`name`), `engines` (D12), `types` (the contract for the on-screen row, `types/index.d.ts`), `userConfig` |
| `userConfig.interval_minutes` (D7) | `type` `string`, `title` "Minutes between reminders", `description`, `default` `"45"` |
| `marketplace.json` | `name` `fitloop`, `description`, `owner` (`name`), and `plugins` with the one plugin, source `./` |

A number typed into a settings file without quotes stops the plugin loading [ran]. The README therefore points to
the settings menu, and says to keep the quotes if the file is edited by hand.

---

## 4. Master Task List

### 4.1 Conventions

Task IDs are `EXER-[CATEGORY][SEQ]`. Tests are written first, inside the task that adds the behaviour.
`[LIVE]` marks a task that needs a real Claude Code session.

### 4.2 Phase 1: Skeleton and rules

| Task ID | Description | Serves | Skills | Dependencies | Acceptance Criteria |
|---------|-------------|--------|--------|--------------|---------------------|
| EXER-P001 | Create both manifests, `hooks/hooks.json`, and a `register.ts` that does nothing yet, at the repository root. Add a `.gitignore` for the generated `.claude-plugin/types/` folder and `.claude/` | AC-F5.2, D1, D7, D12 | `developing-with-typescript` | None | `claude plugin validate --strict .` passes. The manifest has display name "FitLoop" and the text setting with default "45". `git status` lists neither ignored folder |
| EXER-B001 | `hooks/reminder.ts`: the 13 activities and the message text (§3.1) | AC-F1.2, AC-F3.1, AC-F3.2, AC-F3.4, AC-N1, D9, D10 | `developing-with-typescript` | EXER-P001 | Tests show: exactly the 13 names and lengths of PRD Appendix A; 13 positions in a row give 13 different activities and the 14th repeats the first; every message has the exact heading, one activity with its length, and the link before the how-to; text matches §3.1 word for word |
| EXER-B002 | `hooks/schedule.ts`: interval parsing, joining and claiming (§3.2) | AC-F1.1, AC-F1.3, AC-F1.4, AC-F1.5, AC-F1.6, AC-F1.8, AC-F4.3, AC-F4.4, D5, D6 | `developing-with-typescript` | EXER-P001 | Tests show: 45 by default; 1, 1.5 and 100000 kept; 0, 0.5, -3, blank and "abc" give 45. With 30 of 45 minutes gone, joining leaves the due time unchanged. No schedule, or closed for longer than the interval, gives a full interval and keeps the rotation. Not in view waits; several missed intervals give one claim; the next is a full interval after the late one. Unknown state picks the most recently used open session, ignores crashed and closed ones, and gives way to one in view. After a closure shorter than the interval, a newest record that is closed and older than 45 seconds still leaves the due time unchanged. A `countFrom` in the future restarts the countdown from now and keeps the rotation; one that is not in the future is left alone |
| EXER-P002 | `scripts/coverage.sh`: run the tests of both pure modules under Node's test runner with an 80% line-coverage limit, using a stand-in for `claude-code/testing` | QO-1, D13 | | EXER-B001, EXER-B002 | `scripts/coverage.sh` runs both files, reports coverage for `reminder.ts` and `schedule.ts`, and exits non-zero below 80%. The same files still pass under `claude plugin test`. Nothing in `hooks/` depends on the stand-in. No package is added |

### 4.3 Phase 2: Working plugin

| Task ID | Description | Serves | Skills | Dependencies | Acceptance Criteria |
|---------|-------------|--------|--------|--------------|---------------------|
| EXER-B003 | `hooks/register.ts`: connect the rules to Claude Code (§3.3) | AC-F1.1, AC-F1.3, AC-F1.4, AC-F1.5, AC-F1.7, AC-F2.2, AC-F2.3, AC-F3.3, AC-F4.2, D2, D3, D4, D6, D8, D11 | `developing-with-typescript` | EXER-P001, EXER-B001, EXER-B002 | `claude plugin test` with a simulated clock shows: one toast at 45 minutes and none before; `timeoutMs` 60000; next activity at 90 minutes; rotation and countdown continue from stored values; nothing while not in view, then one after the state changes; nothing when another session wins the claim; nothing with no screen; reminders carry on under the new session id after `/clear`; a stored `countFrom` in the future is replaced and no toast is shown; an interval saved by another session is followed; a changed setting is saved; a failing store neither blocks a prompt nor stops later checks; submitted prompts pass through unchanged; no conversation row is added. `claude plugin validate --strict` passes and lists no call that starts a turn or adds to the conversation |
| EXER-D001 | `README.md`: what it does, what the computer needs, install steps for terminal and desktop app, changing the interval, updating, removing, and limits | AC-F4.5, AC-F5.3, AC-F5.4 | | EXER-P001 | States the minimum version, how to check it, and the GitHub sign-in a private repository needs. Gives the install command with one clearly marked placeholder, `<owner>/<repo>`. Explains the setting, the 1-minute minimum, the 45-minute fallback and the quotes rule (§3.4). Says no reminder appears while Claude Code is closed, and that an organization's policy can block plugins of this kind |

### 4.4 Phase 3: Real test and report

| Task ID | Description | Serves | Skills | Dependencies | Acceptance Criteria |
|---------|-------------|--------|--------|--------------|---------------------|
| EXER-T001 | [LIVE] Run the plugin in real Claude Code sessions at one minute and write the owner's report, `docs/review/exercise-reminder-plugin-test.md` | AC-F6.1, AC-F6.2, AC-F6.3, AC-F1.1, AC-F1.2, AC-F1.3, AC-F1.4, AC-F1.5, AC-F1.7, AC-F2.1, AC-F2.2, AC-F2.3, AC-F3.2, AC-F3.3, AC-F4.1, AC-F4.2, AC-F4.3, AC-F5.2, QO-3 | | EXER-B003 | See §4.6. Evidence is saved under `.trd-state/exercise-reminder-plugin/evidence/live/EXER-T001/` and listed in the live manifest. The owner's Claude Code settings and plugin list are as they were before the test |

### 4.5 Phase 4: Publish (waits for the owner)

Both tasks are listed under "Deferred by design" and are not started in a normal run.

| Task ID | Description | Serves | Skills | Dependencies | Acceptance Criteria |
|---------|-------------|--------|--------|--------------|---------------------|
| EXER-I001 | Push the plugin to `Kapilbindal1/fitloop_plugin` and put that name in the README | AC-F5.3 | | EXER-T001, EXER-D001 | The owner has approved the push. The repository stays private unless the owner says otherwise. No placeholder is left in the README. The owner has been given the same steps |
| EXER-T002 | [LIVE] Install from GitHub on a computer that has never had the plugin, using only the README, and add the result to `docs/review/exercise-reminder-plugin-test.md` | AC-F5.1, AC-F5.2, AC-F4.2, AC-F4.5, AC-F5.4 | | EXER-I001 | A person runs the steps on the second computer. The plugin installs by following the README alone, shows as "FitLoop", and shows a reminder at a one-minute interval. The interval is also changed in a session that is already open, and the next reminder is timed. Any step that needed outside help is fixed in the README |

### 4.6 What EXER-T001 must do

1. Load the plugin from its folder (`claude --plugin-dir /home/innow8/fitloop_plugin`) and set one minute through `/config`.
2. Give Claude a task of a few minutes with a checkable result, such as a command that writes a numbered line every
   few seconds. Capture the screen as at least two reminders with different activities appear, one of them mid-task.
3. Check that the task's output is complete and that no key was pressed after the prompt.
4. Search the session's saved conversation for the reminder text. It must not be there.
5. Record how long a reminder stayed, whether the text or the link was cut in a window 80 columns wide, whether the
   name shown is "FitLoop", and whether the link can be clicked. Open the web address once by hand.
6. Open two sessions and switch between them and "another app". If window focus is simulated by sending terminal
   focus codes, the report says so: that is not the owner's terminal. Then set five minutes and note when the next
   reminder is due and which activity comes next. Close every session for more than 45 seconds, and open one before
   the reminder is due. It must come at the time noted, with the activity expected.
7. Install the plugin from the local folder as a marketplace. Check the name shown, change the interval, and time the
   next reminder. Then uninstall it and restore the settings. Claude Code reads such a plugin from the folder itself
   [docs], so this does not show how a copy installed from GitHub behaves. EXER-T002 does.
8. Write the report in plain language: what was seen, with evidence; what was only covered by automated tests; and
   what was not tested, each with the reason. Every "Could Not Verify" row in the PRD and in this TRD gets one of
   those three answers. So does the default 45-minute wait: either it was really waited for, or it is listed as
   untested in a real session. A step that failed or could not be run is reported, not skipped.

### 4.7 Amendments

| Task ID | Description | Serves | Skills | Dependencies | Acceptance Criteria |
|---------|-------------|--------|--------|--------------|---------------------|
| AMEND-001 | Selectable Start and Snooze options on the reminder, a visible exercise countdown after Start, and the matching schedule changes — amendment, 2026-12-30 | AC-F7.1, AC-F7.2, AC-F7.3, AC-F7.4, AC-F7.5, AC-F7.6, D2, D14, D15 | `plugin-authoring` | EXER-B003, EXER-D001 | `claude plugin test` with a simulated clock shows: both options drawn when a reminder is due; Start shows a countdown of the activity's length and the next reminder comes one interval after it ends; Snooze removes the reminder and the same activity returns one interval later; neither removes it at 60 seconds and the next activity comes one interval after it appeared; a press after another session has moved the schedule on changes nothing; no conversation row is added. `scripts/coverage.sh` and `claude plugin validate --strict .` pass. Both options are selected once in a real session |

**Grounding for AMEND-001**
- **Touches:** `hooks/register.ts` (becomes `register.tsx`), `hooks/hooks.json`, `hooks/schedule.ts`, `hooks/reminder.ts`, their tests, `types/index.d.ts` (new), `.claude-plugin/plugin.json`, `README.md`
- **Replaces:** the `$.ui.toast` call in `performCheck` and `TOAST_TIMEOUT_MS` [read]. The claim before it stays as it is.
- **Watch for:** `repairFutureStart` treats a `countFrom` in the future as a clock fault [read], so the end of an exercise cannot be stored there. It is stored as a length instead (D15).

## Deferred by design

| Task ID | Why it cannot run now |
|---------|----------------------|
| EXER-I001 | The repository is chosen, but pushing to it needs the owner's approval, which an unattended run cannot give. Already listed under the TRD's 'Deferred by design'. |
| EXER-T002 | Needs the repository published by EXER-I001 and a second computer that has never had the plugin. Already listed under the TRD's 'Deferred by design'. |

---

## Task Grounding

### EXER-P001

- **Touches:** new `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `hooks/hooks.json`, `hooks/register.ts`, `.gitignore`. The repository has no commits yet [ran].
- **Follow:** the installed example `~/.claude/plugins/marketplaces/claude-plugins-official/plugins/theme-examples/`: `hooks/hooks.json` is `{ "modules": ["./register.tsx"] }` and the manifest is in `.claude-plugin/plugin.json` [read]. Here it is `{ "modules": ["./register.ts"] }` [ran].
- **Careful:**
  - Every field in TRD §3.4 is needed. With them all, `validate --strict` passes, with `engines: { "claude-code": ">=2.1.358" }`, and needs no README or LICENSE [ran].
  - "Does nothing" still needs an export named `register`. `export {};` is refused [ran]. This works: `import type { Register } from 'claude-code';` then `export const register: Register = () => {};` [ran].
  - `validate` on the folder checks `marketplace.json`, the `plugin.json` it lists and the hooks module [ran]. It also type-checks every `.ts` file in the folder, including tests and files nothing imports [ran]. It is the only type check.
  - The bundled plugin reference says a mod may also have a `tsconfig.json` at its top level, which stays with the mod [read]. Loading the folder with `--plugin-dir` may create one [inferred].
  - `register.ts` is edited again by EXER-B003. The folder also receives files from EXER-B001, EXER-B002 and EXER-D001 (`README.md`).

### EXER-B001

- **Touches:** new `hooks/reminder.ts` and `hooks/reminder.test.ts` (beside the code).
- **Reuse:** names and `durationMinutes` from the product repository's `packages/db/seed/activities.v1.json` (`/home/innow8/Documents/GitHub/fitloop`). TRD §3.1 already lists them, so nothing needs to be read from there. All 13 names and lengths in TRD §3.1 match the seed [ran].
- **Follow:** a pure module, like the product repository's `packages/recommender/src/engine.ts` ("Pure: the same input always gives the same output") [read].
- **Careful:**
  - The test file must end `.test.ts`, and imports from `claude-code/testing` [ran]. Both `'./reminder'` and `'./reminder.ts'` resolve under `claude plugin test` [ran].
  - EXER-P002 runs the same file under Node's test runner through a stand-in, so use only `describe`, `test`, `expect` and common matchers. Give test bodies no parameters: Node passes its own test context as the first one [inferred]. The kit declares no `it`, `test.each` or `beforeEach` [read]. Do not use its `toStartWith` or `toEndWith`.
  - Under `noUncheckedIndexedAccess`, `ACTIVITIES[position % ACTIVITIES.length]` has type `Activity | undefined` [inferred].
  - The longest message is 172 characters [ran]; a toast draws the first 2000 [read, `toast:` in the bundled type file]. In the classic terminal it is one line [read].
  - `claude plugin test` needs `hooks/hooks.json` and the module it names, so EXER-P001 comes first [ran]. It runs every test file in the folder, so EXER-B002's unfinished tests can fail a run made in parallel [inferred].

### EXER-B002

- **Touches:** new `hooks/schedule.ts` and `hooks/schedule.test.ts`.
- **Reuse:** nothing in the repo; the folder must stay self-contained (D1).
- **Follow:** a pure module with `now` passed in and no clock read, like the product repository's `packages/recommender/src/engine.ts` [read].
- **Careful:**
  - `Focus` matches the engine's own `focus: 'focused' | 'blurred' | 'unknown'` [read, bundled type file].
  - `intervalMinutes`: the setting arrives as text. Convert with `Number()`, not `parseFloat` (which turns `"45abc"` into 45), and accept only numbers and strings (`Number(true)` is 1) [inferred].
  - `claim`: due when `now >= countFrom + intervalMs`, so that EXER-B003's "toast at 45 minutes" holds. Return `{ countFrom: now, next: schedule.next + 1 }`; the message shown uses the position before the increment [inferred from D4 and §3.2].
  - Give way only to a record used strictly more recently, so two sessions with equal times do not both wait; the conditional write picks the winner. Leave `self.id` out of `others` [inferred].
  - `claim` ignores closed records and records older than 45 seconds. The `lastSeenAt` given to `scheduleOnJoin` must be the newest of all records, including closed and old ones. Otherwise every reopening looks like a long closure and resets the countdown (AC-F1.3) [inferred]. Export the 45-second constant so EXER-B003 does not restate it.
  - A `countFrom` in the future is `repairFutureStart`'s job (TRD §3.2); `claim` only has to wait.
  - Tests follow the same rules as EXER-B001: `.test.ts`, the `claude-code/testing` imports, no parameters in test bodies, no `test.each`. `claude plugin test` runs both tasks' test files together [ran].

### EXER-P002
- **Touches:** new `scripts/coverage.sh`, `scripts/coverage-hooks.mjs`, `scripts/testing-stand-in.mjs` (names are suggestions)
- **Follow:** this command passed in a throwaway plugin [ran, Node 22.23.5]: `node --experimental-strip-types --no-warnings --import ./scripts/coverage-hooks.mjs --test --experimental-test-coverage --test-coverage-include='hooks/reminder.ts' --test-coverage-lines=80 hooks/reminder.test.ts`. Add `schedule.ts` and its test in the same way.
  - `coverage-hooks.mjs` calls `registerHooks` from `node:module`. It sends `claude-code/testing` to the stand-in and adds `.ts` to relative imports that have no extension.
  - The stand-in re-exports `describe` and `test` from `node:test`, and builds `expect` on `node:assert/strict`. Give it only the matchers the two test files use.
- **Careful:**
  - The limit applies to all included files together, not to each one [inferred]. Run the two files separately if each must pass on its own.
  - Node must be the 22 build in `~/.local/bin`. Ubuntu's `/usr/bin/node` cannot strip TypeScript types.
  - Name the two test files. A wildcard would also pick up EXER-B003's `register.test.ts`, which needs Claude Code's own test kit.
  - Keep the scripts out of `hooks/`. `claude plugin validate` type-checks every `.ts` file in the folder; `.mjs` files were not reported in the trial [ran].

### EXER-B003
- **Touches:** `hooks/register.ts` (the empty one EXER-P001 creates); new `hooks/register.test.ts` [inferred]
- **Reuse:** `reminderText()` from `hooks/reminder.ts`, and `intervalMinutes`, `scheduleOnJoin`, `claim` and `repairFutureStart` from `hooks/schedule.ts` (built by EXER-B001/B002). Do not redo the due-time or which-session rules in the adapter. Nothing in the product repository applies (PRD NG2) [inferred]
- **Follow:** the bundled examples `band.tsx` (a `prompt.submit` hook and a toast) and `pane.test.tsx` (fakes placed beneath the plugin with `on(...)`) [read]. They are in the plugin-authoring skill's `examples/` folder, whose temporary path changes between processes; load the skill to get the current one.
- **Careful:**
  - Focus: the matcher must be the literals `on('state.set', { plugin: 'engine', key: 'focus' }, ...)`. The event is raised after the change has landed, and the hook returns `next(e)`. Read with `$.state.get({ plugin: 'engine', key: 'focus' })` and take `.value` [read, `EngineState`]
  - `session.end` with `reason: 'clear'` or `'resume'` does not end the process. The session id changes, and after a clear there is no `session.start` [read, `SessionEndInput`]. Do not cancel the timer or latch a closed flag. Read `$.session.id()` at each check and write an open record under the new id. The timer kept firing after a clear in the test kit [ran]
  - `lastSeenAt` for `scheduleOnJoin` must come from all records, closed and stale ones and (on a reload) this session's own. Read it before deleting expired records [inferred]
  - The TRD does not say what `lastUsedAt` a new record starts with. Join time is the natural choice; say so in the report [inferred]
  - `prompt.submit`: filter on `e.origin.kind`. Count the person's kinds (`composer`, `bridge`, `sdk`) and not `task-notification`, `scheduled-trigger`, `peer`, `peer-send-message` or `plugin` [read, `PromptOrigin`]. Counting `sdk` as the person, for app-hosted sessions, is [inferred]
  - `config.set`: the key is `fitloop.interval_minutes`. `await next(e)`, then save `value` unless the result has `deny` [read, `ConfigSetInput`/`ConfigSetResult`]. A folder-loaded plugin also reloads with new options, which runs `register` and `session.start` again [read, skill text]
  - Catch every error inside the timer callback. A rejected `$.store` call that escapes it failed the whole test file with "a rejection nothing handled" [ran]
  - Test kit:
    - Fake beneath the plugin: `session.start`, `session.id`, `session.surfaces`, `state.get` (focus) and `ui.toast`, plus `mock.clock` and `mock.store`.
    - `mock.store` supports `ifVersion` writes [ran].
    - A fake that must override it (lost claim, failing store) has to be registered **before** `mock.store`. Fail a store call with `{ deny }` [ran]
    - `mock.session(on)` shows whether any conversation row was added [read]
  - Each test has a 5,000 ms default limit. 90 simulated minutes of 5-second ticks took 1.4 to 2.7 s with a lighter adapter than the real one [ran]. Give long-clock tests `{ timeoutMs }`.
  - `claude plugin validate --strict` fails without `author` in `plugin.json` and `description` in `marketplace.json` [ran]. If EXER-P001 did not add them, this task's acceptance criterion cannot pass.
  - A helper that receives `$` must be declared at the top of the file (TRD section 3.3). A top-level `check($)` validated and ran [ran]; the refusal of nested ones was not retried [inferred]

### EXER-D001
- **Touches:** new `README.md` [inferred]
- **Follow:** the install lines and private-repository wording in the bundled plugin reference, `reference.md`, section "Sharing a mod" [read]
  - Terminal: `/plugin install fitloop --marketplace <owner>/<repo>`, answer `y`, then pick a scope. A settings screen follows, so the interval can be set at install.
  - Desktop app: `/plugin` does not run there. Use + next to the prompt box, then Plugins, Add marketplace, Add plugin.
  - Private repository: needs a github.com credential already on the machine (an SSH key, or `gh auth login` then `gh auth setup-git`). The install never prompts for one.
- **Careful:**
  - Update and remove commands are `claude plugin update fitloop@<marketplace>` (a restart is needed to apply it) and `claude plugin uninstall fitloop@<marketplace>` [ran `--help`]. The marketplace name is `fitloop` (TRD §3.4). Copy the minimum version from `engines` in `plugin.json`.
  - A change to a GitHub-installed plugin reaches users only as a new version or commit, followed by the update command [read, `reference.md`]
  - Check the version with `claude --version` [ran]
  - The README is the page people see on GitHub, so it starts with what the plugin does.
  - EXER-I001 (real repository name) and EXER-T002 (fixes to steps) edit this same file later. Both already run after this task, so no extra wave.

### EXER-T001
- **Touches:** `docs/review/exercise-reminder-plugin-test.md` (new), `.trd-state/exercise-reminder-plugin/evidence/live/EXER-T001/` (new), `.trd-state/exercise-reminder-plugin/evidence/live-manifest.jsonl`
- **Reuse:**
  - Record each artifact with `node .claude/lib/live-evidence.js record --state-dir .trd-state/exercise-reminder-plugin --task EXER-T001 --artifact <file> --covers <files> --shows "..."` [read: `recordWithReason()`]. It rejects a missing artifact, an empty or non-existent `--covers` path, and a line over 2048 bytes. Cover `hooks/register.ts`, `schedule.ts`, `reminder.ts`, `hooks.json` and `.claude-plugin/plugin.json` (plus `marketplace.json` for the install step).
  - If no reminder appears, run `claude --debug`. The debug log says why a hooks module did not load or a hook was skipped [read: the bundled plugin reference, "Developing one"].
  - For the before/after comparison use `claude plugin list` and `claude plugin marketplace list`.
- **Follow:** TRD §4.6 for the steps. The report gives one of its three answers (seen / automated tests only / not tested, with the reason) to every "Could Not Verify" row: 10 in the PRD, 10 in the TRD [read].
- **Careful:**
  - **Terminal tooling.** `tmux`, `screen`, `expect` and the Python modules `pyte` and `pexpect` are not installed; `script` is [ran]. Drive the sessions through a Python stdlib pty or `script`. Installing a package is a new dependency and needs the owner's approval. A literal search of raw terminal bytes can miss text split by cursor codes [inferred].
  - **Where to run.** Start the test sessions in an empty scratch directory with the absolute path in `--plugin-dir`. In this folder they load the local `.claude/`, and a session that reads the plugin's files would put the reminder text in its transcript and fail the step 4 search [inferred].
  - **Nested session.** An agent's shell carries `CLAUDECODE` and `CLAUDE_CODE_CHILD_SESSION` [ran]. Unset the `CLAUDE*` variables for the child `claude` [inferred].
  - **No key presses.** The task command needs pre-allowed permission (for example `--allowedTools`), or its permission prompt breaks step 3. Give the Bash call a timeout above the 120 s default, or "finished normally" fails for a reason unrelated to the plugin [inferred].
  - **Settings before the test** [ran]: `~/.claude/settings.json` has no `pluginConfigs` key, and `enabledPlugins` holds only `hostinger@claude-plugins-official`; the one known marketplace is `claude-plugins-official`. Restoring means uninstalling, removing the added marketplace (`claude plugin marketplace remove`), deleting the `pluginConfigs` entry, and undoing any display-mode change.
  - **Scope of the step 7 install.** `claude plugin install` defaults to user scope [ran: `--help`], so the owner's other sessions could load it and win a reminder. `-s local` from the scratch directory limits it.
  - **Folder marketplace is not an installed copy.** A folder marketplace with source `./` is read from the folder itself [read: bundled reference]. Do not report step 7 as proof of how a GitHub install behaves.
  - **Link click.** A click removes a toast [read: the `toast:` doc comment in `claude-code.d.ts`], and an agent driving a pty cannot click. Expect "not tested" for the link.
  - **Missing toast.** A toast with no `place`, drawn on the notification bar, waits behind a Claude Code warning with its timer not started [read: same comment].
  - **Evidence is committed.** Claude Code's start screen can show the account name, email and organization [inferred]. Crop or redact captures, and save search results rather than whole transcripts.
  - **Environment.** `verification.md` §1 has no row for Claude Code sessions [read]; TRD TOQ-5 covers it.
  - **Collision:** EXER-T002 appends to the same report and live manifest (serialized through EXER-I001).

### EXER-I001
- **Touches:** `README.md`; the `main` branch of `Kapilbindal1/fitloop_plugin`, which is empty and private, and where the signed-in GitHub account can write [ran: `gh repo view`]
- **Reuse:** the plugin-authoring skill's reference, "Sharing a mod" [read]: scan with `mcp__plugin-authoring__scan_secrets`, then push. Its "Install lines for the README" give the terminal, shell and desktop-app forms.
- **Replaces:** the `<owner>/<repo>` placeholder that EXER-D001 writes. Replace every occurrence.
- **Careful:**
  - A private repository installs only where git already holds a github.com credential (SSH key, or `gh auth login` then `gh auth setup-git`) [read: bundled reference].
  - An `owner/repo` install reads the default branch [inferred]. The first push to the empty repository creates it.
  - Everything committed here reaches everyone who installs the plugin, `docs/` and `.trd-state/` included [inferred]. Before making the repository public, decide whether those stay.
  - **Collision:** `README.md` is also written by EXER-D001 (creates it) and EXER-T002 (fixes it); all three are serialized by dependencies.

### EXER-T002
- **Touches:** `docs/review/exercise-reminder-plugin-test.md`, `README.md` (only if a step needed outside help), `.trd-state/exercise-reminder-plugin/evidence/live/EXER-T002/` and `evidence/live-manifest.jsonl`
- **Reuse:** only the published README's steps. Using anything else invalidates the check.
- **Replaces:** the report's "not tested" entry for installing on another computer (AC-F5.1); replace it with the result rather than adding a contradicting line.
- **Follow:** the install sequence the README should describe [read: bundled reference]: `/plugin install fitloop --marketplace <owner>/<repo>`, `y` to add the marketplace, choose a scope, the settings screen, then "Installed ... Plugin is now active." The desktop app uses + → Plugins → Add marketplace instead.
- **Careful:**
  - A person has to run this on the second computer; an agent here cannot.
  - That computer needs a Claude Code version satisfying `engines` (TRD D12) and, for a private repository, a git credential.
  - A README fix must also reach the published repository (a push, with the owner's go-ahead).
  - **Collision:** the report and live manifest are shared with EXER-T001, and the README with EXER-D001 and EXER-I001.

---

## 5. Execution Plan

### 5.1 Phase Overview

| Phase | Focus | Prerequisites | Parallelizable Sessions |
|-------|-------|---------------|------------------------|
| 1 | Skeleton and rules, with their tests | None | EXER-B001 and EXER-B002, after EXER-P001 |
| 2 | Working plugin and README | Phase 1 complete | EXER-B003 and EXER-D001 |
| 3 | Real one-minute test and report | Phase 2 complete | None |
| 4 | Publish and install from GitHub (deferred) | Phase 3 complete, and the owner's approval to push | None |

### 5.2 Session Details

**Session 1A: Skeleton and reminder text**
- Tasks: EXER-P001, EXER-B001
- Agent: @backend-implementer
- Can parallelize with: Session 1B, once EXER-P001 is done

**Session 1B: Timing rules**
- Tasks: EXER-B002
- Agent: @backend-implementer
- Can parallelize with: EXER-B001

**Session 1C: Coverage**
- Tasks: EXER-P002
- Agent: @backend-implementer

**Session 2A: Adapter**
- Tasks: EXER-B003
- Agent: @backend-implementer
- Can parallelize with: Session 2B

**Session 2B: README**
- Tasks: EXER-D001
- Agent: @backend-implementer
- Can parallelize with: Session 2A

**Session 3A: Real test and report**
- Tasks: EXER-T001
- Agent: @verify-app

**Session 4A: Publish**
- Tasks: EXER-I001
- Agent: @backend-implementer

**Session 4B: Install on another computer**
- Tasks: EXER-T002
- Agent: @verify-app
- A person must run the README steps on the second computer and report what they saw. The agent only writes the
  result into the report and fixes the README.

### 5.3 Critical Path

EXER-P001 → EXER-B002 → EXER-B003 → EXER-T001. EXER-P002 also has to finish before Phase 1 closes.

The live test comes before publishing on purpose. If it shows that toasts are cut short or missed, or that window
focus is not reported, D2 or D5 changes before anyone installs the plugin.

---

## 6. Quality Requirements

### 6.1 Testing Requirements

| ID | Type | Target | Source | Scope |
|----|------|--------|--------|-------|
| QO-1 | Unit tests | 80% | `constitution.md` Quality Gates | `reminder.ts` and `schedule.ts`, measured by Node's test runner |
| QO-2 | Integration tests | 70% | `constitution.md` Quality Gates | `register.ts`, tested through `claude plugin test`. That command reports no coverage, so the figure cannot be shown. The behaviours listed under EXER-B003 are checked instead. The constitution does not provide for this exception, and the owner has not yet approved it (TOQ-6) |
| QO-3 | End to end | The real-session test passes | `constitution.md` (`e2e-required`); PRD F6 | EXER-T001. There is no web page, so Playwright does not apply |

This repository has no CI. `claude plugin validate --strict .`, `claude plugin test .` and `scripts/coverage.sh` are
run locally at each phase gate.

### 6.2 Code Quality Standards

Strict TypeScript (`stack.md`), checked by `claude plugin validate`. ESLint and Prettier are not set up here: they
would be this repository's only packages.

### 6.3 Security Requirements

None beyond the constitution's "no secrets in code". The plugin handles no credentials, personal data or outside
input, and makes no network request. *(Replaced by `docs/TRD/connect-website.md` §6.3 on 2026-12-30: the plugin optionally handles one personal token kept in Claude Code's credential storage and makes one HTTPS request to record confirmed completions.)*

---

## 7. Risk Assessment

### 7.1 Risks Imported from PRD

| PRD Risk ID | Risk | Technical Mitigation |
|-------------|------|---------------------|
| R1 | The reminder is missed | Shown for 1 minute, the platform's maximum (D2). Judged in EXER-T001 |
| R2 | Installation fails because the repository is private | README states the access needed (EXER-D001). The chosen repository is private today |
| R3 | The other computer's Claude Code is too old | `engines` and README state the tested version (D12) |
| R4 | The plugin cannot tell which session is in view | Fallback to the most recently used session (D5). Tried in EXER-T001, then by the owner in their own terminal |

### 7.2 Technical Risks

| ID | Risk | Likelihood | Impact | Mitigation |
|----|------|------------|--------|------------|
| TR1 | In the classic terminal display the message is one line and is cut on a narrow window | Medium | Medium | The how-to comes last, so heading, activity and link survive longest (D10). On an 80-column window the link can still be cut, so EXER-T001 checks it there |
| TR2 | A toast is not drawn, for example behind a Claude Code warning, and the plugin is never told | Low | Medium | None in code: the platform gives no confirmation. EXER-T001 looks for it |

### 7.3 Contingency Plans

**R1, TR1, TR2**: done in AMEND-001. The reminder is now in the band above the prompt. A person who has collapsed
that band does not see it.
**R4**: if the owner's terminal reports nothing, AC-F1.8 already applies. If it reports wrongly, bring the choice
back to the owner.

---

## 8. Non-Goals (Scope Boundaries)

The following are **explicitly out of scope** per the PRD. Implementation agents MUST reject requests that fall into
these categories.

| PRD ID | Non-Goal | Rationale |
|--------|----------|-----------|
| NG1 | Reminders while Claude Code is closed | Would need a separate background program, which was not asked for |
| NG2 | Any connection to the FitLoop web app: accounts, API, stored activity, team challenges | Not in the request. *(Replaced in part by `docs/TRD/connect-website.md` on 2026-12-30: recording a confirmed completion is now allowed; reading account data remains excluded.)* |
| NG3 | Skip or "done" buttons, and any record of whether the exercise was done | Not in the request. Start and Snooze were excluded here until the owner asked for them on 2026-12-30 (F7). *(Replaced in part by `docs/TRD/connect-website.md` on 2026-12-30: recording a confirmed completion via `/fitloop-done` is now allowed; Skip and reminder "done" buttons remain excluded.)* |
| NG4 | Quiet hours, work hours or a daily limit on reminders | Not in the request |
| NG5 | Asking Claude to write or choose the activity | The activities are a fixed list |
| NG6 | Listing the plugin in Anthropic's public plugin directory | The owner asked for installation from GitHub |

---

## Deferred by design

These two finish the PRD's "install from GitHub" feature (F5). The repository is chosen: `Kapilbindal1/fitloop_plugin`.

| Task ID | Why it cannot run now |
|---------|----------------------|
| EXER-I001 | It follows the live test, and pushing to the repository or making it public needs the owner's go-ahead |
| EXER-T002 | Needs the published repository and a second computer. If none is available, the report lists it as untested |

---

## Verification Artifacts

None apply — this plugin has no UI design to match, no screen-to-screen journey, and no screen that shows data from an API or store.

---

## Open Questions

| ID | Question | What I assumed | Why it matters | If I'm wrong |
|----|----------|----------------|----------------|--------------|
| OQ-9 (PRD) | What if Claude Code can't tell whether its window is in view? | Show it on time in the most recently used session. Where some windows report and others don't, one known to be in view wins, and one known to be out of view is never chosen | Decides where the reminder appears in some terminals and apps | One rule in `schedule.ts` changes |
| TOQ-1 | A reminder falls due while Claude Code is closed for less than the interval. Show it on reopening, or start again? | Show it once a session is in view. The PRD says restarting must not reset the countdown | The owner may see a reminder seconds after opening Claude Code | One rule in `scheduleOnJoin` changes |
| TOQ-2 | Are the 13 shortened how-to sentences right? The catalog's "Stop if you feel pain, dizziness or discomfort" is left out | Yes, and left out to keep the reminder short | The wording is new and nobody has reviewed it | Text changes in one file |
| TOQ-3 | Is it acceptable to require the exact Claude Code version tested, or newer? | Yes (D12) | An older computer must update first | Test on the older version, then lower the number |
| TOQ-4 | The project takes work from the GitHub board. Should this plan become board issues, or be built with `/implement-trd`? | Not decided here. No issue was created | `/implement-trd` is not used for board work unless the owner asks | None: the tasks are the same |
| TOQ-5 | `verification.md` has no row for real Claude Code sessions on this computer. May the test use them? | Yes, for EXER-T001, because the owner asked for this test. It uses some of the owner's Claude allowance and briefly changes a plugin setting | The verification loop treats unlisted environments as not authorized | The live test waits for the owner |
| TOQ-6 | The constitution asks for 70% integration coverage. Claude Code's test command cannot measure `register.ts`. Is a list of tested behaviours enough? | Yes (QO-2) | It is an exception to a project rule, and only you can grant one | A way to measure `register.ts` has to be built first |
| TOQ-7 | `stack.md` names Jest for unit tests. May this repository use Node's own test runner instead? | Yes (D13), because it adds no packages | It departs from the agreed stack | Jest is added, which is a new dependency and needs your approval. EXER-P002 changes; the plugin does not |

---

## Could Not Verify

The audit of 2026-12-29 compared this plan with the PRD, the project rules and Claude Code's documentation, and ran
the manifest check on a throwaway plugin. It did not run the plugin, which is not built yet. So every row below is
still belief, not fact. The PRD's own list also still stands. EXER-T001 answers what it can from both.

| Claim | How I'd check it | Why it is still open |
|-------|------------------|----------------------|
| Window focus is reported in the owner's terminal, including between tabs or panes of one window, and is not wrong before the first change | Log the value in a real session while switching windows (EXER-T001, then the owner) | Needs the owner's terminal. The documentation says only that some terminals do not report it |
| A focus change reaches the plugin at once. The test kit cannot raise this event [ran], so automated tests cover only the 5-second check | Return to a session with a reminder waiting, and time it | Needs a real session |
| The toast shows "FitLoop" and not "fitloop". The documentation says "the plugin's name" | Look at one | Needs a real session |
| A 1-minute toast really stays for 1 minute in both terminal displays | Time it in each | Needs a real session |
| The link is still visible in the one-line display on an 80-column window | EXER-T001, step 5 | The message lengths were counted (D10). How Claude Code cuts a long line was not seen |
| The plugin hears a change made in the settings menu when it is installed from GitHub, not loaded from a folder | EXER-T002: change the interval in an open session and time the next reminder | Needs the published repository. A local install cannot settle it (§4.6, step 7) |
| Two running sessions never both win a claim | Two sessions at one minute; count the reminders | Documented, not tried with two real sessions |
| The session-end event has time to save before the process exits. If not, the 15-second refresh covers it | Close a session and read the stored record | The documentation gives 1.5 seconds by default for all such work. Whether the save fits was not tried |
| The desktop app and VS Code count as having a screen, and what focus they report | Run the plugin in each | Neither was available to this audit |
| `engines` stops an older Claude Code from installing the plugin, and how it says so | Install on an older version | No older version was tried. The documentation says the check exists only from 2.1.323, so an older one may not be stopped. The README's stated minimum covers that gap |
