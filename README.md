# claude-setup

My personal Claude Code add-ons, installable on any computer.

## highlight-markers

Colors the important lines in Claude's replies: `▶ ACTION:`, `⚠ RISK:`, `★ KEY:`, `✓ DONE:`, `· FYI:` (all configurable).

- `/highlight` opens the control panel (a local page; needs Node.js)
- `/highlight on` / `/highlight off` switches it
- Settings: `~/.claude/highlight-markers.json` (written by the panel). Off until you switch it on.

## Install on a new computer

1. In Claude Code, install the plugin:
   ```
   /plugin install highlight-markers --marketplace nfriedman/claude-setup
   ```
2. Ask Claude, once per computer:
   *"Set outputStyle to Highlighted in my user settings file ~/.claude/settings.json"*
   The plugin never changes your Claude settings itself; you turn this on, once.
   If you run Claude with `CLAUDE_CONFIG_DIR` (e.g. a separate personal setup), use that folder's
   `settings.json` instead; the plugin writes its style into that folder's `output-styles/`. (`/config` also works, but inside a project folder it saves the choice for that project only.)
3. Run `/highlight on` (or `/highlight` to open the panel and flip the switch).
4. Start a new session: `/exit`, then `claude` (or `claude --continue` to keep the conversation).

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
# with CLAUDE_CONFIG_DIR: also rm "$CLAUDE_CONFIG_DIR/output-styles/highlighted.md"
```
Then remove the `"outputStyle": "Highlighted"` line from `~/.claude/settings.json` (or ask Claude to).
