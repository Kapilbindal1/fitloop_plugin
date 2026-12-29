# Brief: FitLoop exercise-reminder plugin for Claude Code

Defined in session, 2026-12-29. The owner's request, verbatim (from the `/create-prd` arguments):

> Create a Claude Code plugin called FitLoop that reminds me to exercise.
>
> - Every 45 minutes, show "It's time for exercise!" with one short activity.
> - Show the reminder even if Claude is in the middle of a task, and don't
>   pause or change that task.
> - Rotate through different activities and include a link to my website: [URL].
> - Let me change the time interval.
> - Make it installable on other computers from GitHub, and give me the
>   install steps.
> - Test it with a 1-minute interval and tell me what you couldn't test.

## Settled

| What | Where it was settled |
|---|---|
| Everything in the quoted request above, and nothing beyond it | `/create-prd` arguments |

## Superseded

None. The request was made once and not revised.

## Raised, not adopted

None.

## Unresolved in the request

- `[URL]` was left as a literal placeholder. The owner has not said what the website address is.

## Context found in session (facts, NOT requirements)

- This is a separate small deliverable from the FitLoop web app. The request does not mention
  the web app, its API, accounts or data.
- `gh repo view` on 2026-12-29: `Kapilbindal1/fitloop` is PRIVATE. Someone without access to a
  private repository cannot install a plugin from it. The request does not say which repository
  should hold the plugin.
- Claude Code installed here: 2.1.358. Its bundled plugin documentation and type file describe:
  repeating timers (`$.clock.every`), on-screen toasts (`$.ui.toast(text, { timeoutMs, place, ... })`),
  install-time options (`userConfig` in `plugin.json`, also editable later in the config menu), and
  installing from GitHub with `/plugin install <name> --marketplace <owner>/<repo>` when the
  repository holds `.claude-plugin/marketplace.json`. Documented, not yet exercised here: in
  particular, a toast appearing while a task is running has not been observed.
- The same documentation says a plugin's timers run inside a Claude Code session, and restart
  when the plugin reloads. So no reminder appears when Claude Code is not open.
