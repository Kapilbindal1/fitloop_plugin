# FitLoop

FitLoop is a Claude Code plugin that reminds you to take a short exercise break while you work in Claude Code. Every 45 minutes (configurable), it shows a pop-up reminder ("It's time for exercise!") just above the prompt, with one rotating 2- or 5-minute activity, how to do it, a link to https://fitloop.whitenapp.cloud, and two choices: **Start** and **Snooze**.

Reminders appear without pausing, stopping, or changing Claude's current task and add nothing to the conversation. All open Claude Code sessions share one countdown and one activity rotation, and each reminder appears once in the session you are looking at.

Optionally, you can connect the plugin to your FitLoop account so you can record finished exercises from Claude Code with `/fitloop-done`.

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

The countdown is shown in the session where you chose Start, and the other open sessions wait for it too. Reminders, Start, Snooze, and a timer reaching zero record nothing on their own — an exercise is only recorded if you connect your FitLoop account and confirm it with `/fitloop-done`.

If another session has already moved the schedule on, choosing Start or Snooze just removes the old reminder.

## Connecting to the FitLoop website (optional)

Connecting is optional. Without a token, reminders, Start, and Snooze work on their own and the plugin makes no network requests.

To record completed exercises in your FitLoop account:

1. Open **Today** on https://fitloop.whitenapp.cloud on a wide screen, press **Connect Claude Code**, name this computer (for example "Work laptop"), and press **Create token**.
2. Copy the token (it is shown only once).
3. In Claude Code, run:
   ```text
   /plugin configure fitloop@fitloop
   ```
4. Move down (`↓`) to **FitLoop website token**, paste the token (it is hidden with `*` as you enter it), and press `Enter` to save.
5. Restart Claude Code so every open session picks up the token. (`/reload-plugins` does not reload hook module options.)

**Claude desktop app:** `/plugin` does not run in the desktop app. Run `/plugin configure fitloop@fitloop` in a Claude Code terminal session (user scope applies to local desktop sessions too). Do not pass your token on a shell command line.

**Where your token is kept:** FitLoop stores the token in Claude Code's own credential storage, never in `settings.json` and never in the plugin's ordinary data file. On Linux, Claude Code stores it in `~/.claude/.credentials.json`, a plain file readable only by your user account (`0600`). The token can only record completed exercises in its own account; it cannot read or change your account.

**Replacing a token:** You can replace a saved token without reinstalling the plugin. Create a new token on https://fitloop.whitenapp.cloud, run `/plugin configure fitloop@fitloop`, paste the new token into **FitLoop website token**, and restart Claude Code.

**Disconnecting:** Uninstalling the plugin does not revoke the token. To disconnect a computer, open **Profile → Connected computers** on https://fitloop.whitenapp.cloud and press **Revoke**. Revoking stops the token right away and keeps exercises you already recorded.

## Recording a finished exercise with `/fitloop-done`

1. Press **Start** on a reminder and let the 2- or 5-minute timer reach zero while at least one Claude Code session is open.
2. Within **5 minutes** of the timer finishing, run:
   ```text
   /fitloop-done
   ```

`/fitloop-done` takes no exercise name — it records the exercise whose timer finished most recently on your computer, using the time the timer finished. It runs right away (including while Claude is working on a task), replies with a pop-up toast, adds nothing to the conversation Claude reads, and does not change when the next reminder comes.

Nothing is recorded, and the reply tells you why, when:
- No token is saved, or the website refuses it (`Not recorded. Open Today on fitloop.whitenapp.cloud, press Connect Claude Code, and give the new token to the plugin.`).
- The timer is still running (`<Exercise> is still running: mm:ss left. Run /fitloop-done when it finishes.`).
- The timer finished more than 5 minutes ago (`Not recorded: <Exercise> finished more than 5 minutes ago. /fitloop-done works for 5 minutes after the timer finishes.`).
- Claude Code was closed when the timer ran out (`Not recorded: Claude Code was closed when the timer for <Exercise> ran out.`).
- No exercise was started yet, or the last reminder was ignored or snoozed (`Nothing to record yet. Press Start on a reminder, then run /fitloop-done when its timer finishes.`).
- The exercise was already recorded (`<Exercise> is already recorded.`) or already saved to send (`<Exercise> is already saved. It will be sent when FitLoop can be reached.`).

**When FitLoop cannot be reached:** If FitLoop cannot be reached or does not confirm, `/fitloop-done` saves the exercise (`Saved, not yet recorded: <Exercise>. FitLoop can't be reached right now. It will be sent while Claude Code is open, within 24 hours.`). Saved exercises survive closing Claude Code and are retried while a Claude Code session is open, keeping each exercise's original finish time. If a saved exercise cannot be sent within 24 hours, or its token is revoked or replaced before it is sent, it is dropped and a pop-up tells you which one.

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
3. On the settings screen that follows, keep the default `45` minutes or enter another interval. Leave **FitLoop website token** empty if you want reminders without connecting (you can add a token later with `/plugin configure fitloop@fitloop`).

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

Restart every open Claude Code session to apply the update. A session still running version 0.1.0 does not know about Start and could remind you during an exercise. An exercise started by a session still running version 0.2.0 has no exercise id and cannot be recorded with `/fitloop-done`.

## Removing

```bash
claude plugin uninstall fitloop@fitloop
```

If you connected your FitLoop account, also revoke the computer's token under **Profile → Connected computers** on https://fitloop.whitenapp.cloud.

## Limits to know

- **No reminders or retries while Claude Code is closed.** Plugin timers and background retries run only inside open Claude Code sessions.
- **Collapsed band.** Reminders appear in the band above the prompt. If you have collapsed that band (`ctrl+x` then `ctrl+a`, or `[-]`), you will not see them until you open it again.
- **Organization policy.** An organization's Claude Code policy can block or disable plugins of this kind.
- **Window focus.** In terminals or environments where Claude Code cannot tell whether a window is in view, FitLoop shows due reminders on time in the most recently used open session.
- **Website connection.** Without a saved token, FitLoop makes no network requests. With a token, FitLoop contacts only `https://fitloop-api.whitenapp.cloud` when you run `/fitloop-done` or while a confirmed exercise is waiting to be sent. The website link in each reminder opens only if you click it, where your terminal supports links.
- **Other installed plugins.** In Claude Code 2.1.358, another installed plugin that hooks `http.fetch` can read the `Authorization` header while FitLoop sends a completion. The FitLoop token is limited to recording completed exercises and can be revoked at any time on the website.
