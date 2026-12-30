# FitLoop Exercise-Reminder Plugin — Live Test Report (EXER-T001)

**Date:** 2026-12-29  
**Claude Code version tested:** `2.1.358`  
**Node version (coverage):** `v22.23.5`  
**Plugin folder:** `/home/innow8/fitloop_plugin`

This report summarizes what was actually seen in live Claude Code sessions, what was only covered by automated tests, and what was not tested (with the reason for each).

---

## 1. Key Findings for the Owner

1. **Reminders work mid-task without interrupting Claude or entering the conversation.** At a 1-minute interval, three consecutive reminders with three different rotating activities appeared while Claude was executing a 28-step (~2.5-minute) Bash task. Zero keys were pressed after submitting the prompt, the task ran cleanly to `TICK 28` and `ALL_DONE`, and searching the 391 KB saved session transcript found **0** occurrences of `"It's time for exercise!"` and **0** occurrences of `fitloop.whitenapp.cloud`.
2. **Plugin name shown is lowercase `fitloop`, not `FitLoop`.** Even though `.claude-plugin/plugin.json` sets `"displayName": "FitLoop"`, Claude Code 2.1.358 displayed lowercase **`fitloop`** in the toast box header, in the `/config` row label (`Minutes between reminders · fitloop`), and in `claude plugin list` (`fitloop@fitloop`). Typing `FitLoop` in `/config` search did match the setting.
3. **80-column display keeps the link intact, but truncates the how-to sentence.** In an 80-column terminal, Claude Code drew a floating multi-line toast box (~42 columns wide, 3 body lines):
   ```text
   ╭────────────────────────────────────────╮
   │ fitloop                                │
   │ It's time for exercise! Seated shoulder│
   │ rolls (2 min)                          │
   │ https://fitloop.whitenapp.cloud Roll y…│
   ╰────────────────────────────────────────╯
   ```
   The heading, activity name, duration, and complete URL (`https://fitloop.whitenapp.cloud`) were all visible and uncut. Only the how-to sentence at the end was cut after 6–8 characters (`Roll y…`, `Hold y…`, `Lean g…`). If you want the full how-to sentence always visible, the TRD contingency plan (TR1) is to switch from a toast to an `AbovePrompt` band.
4. **Toast duration is 60 seconds.** Measured live with a 5-minute interval so no second toast replaced it: the toast began fading at `+59.63s` and cleared completely at `+60.13s`.
5. **Multi-session focus routing, waiting while blurred, instant wakeup on return, and restart persistence all worked live.** With simulated terminal focus escape codes (`ESC[I` / `ESC[O]`) across two simultaneous sessions:
   - Focused Session A received the reminder; blurred Session B received none (zero duplicates).
   - While both sessions were blurred past the 1-minute mark (72 seconds), neither session showed a reminder and the store's `next` counter did not advance.
   - Sending focus-in to Session B displayed the waiting reminder in **0.4 seconds** (confirming immediate wakeup via `state.set`, without waiting for the 5-second poll).
   - After changing the interval to **5 minutes** via `/config`, closing all sessions for **55.0 seconds** (> 45-second stale threshold), and reopening a fresh session before due time, the countdown (`countFrom`) and rotation (`next`) survived untouched and the expected activity (`Seated side stretch`) appeared at `+4.72s` past the exact 5-minute mark (within the 5-second check interval).
