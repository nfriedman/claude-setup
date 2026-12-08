import type { Register } from 'claude-code'

// highlight-markers
//  - Adds rules to Claude's instructions so it starts important lines with markers (▶ ACTION:, ⚠ RISK: …)
//  - Redraws finished reply blocks so those lines are colored
//  - /highlight          opens the control panel (a local web page)
//  - /highlight on|off   switches it without opening anything
// Settings live in ~/.claude/highlight-markers.json (the panel writes it). Off by default.

type Category = {
  id: string; marker: string; when: string; example: string
  color: string; background: string; bold: boolean; dim: boolean
  scope: 'line' | 'label'; enabled: boolean
}
type Config = {
  enabled: boolean
  categories: Category[]
  rules: { frequency: 'sparingly' | 'normal' | 'often'; actionsLast: boolean; maxMarked: number; extra: string }
}
type Part = { kind: 'md'; text: string } | { kind: 'mark'; cat: Category; text: string }

const PANEL_PORT = 4790
let cfg: Config | undefined
let cfgPath = ''
let cfgStamp = -1
let marker: RegExp | null = null
let panelRunning = false
// what Claude was last told, so the rules are only re-sent when needed
let toldStamp = -2
let toldWasOn = false
let promptsSinceTold = 0
const REFRESH_EVERY = 25

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function useConfig(next: Config) {
  cfg = next
  const on = next.categories.filter(c => c.enabled)
  marker = on.length ? new RegExp('^\\s*(?:[-*]\\s+)?(' + on.map(c => esc(c.marker)).join('|') + ')') : null
}

// Split a reply block into plain-markdown runs and marker lines (never inside ``` fences).
function split(text: string): Part[] {
  const parts: Part[] = []
  let buf: string[] = []
  let inFence = false
  const flush = () => {
    const t = buf.join('\n').trim()
    if (t) parts.push({ kind: 'md', text: t })
    buf = []
  }
  for (const line of text.split('\n')) {
    if (/^\s*```/.test(line)) inFence = !inFence
    const m = inFence || !marker ? null : marker.exec(line)
    const cat = m && cfg ? cfg.categories.find(c => c.enabled && c.marker === m[1]) : undefined
    if (cat) {
      flush()
      parts.push({ kind: 'mark', cat, text: line.trim().replace(/^[-*]\s+/, '').replace(/\*\*|`/g, '') })
    } else {
      buf.push(line)
    }
  }
  flush()
  return parts
}

