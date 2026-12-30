# Claude Code plugin API: facts read for the exercise-reminder plugin (2026-12-29)

These are technical facts, NOT requirements. The PRD is the only source of objectives.
Read from the documentation bundled with Claude Code 2.1.358; nothing here has been run.
Verify any signature before relying on it:
- /tmp/claude-1000/bundled-skills/2.1.358/0dedb0b57df6ebe37fe1c9dc56ad0457/plugin-authoring/types/claude-code.d.ts  (API types; very long, grep it)
- /tmp/claude-1000/bundled-skills/2.1.358/0dedb0b57df6ebe37fe1c9dc56ad0457/plugin-authoring/reference.md, /tmp/claude-1000/bundled-skills/2.1.358/0dedb0b57df6ebe37fe1c9dc56ad0457/plugin-authoring/SKILL.md if present, and /tmp/claude-1000/bundled-skills/2.1.358/0dedb0b57df6ebe37fe1c9dc56ad0457/plugin-authoring/examples/ (complete modules and tests)

| Need | What the docs say |
|---|---|
| Shape | .claude-plugin/plugin.json; hooks/hooks.json = {"modules":["./register.tsx"]} (.ts allowed); hooks/register.ts exports `register: Register = (on, options) => {...}`, type from 'claude-code'. Modules have no Node or DOM; everything goes through `$` |
| Timer | `$.clock.every(ms, fn)`, `$.clock.after(ms, fn)`, `$.clock.now()`. `every` stops when the module reloads; register and session.start run again |
| Message | `$.ui.toast(text, { timeoutMs, place, key, priority })`, default 4000 ms. Leaves the transcript and the model untouched. A click removes it; pointer over it holds it. Without fullscreen rendering it is one line on the notification bar, behind Claude Code's own warnings. `place:"bar"` shows no plugin name. The docs do not say a URL in it is clickable |
| Alternative display | a `ui.render` hook on { component: 'AbovePrompt' } draws a band and can use the `Link` element (an OSC 8 hyperlink in the terminal). See examples/band.tsx |
| Window in view | engine value `focus`: 'focused' \| 'blurred' \| 'unknown' ("unknown where the terminal does not say, or there is none"). Type EngineState; read with `$.state.get` under { plugin: "engine", key: "focus" }; changes heard with on("state.set", { plugin: "engine", key: "focus" }, ...). It describes the terminal window |
| Shared data | `$.store` get/set/delete: one JSON file per plugin shared by all sessions, kept across restarts. Compare-and-set: get(key,{isVersioned:true}) gives { value, version }; set(key, value, { ifVersion }) gives { isSet, version }. Can reject if the lock is not obtained. This is what can stop two sessions showing the same reminder |
| Last-used session | on("prompt.submit", ...) fires when the person sends a prompt |
| Setting | `userConfig` in plugin.json: asked at install, a row in the config menu later. For a plugin loaded from a folder, a change reloads the module with new `options`. Not stated for an installed one |
| Checks | `claude plugin validate <folder>`; `claude plugin test <folder>` runs *.test.ts against the engine with a fake clock (mock.clock), from 'claude-code/testing'; tsc with the generated types |
| Run from a folder | `claude --plugin-dir <folder>` |
| GitHub install | .claude-plugin/marketplace.json beside plugin.json; `/plugin install <name> --marketplace <owner>/<repo>` |

Repository facts: the plugin is separate from the pnpm/Turborepo product. The repository that will hold it is
undecided (PRD OQ-2), so it should be built in a self-contained folder that can later be copied out alone.
Creating a repository, pushing, or publishing needs the owner's explicit go-ahead.
