# claude-setup

My personal Claude Code add-ons, installable on any computer.

## highlight-markers

Colors the important lines in Claude's replies: `▶ ACTION:`, `⚠ RISK:`, `★ KEY:`, `✓ DONE:`, `· FYI:` (all configurable).

- `/highlight` opens the control panel (a local page; needs Node.js)
- `/highlight on` / `/highlight off` switches it
- Settings: `~/.claude/highlight-markers.json` (written by the panel). Off until you switch it on.
- One-time setup per computer: ask Claude *"Set outputStyle to \"Highlighted\" in my user settings file ~/.claude/settings.json"*, then start a new session. (Plugins may not change settings themselves, and `/config` inside a project saves it for that project only.)

## Install on a new computer

In Claude Code:

```
/plugin install highlight-markers --marketplace <github-user>/claude-setup
```

Private repo: the computer needs a git login for github.com first (`gh auth login` then `gh auth setup-git`).

## Remove

```
claude plugin uninstall highlight-markers@claude-setup
claude plugin marketplace remove claude-setup
rm ~/.claude/highlight-markers.json
```
