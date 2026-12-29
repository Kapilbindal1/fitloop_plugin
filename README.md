# FitLoop

FitLoop is a Claude Code plugin that reminds you to take a short exercise break while you work in Claude Code. Every 45 minutes (configurable), it displays a 1-minute pop-up reminder ("It's time for exercise!") with one rotating 2- or 5-minute activity and a link to https://fitloop.whitenapp.cloud.

Reminders appear without pausing, stopping, or changing Claude's current task and add nothing to the conversation. All open Claude Code sessions share one countdown and one activity rotation, and each reminder appears once in the session you are looking at.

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

Restart Claude Code to apply the update.

## Removing

```bash
claude plugin uninstall fitloop@fitloop
```

## Limits to know

- **No reminders while Claude Code is closed.** Plugin timers run only inside open Claude Code sessions.
- **Organization policy.** An organization's Claude Code policy can block or disable plugins of this kind.
- **Window focus.** In terminals or environments where Claude Code cannot tell whether a window is in view, FitLoop shows due reminders on time in the most recently used open session.
- **Standalone.** FitLoop connects to no account, API, or database; the website link in each reminder is plain text only.
