# Brief: connect the Claude Code plugin to the FitLoop website

**Source**: session conversation, 2026-12-30. Transcript:
`/home/innow8/.claude/projects/-home-innow8-fitloop-plugin/4c9f6caa-db19-49f2-850a-a38138a2c221.jsonl`

No written source document exists. The first section is everything the owner said on this.
The facts section is what the owner asked to have checked first; it is not a list of requirements.

## The owner's words, verbatim (`/create-prd`)

> Connect my FitLoop Claude Code plugin to my FitLoop website.
>
> - Add a "Connect Claude Code" button on the website that creates a personal
>   token for the logged-in user, with an option to revoke it.
> - Let the plugin save that token safely on the user's computer.
> - Add a /fitloop-done command that sends the completed exercise to the website.
> - Mark it completed in the account that owns the token, even if the Claude
>   Code email is different.
> - Don't count a reminder as completed, and don't record the same one twice.
>
> First check how my website handles login and saves exercises, then show me
> your plan before changing anything.

## Settled

| What | Where it was settled |
|---|---|
| A "Connect Claude Code" button on the website creates a personal token for the signed-in user; the user can revoke it | Request, bullet 1 |
| The plugin saves the token safely on the user's computer | Request, bullet 2 |
| `/fitloop-done` sends the completed exercise to the website | Request, bullet 3 |
| The completion goes to the account that owns the token, whatever the Claude Code email is | Request, bullet 4 |
| A reminder alone is never a completion; the same one is never recorded twice | Request, bullet 5 |
| The plan is shown before any code changes. This PRD is that plan; nothing is built from it until the owner says so | Request, last paragraph |

## Superseded

| Earlier position | Replaced by | Why |
|---|---|---|
| Plugin PRD (`docs/PRD/exercise-reminder-plugin.md`) NG2: no connection to the web app's accounts, API or stored activity | This request, for recording a completion only. The rest of NG2 (team challenges in the plugin, etc.) was not reopened | The owner asked for it |
| Same PRD, NG3: no "done" button and no record of whether the exercise was done | This request, through `/fitloop-done`. Skip was not reopened | The owner asked for it |

## Raised, not adopted

None.

## Facts checked in the code on 2026-12-30

Two repositories: the plugin is `/home/innow8/fitloop_plugin`; the website is
`/home/innow8/Documents/GitHub/fitloop` (called "website:" below).

**Login**
- People sign in through Supabase Auth. The web app sends the Supabase access token as a Bearer token on every API call (website: `apps/web/src/lib/api.ts`).
- The API verifies it and maps its subject to one `User` row (website: `apps/api/src/identity/provisioning-resolver.ts`). Every service then uses only that `userId`; email is not used to pick the account, except to restore a deleted account.
- `verify` accepts only signed-in Supabase tokens. There is no personal or API token of any kind today, no table for one, and every `/v1` route needs a signed-in user (`apps/api/src/common/access.guard.ts`). Route levels are `user`, `org_admin`, `operator`; there is no "this token may only do X" level. A personal token accepted as an ordinary login would reach meals, profile and account deletion too.
- A deleted account (either kind of deletion) is refused by the identity step on every request. A new kind of token must meet the same check.
- Precedent for secrets shown once and stored only as a keyed hash: group invites (`apps/api/src/invites/invite-secrets.ts`; claim `inviteShownOnce` in `docs/privacy-claims.md`).
- General limit: 120 requests a minute per user (`apps/api/src/common/rate-limit.ts`).

