# claude-setup

My personal Claude Code add-ons, installable on any computer.

## highlight-markers

Colors the important lines in Claude's replies: `▶ ACTION:`, `⚠ RISK:`, `★ KEY:`, `✓ DONE:`, `· FYI:` (all configurable).

- `/highlight` opens the control panel (a local page; needs Node.js)
- `/highlight on` / `/highlight off` switches it
- Settings: `~/.claude/highlight-markers.json` (written by the panel). Off until you switch it on.

## Install on a new computer

1. **Private repo only:** sign in to GitHub on that computer first: `gh auth login`, then `gh auth setup-git`.
2. In Claude Code, install the plugin:
   ```
   /plugin install highlight-markers --marketplace nfriedman/claude-setup
   ```
3. Ask Claude, once per computer:
   *"Set outputStyle to Highlighted in my user settings file ~/.claude/settings.json"*
   (Plugins may not change settings themselves, and `/config` inside a project saves it for that project only.)
4. Run `/highlight on` (or `/highlight` to open the panel and flip the switch).
5. Start a new session: `/exit`, then `claude` (or `claude --continue` to keep the conversation).

## Sessions that were already running

Sessions started before the install or an update don't have the newest version yet. In each one:

1. Run `/reload-plugins` to load the latest plugin (this is what colors the lines).
2. If Claude still doesn't use the markers, restart it: `/exit`, then `claude --continue`.
   The marker rules are read when a session starts.

## What applies when

| Change | When it shows up |
|---|---|
| Colors (in the panel) | Right away, in every open session |
| On/off, which markers, when Claude uses them | New sessions |
| A new version of the plugin | After `/reload-plugins` or a new session |

## Update

```
/plugin update highlight-markers@claude-setup
```
Then `/reload-plugins` in open sessions.

## Remove

```
claude plugin uninstall highlight-markers@claude-setup
claude plugin marketplace remove claude-setup
rm ~/.claude/highlight-markers.json ~/.claude/output-styles/highlighted.md
```
Then remove the `"outputStyle": "Highlighted"` line from `~/.claude/settings.json` (or ask Claude to).