function rulesText(c: Config): string {
  const cats = c.categories.filter(x => x.enabled)
  const action = cats.find(x => x.id === 'action')
  const freq = {
    sparingly: 'Use markers sparingly. Most replies need one or two at most; unmarked plain text is the normal case.',
    normal: 'Use markers wherever a line clearly fits a category, but leave ordinary explanation unmarked.',
    often: 'Mark generously: every line that fits a category should carry its marker.',
  }[c.rules.frequency]
  return [
    '# Highlighted reply lines',
    "The user's terminal colors reply lines by marker. In the final text the user reads, start a line with one of",
    'these markers when it fits, followed by the text on the same line (one or two sentences):',
    ...cats.map(x => `- \`${x.marker}\` ${x.when}`),
    '',
    `- ${freq}`,
    action && c.rules.actionsLast ? `- Put \`${action.marker}\` lines last, so they are the final thing the user sees.` : '',
    c.rules.maxMarked > 0 ? `- Never mark more than ${c.rules.maxMarked} lines in one reply.` : '',
    '- Never use a marker unless the line really fits it. If everything is highlighted, nothing is.',
    '- No markers inside code blocks, tables, commit messages or files you write; only in prose lines of your reply.',
    c.rules.extra.trim() ? `- ${c.rules.extra.trim()}` : '',
  ].filter(Boolean).join('\n')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const home = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? ''
    cfgPath = `${home}/.claude/highlight-markers.json`
    const load = async () => {
      try {
        if (!(await $.fs.exists(cfgPath))) {
          if (cfgStamp !== 0) { useConfig(JSON.parse(await $.fs.read(`${$.plugin.root}/default-config.json`))); cfgStamp = 0 }
          return
        }
        const { mtimeMs } = await $.fs.stat(cfgPath)
        if (mtimeMs === cfgStamp) return
        useConfig(JSON.parse(await $.fs.read(cfgPath)))
        cfgStamp = mtimeMs
      } catch {
        // a half-written or broken file: keep the last good settings
      }
    }
    await load()
    $.clock.every(1500, load) // picks up panel changes within a second or two
    await $.command.register({
      name: 'highlight',
      description: 'Colored reply lines: open the control panel, or "on" / "off"',
      argumentHint: '[on|off]',
    })
    return next(e)
  })

  // Rules for Claude, attached to your message as a short note. To keep token use low it is
  // only sent on the first message, after a settings change, and every 25 messages as a refresher.
  // (prompt.compose would be cleaner, but an organization's security plugin may take that step over.)
  on('classic.UserPromptSubmit', async ($, e, next) => {
    const result = await next(e)
    if (!cfg) return result
    const isOn = cfg.enabled && cfg.categories.some(c => c.enabled)
    promptsSinceTold++
    const changedSinceTold = cfgStamp !== toldStamp
    let note: string | undefined
    if (isOn && (changedSinceTold || !toldWasOn || promptsSinceTold >= REFRESH_EVERY)) note = rulesText(cfg)
    else if (!isOn && toldWasOn) note = 'Highlighted reply lines are now switched off: stop starting lines with markers like ▶ ACTION: or ★ KEY:.'
    if (!note) return result
    toldStamp = cfgStamp
    toldWasOn = isOn
    promptsSinceTold = 0
    return { ...result, additionalContext: [...(result.additionalContext ?? []), note] }
  })

  // Paint marker lines in finished reply blocks.
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (!cfg?.enabled) return next(e)
    const parts = split(e.props.text)
    if (!parts.some(p => p.kind === 'mark')) return next(e)
    const { Box, Text, Markdown } = $.ui.resolve(e)
    const style = (c: Category) => ({
      color: c.color || undefined,
      backgroundColor: c.background || undefined,
      weight: c.bold ? ('bold' as const) : undefined,
      dimColor: c.dim || undefined,
    })
    return (
      <Box flexDirection="column" gap={1}>
        {parts.map((p, i) =>
          p.kind === 'md'
            ? <Markdown key={`md${i}`} text={p.text} />
            : p.cat.scope === 'label'
              ? <Text key={`mk${i}`}><Text {...style(p.cat)}>{p.cat.marker}</Text>{p.text.slice(p.cat.marker.length)}</Text>
              : <Text key={`mk${i}`} {...style(p.cat)}>{p.text}</Text>,
        )}
      </Box>
    )
  })

  on('command.run', { command: 'highlight' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg === 'on' || arg === 'off') {
      const base: Config = cfg ?? JSON.parse(await $.fs.read(`${$.plugin.root}/default-config.json`))
      const updated = { ...base, enabled: arg === 'on' }
      await $.fs.write(cfgPath, JSON.stringify(updated, null, 2) + '\n')
      useConfig(updated)
      cfgStamp = -3 // forces the next message to carry the new state; the timer re-reads the real stamp
      return { text: arg === 'on' ? 'Highlighting is on. It applies from your next message.' : 'Highlighting is off.' }
    }

    // Open the control panel: a small local web page. It stops by itself a couple of
    // minutes after its browser tab is closed, and always when this session ends.
    const url = `http://127.0.0.1:${PANEL_PORT}`
    if (!panelRunning) {
      panelRunning = true
      void (async () => {
        try {
          const server = $.process.spawn({ argv: ['node', `${$.plugin.root}/panel/server.mjs`, cfgPath, `${$.plugin.root}/default-config.json`] })
          for await (const _chunk of server) { /* the loop keeps the server alive */ }
        } catch {
          // node missing or the server failed to start
        } finally {
          panelRunning = false
        }
      })()
      await $.clock.sleep(700)
    }
    let opened = false
    for (const argv of [['open', url], ['xdg-open', url], ['cmd', '/c', 'start', '', url]]) {
      try { if ((await $.process.run(argv, { timeoutMs: 5000 })).exitCode === 0) { opened = true; break } } catch { /* try the next opener */ }
    }
    return {
      text: (opened ? `Opened the Highlighter panel: ${url}` : `Open ${url} in your browser for the Highlighter panel.`) +
        (panelRunning ? '' : '\nThe panel needs Node.js. Without it, use /highlight on or /highlight off.'),
    }
  })
}