**Saving exercises**
- `POST /v1/activity-events` with `{ activityId, action: "complete", occurredAt }` and an `Idempotency-Key` header (`apps/api/src/activity-events/activity-events.service.ts`, `packages/contracts/src/activity-events.ts`). A suggestion id is optional, so an exercise that did not come from the website can be recorded today.
- `(userId, idempotencyKey)` is unique in the database. The same key with the same payload returns the original record; the same key with a different payload, including a different time, is refused with 422. A retry must therefore resend the original time.
- `occurredAt` is held to the 24 hours before the server receives it.
- A completion counts in Today's totals, and in any open challenge the user has joined and agreed to share with (`challenge-scoring.hook.ts`). It is also read by the suggestion engine and is in the personal data export.
- Parent rule: only a completion the user confirms is recorded; a timer reaching zero records nothing (website: `docs/PRD/fitloop.md` AC-F5.2; `docs/TRD/timer-finished-complete.md` O2).
- All 13 plugin activities have the same name and length as a website activity (`packages/db/seed/activities.v1.json`), but the plugin holds no website ids.

**Plugin and Claude Code (2.1.358)**
- The plugin keeps reminders in a store shared by all sessions. It gives no reminder an id today and keeps no history of them; Start and Snooze exist since 0.2.0 (`hooks/schedule.ts`, `hooks/register.tsx`).
- A plugin can register a slash command and make HTTP requests (bundled type file).
- A plugin setting marked `sensitive` is masked on entry and kept in Claude Code's credential store rather than `settings.json`: the macOS Keychain, or `~/.claude/.credentials.json` where no supported keychain exists (public plugin and settings references, read 2026-12-30). Whether that file is encrypted is not documented. On the owner's Linux computer the file exists and only its owner can read it (mode 600). The plugin's ordinary store is a plain file.
- The sensitive setting is not shown in `/config`. How a person changes or clears it later is not documented. That a plugin's code can read it follows from the type file; it has not been tried.
- Text typed at the Claude Code prompt can be kept in the transcript, so a token pasted there would be stored in plain text (belief; not tried).

**Deployment**
- Web app: https://fitloop.whitenapp.cloud. API: `fitloop-api.whitenapp.cloud` (website: `deploy/README.md`). Which version is live was not checked.

**State of the website repository**
- On `main` with 157 uncommitted entries, including the login and account-deletion files this work would also change (`apps/api/src/identity/*`, `apps/api/src/me/*`), from the account-restore work. They are the owner's and must not be disturbed.
- An unbuilt PRD, `docs/PRD/desktop-break-widget.md` (uncommitted), rules that the desktop widget signs in with a short-lived, single-use code "never a reusable credential", and that a finished countdown counts as completed. Both rulings are for the widget only. This request asks for a personal token and an explicit command, so they do not carry over; the difference should be recorded, not resolved by changing either.

**Rules that apply** (website and plugin `constitution.md`): changes to login or authorization and to the database need the owner's approval; every privacy claim in the interface needs a test; no individual activity is visible to employers or organizers. `process.md` in the website repository: work there comes from GitHub issues, and auth work waits for approval in the issue.

## Defaults suggested to the author (owner has not confirmed; mark each as assumed)

- The token can do one thing: record a completed exercise. It cannot read anything or change the account. Reason: least harm if it leaks, and nothing else was asked for.
- The token is shown once and FitLoop keeps only a form it cannot show again.
- It works until revoked or the account is deleted. No expiry was asked for.
- One active token per account; to make another, revoke the first. Consequence for someone with two computers: they need the same token on both, or to replace it. A real owner question.
- The button goes on the Profile page. Conventional; it is where account controls are.
- `/fitloop-done` takes no exercise name. It records the exercise in the most recent reminder, whether or not Start was pressed, unless that reminder was snoozed or already recorded; then it records nothing and says so. The reply names the exercise, so a wrong one is noticed. Whether Start should be required is a real owner question.
- Nothing is sent when a countdown ends.
- If the website cannot be reached, the command says it was not recorded, and running it again is safe. No automatic background retry.

## Added 2026-12-30, after the request

- The owner's answers during `/refine-prd` are in the PRD, section 8, "Confirmed grounding". They override the defaults above.
- A test with a throwaway plugin settled how a token is entered, stored and replaced: PRD Appendix A, "Saving a token".