6. **Implementation note (`lastUsedAt`).** A newly joined session initializes `lastUsedAt` to its join timestamp (and preserves an existing fresh record's `lastUsedAt` across hot reloads).
7. **Owner settings restored.** After uninstalling the local-scope test install and removing the temporary local marketplace, `~/.claude/settings.json` was verified byte-identical to its pre-test backup, and `claude plugin list` and `claude plugin marketplace list` match their pre-test state.

---

## 2. What Was Seen Live (with Evidence)

All live runs were executed in an isolated scratch directory with `CLAUDE*` environment variables unset. Evidence is stored under `.trd-state/exercise-reminder-plugin/evidence/live/EXER-T001/` and recorded in `.trd-state/exercise-reminder-plugin/evidence/live-manifest.jsonl`:

| Run | Evidence Artifact | What Was Observed |
|-----|-------------------|-------------------|
| Run 1 (Steps 1–5) | `run1-midtask-80col.json`, `run1-screen-captures.txt` | Loaded via `--plugin-dir` in an 80-col PTY. Changed `interval_minutes` to `"1"` through `/config` (`settings.json` updated `fitloop@inline`, store updated `"interval": 1`). Submitted a 28-step Bash task (`--allowedTools Bash`), pressed no further keys. Saw 3 consecutive reminders 60.0s apart (`Seated shoulder rolls`, `Standing calf raises`, `Seated side stretch`), two mid-task while `Spinning…`. Task reached `TICK 28` and `ALL_DONE`. Transcript search: 0 hits for heading or URL. `session.end` wrote `"isOpen": false` on exit. `curl -sI -L https://fitloop.whitenapp.cloud` returned `307 -> /welcome` and `200 OK`. |
| Run 2 (Step 6) | `run2-multi-session-and-restart.json` | Two simultaneous sessions with simulated PTY focus codes (`ESC[I` / `ESC[O]`). Session A (focused) got Reminder #1 (`next: 0 -> 1`); Session B (blurred) got none. Both blurred for 72s past due: 0 reminders shown, `next` stayed 1. Focused Session B: Reminder #2 (`Standing calf raises`, `next: 1 -> 2`) appeared in `0.4s`; Session A got none. Changed interval to `5` minutes via `/config`; Reminder #2 self-dismissed at `+59.63s`–`+60.13s`. Closed both sessions (`isOpen: false` saved for both) for `55.0s` (> 45s). Reopened Session C with 171.3s left: expired session records cleaned up, `countFrom` and `next: 2` preserved, and `Seated side stretch` appeared `+4.72s` after the noted 5-minute due time. |
| Run 3 (Step 7) | `run3-local-marketplace-and-cleanup.json` | Added `/home/innow8/fitloop_plugin` as a local folder marketplace and installed `fitloop@fitloop` at `-s local` from the scratch directory (`claude plugin list` showed `Read from: /home/innow8/fitloop_plugin`). Launched `claude` without `--plugin-dir`, changed interval to `"1"` via `/config`, and observed `Seated shoulder rolls` arrive on time (`+47.01s` after `/config`, `62.47s` after session start). Uninstalled plugin, removed marketplace, deleted temporary store files, and verified `~/.claude/settings.json` byte-identical to backup. **Caveat:** a folder marketplace with `"source": "./"` reads from the folder itself, so this does **not** test a GitHub-installed copy (covered by deferred task `EXER-T002`). |

---

## 3. What Was Only Covered by Automated Tests

Run commands: `claude plugin test .` (29/29 passing), `./scripts/coverage.sh` (`hooks/reminder.ts`: 100% line coverage; `hooks/schedule.ts`: 100% line & 100% branch coverage), `claude plugin validate --strict .` (passed with 0 warnings/errors).

- **Default 45-minute interval and 90-minute second reminder** (simulated clock in `hooks/register.test.ts`; no real 45-minute wait was run).
- **Full 13-activity rotation and wrap-around** (13 distinct activities before repeating #1 on position 14, negative/non-finite position handling, exact wording and AC-N1 check in `hooks/reminder.test.ts`).
- **All interval parsing edge cases** (`1`, `1.5`, `100000`, `0`, `0.5`, `-3`, blank, `"abc"`, `"45abc"`, non-strings falling back to `45` in `hooks/schedule.test.ts`).
- **Closure longer than the interval** (restarting countdown while keeping rotation position) and **missed multiple intervals while blurred** (showing only one reminder on return, next due a full interval later).
- **Unknown-focus tie-breaking** (yielding to a focused session, picking the most recently used open unknown session, ignoring closed and >45s stale sessions, equal-timestamp tie-breaking via conditional write).
- **Lost conditional write (`ifVersion` race)** (showing nothing when another session wins `store.set`).
- **Headless / no-screen sessions** (`surfaces() === []` showing nothing).
- **`/clear` continuity** (`session.end` with `reason: 'clear'` closing old session record and continuing under the new session id while keeping `lastUsedAt`).
- **Clock moved backwards (`repairFutureStart`)** (replacing future `countFrom` with `now`, keeping rotation, showing no toast).
- **Failing store resilience** (dropped checks retry on recovery; prompts pass through unchanged without calling `$.store`; non-human prompt origins ignored for `lastUsedAt`).

---

## 4. What Was Not Tested (and Why)

| Item | Reason Not Tested |
|------|-------------------|
| Real 45-minute default wait | Did not wait 45 real wall-clock minutes in a live session; covered live at 1 minute and 5 minutes, and at 45 and 90 simulated minutes in automated tests. |
| Clicking the URL in a toast | An automated PTY driver cannot perform mouse clicks in a terminal emulator or browser. (Reachability of `https://fitloop.whitenapp.cloud` was verified via `curl -sI -L`.) |
| Window focus in the owner's actual terminal (including tabs/panes and initial state before first focus switch) | Live Run 2 simulated terminal focus codes (`ESC[I` / `ESC[O]`) inside a Python PTY. Whether the owner's real terminal emits these codes — especially across tabs or split panes — must be checked in the owner's own terminal. |
| Classic (non-fullscreen / notification-bar) terminal display mode | Claude Code 2.1.358 in our PTY rendered the floating toast box. Classic single-line notification-bar rendering and toast duration in that mode were not exercised separately. |
| Claude desktop app and VS Code extension | Neither the desktop app nor the VS Code extension is available in this headless Linux test environment. |
| Computer sleep and wake past an interval | Cannot suspend/sleep the host machine during an automated test run. |
| Installing from GitHub (`Kapilbindal1/fitloop_plugin`) on a second computer that has never had the plugin (AC-F5.1, EXER-T002) | Deferred by design: pushing to GitHub (`EXER-I001`) requires owner approval, and verifying a fresh install requires a second computer. |
| Changing `/config` in an already-open session for a **GitHub-installed** copy | Requires a published GitHub install (`EXER-T002`); Step 7 used a local folder marketplace, which reads directly from the folder. |
| `engines` enforcement on an older Claude Code version (< 2.1.358) | Only Claude Code `2.1.358` is installed on this machine. |
| Real `/clear` inside a live interactive session | Covered in automated tests (`hooks/register.test.ts`), not executed separately in the live PTY runs. |

---

## 5. PRD "Could Not Verify" Checklist (All 10 Rows)

| # | PRD Claim | Status | Notes |
|---|-----------|--------|-------|
| 1 | An on-screen message appears while Claude is in the middle of a task, and the task carries on | **Seen live** | Run 1: Reminders #1 and #2 appeared while Claude ran the 28-step Bash task; task completed to `TICK 28` / `ALL_DONE` with zero key presses. |
| 2 | The message leaves the conversation and Claude untouched | **Seen live** | Run 1: 0 matches for `"It's time for exercise!"` and `fitloop.whitenapp.cloud` in the 391 KB session JSONL transcript. Also checked in automated tests (`mock.session().appended() === []`). |
| 3 | A web address in the message can be clicked | **Not tested** | PTY automation cannot click terminal links. `curl -sI -L https://fitloop.whitenapp.cloud` confirmed HTTP `307 -> /welcome` (`200 OK`). |
| 4 | Changing the interval takes effect in a session already open (installed plugin) | **Not tested (for GitHub install)** | Seen live for `--plugin-dir` (Runs 1–2) and local folder marketplace install (Run 3), but a local folder marketplace reads from the folder itself. GitHub-installed copy remains untested until `EXER-T002`. |
| 5 | Version 2.1.287 is enough in the terminal | **Not tested** | Only Claude Code `2.1.358` is available here; `engines` and `README.md` require `>=2.1.358` per D12. |
| 6 | Reminders appear in the desktop app and the VS Code extension | **Not tested** | Neither app is available in this test environment. |
| 7 | What happens to the timer when the computer sleeps and wakes | **Not tested** | Host machine cannot be slept during the test run (design uses wall-clock comparison via `$.clock.now()` every 5s, so waking past due time should show one reminder on the next check). |
| 8 | `/plugin install fitloop --marketplace <owner>/<repo>` installs the finished plugin on another computer | **Not tested** | Deferred by design (`EXER-I001` needs push approval; `EXER-T002` needs a second computer). |
| 9 | Claude Code reports which session's window is in view, and does so in the owner's terminal | **Not tested (in owner's terminal)** | Seen live with simulated PTY focus codes (`ESC[I` / `ESC[O]`) in Run 2 (before any focus code, `focus` was `"unknown"`). Owner's actual terminal emulator (and tabs/panes) remains to be checked by the owner. |
| 10 | Sessions running at the same time can share one countdown without showing a reminder twice | **Seen live** | Run 2: Two live sessions shared one store and countdown; each reminder appeared once in the focused session and zero times in the blurred session. |

---

## 6. TRD "Could Not Verify" Checklist (All 10 Rows) + Default 45-Minute Wait

| # | TRD Claim | Status | Notes |
|---|-----------|--------|-------|
| 1 | Window focus is reported in the owner's terminal, including between tabs or panes of one window, and is not wrong before the first change | **Not tested (in owner's terminal)** | In our PTY, focus reported `"unknown"` before any focus code was sent (never falsely `"focused"` or `"blurred"`), and switched accurately to `"focused"`/`"blurred"` on simulated `ESC[I]`/`ESC[O]`. Real behavior in the owner's terminal/tabs/panes still needs an owner check. |
| 2 | A focus change reaches the plugin at once (not waiting for the 5-second check) | **Seen live** | Run 2: Waiting reminder appeared `0.4s` after sending `ESC[I]` to Session B. |
| 3 | The toast shows "FitLoop" and not "fitloop" | **Seen live — FALSE (`fitloop` shown)** | Runs 1–3: Claude Code 2.1.358 showed lowercase `fitloop` in the toast header, `/config` row label, and `claude plugin list`, despite `"displayName": "FitLoop"` in `plugin.json`. |
| 4 | A 1-minute toast really stays for 1 minute in both terminal displays | **Seen live (floating box only); Not tested (classic bar)** | Run 2: In the floating toast box, the toast faded at `+59.63s` and cleared at `+60.13s`. Classic single-line notification-bar mode was not exercised. |
| 5 | The link is still visible in the one-line display on an 80-column window | **Seen live (floating box); Not tested (classic one-line bar)** | Run 1 (80 columns): In the floating box, `https://fitloop.whitenapp.cloud` was completely visible and uncut; the how-to sentence was truncated after 6–8 chars. Classic one-line display mode was not exercised. |
| 6 | The plugin hears a change made in the settings menu when installed from GitHub, not loaded from a folder | **Not tested** | Deferred to `EXER-T002` (requires published GitHub repository; Step 7 local folder install reads directly from disk). |
| 7 | Two running sessions never both win a claim | **Seen live (with focus split) + Automated tests** | Run 2 showed zero duplicates across two live sessions (one focused, one blurred). Simultaneous same-tick contention (`ifVersion` rejection) was verified in `hooks/register.test.ts`; two simultaneously focused real sessions racing at the exact same millisecond were not forced live. |
| 8 | The `session.end` event has time to save before the process exits | **Seen live** | Runs 1 & 2: After exiting sessions, reading the store JSON confirmed `"isOpen": false` and updated `"lastSeenAt"` were saved before exit in every run. |
| 9 | The desktop app and VS Code count as having a screen, and what focus they report | **Not tested** | Neither app is available in this test environment. |
| 10 | `engines` stops an older Claude Code from installing the plugin, and how it says so | **Not tested** | No older Claude Code binary is installed on this machine. |
| — | **Default 45-minute wait (TRD §4.6 step 8)** | **Automated tests only / Not tested live** | Did not wait 45 real minutes in a live session. Verified at 1 minute and 5 minutes live, and at 45 and 90 simulated minutes in `hooks/register.test.ts`. |

---

## 7. Start and Snooze (AMEND-001, 2026-12-30)

The reminder now appears in the band above the prompt, so findings 3 and 4 above describe the old toast. One real
session, 80 columns wide, 1-minute interval, no task running. Evidence:
`.trd-state/exercise-reminder-plugin/evidence/live/AMEND-001/start-snooze-80col.txt`.

- **Seen live:** the whole reminder uncut; `2` on an empty prompt removes it and the same activity returns one
  interval later; `1` starts a 2-minute countdown that updates on screen and clears at zero; the next reminder, with
  the next activity, comes one interval after that.
- **Automated tests only:** the reminder leaving at 60 seconds, a press after another session moved the schedule on,
  a locked store, and a double press.
- **Not tested:** mouse clicks and `ctrl+x` `tab`, the new band while Claude is mid-task, two real sessions during a
  countdown, `/clear` during a countdown, and the desktop and VS Code apps.
