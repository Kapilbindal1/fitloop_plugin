# FitLoop

FitLoop is a Claude Code plugin that reminds you to take a short exercise break while you work in Claude Code. Every 45 minutes (configurable), it shows a pop-up reminder ("It's time for exercise!") just above the prompt, with one rotating 2- or 5-minute activity, how to do it, a link to https://fitloop.whitenapp.cloud, and two choices: **Start** and **Snooze**.

Reminders appear without pausing, stopping, or changing Claude's current task and add nothing to the conversation. All open Claude Code sessions share one countdown and one activity rotation, and each reminder appears once in the session you are looking at.

## Start or Snooze

You can choose in any of three ways:

- Press `1` (Start) or `2` (Snooze) while the prompt is empty.
- Click the button.
- Press `ctrl+x` then `tab` to move to the reminder, then press `1` or `2`.

The reminder never takes the keyboard from you, so you can keep typing.

| What you do | What happens | When the next reminder comes |
|-------------|--------------|------------------------------|
| **Start** | The reminder turns into a countdown of the activity's 2 or 5 minutes, then disappears | One full interval after the countdown ends, with the next activity |
| **Snooze** | The reminder disappears | One full interval after you chose Snooze, with the same activity |
| Nothing | The reminder disappears after 1 minute | One full interval after it appeared, with the next activity |

The countdown is shown in the session where you chose Start, and the other open sessions wait for it too. FitLoop keeps no record of whether you did the exercise.

If another session has already moved the schedule on, choosing Start or Snooze just removes the old reminder.

## Prerequisites

- **Claude Code version `2.1.358` or newer.** Check your installed version with:
  ```bash
  claude --version
  ```
- **GitHub access (if the repository is private).** A private repository installs only for people who can read it on GitHub and whose machine already holds a git credential for `github.com` (an SSH key, or `gh auth login` followed by `gh auth setup-git`). The install command never prompts for GitHub credentials.

## Install

### Terminal session

At the prompt of a Claude Code terminal session, run:

```text
/plugin install fitloop --marketplace Kapilbindal1/fitloop_plugin
```

Then follow the prompts:
1. Answer `y` when asked to add the marketplace.
2. Pick a scope (user scope is first, which enables FitLoop in future sessions).
3. On the settings screen that follows, keep the default `45` minutes or enter another interval.

When finished, Claude Code reports that `fitloop` is installed and active.

### From a shell

```bash
claude plugin install fitloop --marketplace Kapilbindal1/fitloop_plugin
```

### Claude desktop app

The `/plugin` slash command does not run in the desktop app. Instead:
1. Click **`+`** next to the prompt box.
2. Choose **Plugins** → **Add marketplace** and enter `Kapilbindal1/fitloop_plugin`.
3. Choose **Add plugin** and select **FitLoop**.

(Installing FitLoop at the user scope from a terminal also loads it in local sessions started by the desktop app.)

## Changing the interval

You can change the interval in minutes without editing plugin code:

1. Run `/config` in Claude Code.
2. Find **Minutes between reminders** (`fitloop.interval_minutes`) under FitLoop's plugin settings.
3. Enter the number of minutes between reminders.

Rules for the interval value:
- **Minimum:** `1` minute (decimals such as `1.5` are accepted).
- **Maximum:** none.
- **Invalid values:** anything below `1`, blank text, or text that is not a number falls back to `45` minutes.
- **Editing settings files by hand:** keep the value inside quotes (for example `"45"` or `"1"`). Because the setting is a text field, typing an unquoted number into `settings.json` stops the plugin from loading.

The new interval is saved for later sessions and shared across open sessions.

## Updating

A change to a GitHub-installed plugin reaches your machine only after a new version or commit is published and you update:

```bash
claude plugin update fitloop@fitloop
```

Restart every open Claude Code session to apply the update. A session still running version 0.1.0 does not know about Start, and could remind you during an exercise.

## Removing

```bash
claude plugin uninstall fitloop@fitloop
```

## Limits to know

- **No reminders while Claude Code is closed.** Plugin timers run only inside open Claude Code sessions.
- **Collapsed band.** Reminders appear in the band above the prompt. If you have collapsed that band (`ctrl+x` then `ctrl+a`, or `[-]`), you will not see them until you open it again.
- **Organization policy.** An organization's Claude Code policy can block or disable plugins of this kind.
- **Window focus.** In terminals or environments where Claude Code cannot tell whether a window is in view, FitLoop shows due reminders on time in the most recently used open session.
- **Standalone.** FitLoop connects to no account, API, or database. The website link in each reminder opens only if you click it, where your terminal supports links, and FitLoop itself never visits it.
