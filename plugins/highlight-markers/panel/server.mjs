// Highlighter control panel: a tiny local web server, started by /highlight in Claude Code.
// Usage: node server.mjs <config.json path> <default-config.json path>
// Only reachable from this computer (127.0.0.1). Stops by itself 2 minutes after its
// browser tab closes (5 minutes if never opened), and when the Claude session ends.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CONFIG = process.argv[2] || path.join(os.homedir(), '.claude', 'highlight-markers.json')
const DEFAULTS = process.argv[3] || path.join(HERE, '..', 'default-config.json')
const PORT = Number(process.env.HIGHLIGHT_PANEL_PORT) || 4790

let lastPing = 0
const started = Date.now()
setInterval(() => {
  const idle = lastPing ? Date.now() - lastPing > 120_000 : Date.now() - started > 300_000
  if (idle) process.exit(0)
}, 10_000).unref()

const readConfig = () => JSON.parse(fs.readFileSync(fs.existsSync(CONFIG) ? CONFIG : DEFAULTS, 'utf8'))
function writeConfig(cfg) {
  fs.mkdirSync(path.dirname(CONFIG), { recursive: true })
  const tmp = CONFIG + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2) + '\n')
  fs.renameSync(tmp, CONFIG)
}

function clean(cfg) {
  if (!cfg || !Array.isArray(cfg.categories) || !cfg.rules) throw new Error('bad settings')
  const hex = v => (typeof v === 'string' && /^(#[0-9a-fA-F]{6})?$/.test(v) ? v : '')
  const seen = new Set()
  const categories = cfg.categories.map((c, i) => {
    const marker = String(c.marker ?? '').replace(/[\n\r]/g, '').trim().slice(0, 40)
    if (!marker) throw new Error(`marker ${i + 1} has no text`)
    if (seen.has(marker)) throw new Error(`"${marker}" is used twice`)
    seen.add(marker)
    return {
      id: String(c.id ?? `cat${i}`).replace(/[^a-z0-9_-]/gi, '').slice(0, 30) || `cat${i}`,
      marker,
      when: String(c.when ?? '').replace(/[\n\r]/g, ' ').slice(0, 300),
      example: String(c.example ?? '').replace(/[\n\r]/g, ' ').slice(0, 200),
      color: hex(c.color), background: hex(c.background),
      bold: !!c.bold, dim: !!c.dim,
      scope: c.scope === 'label' ? 'label' : 'line',
      enabled: c.enabled !== false,
    }
  })
  const r = cfg.rules
  return {
    enabled: !!cfg.enabled,
    categories,
    rules: {
      frequency: ['sparingly', 'normal', 'often'].includes(r.frequency) ? r.frequency : 'sparingly',
      actionsLast: !!r.actionsLast,
      maxMarked: Math.max(0, Math.min(20, parseInt(r.maxMarked, 10) || 0)),
      extra: String(r.extra ?? '').replace(/[\n\r]/g, ' ').slice(0, 500),
    },
  }
}

const server = http.createServer(async (req, res) => {
  const send = (code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body) }
  try {
    if (req.method === 'GET' && req.url === '/') return send(200, 'text/html; charset=utf-8', fs.readFileSync(path.join(HERE, 'index.html')))
    if (req.method === 'GET' && req.url === '/api/config') { lastPing = Date.now(); return send(200, 'application/json', JSON.stringify(readConfig())) }
    if (req.method === 'POST' && req.url === '/api/ping') { lastPing = Date.now(); return send(200, 'application/json', '{}') }
    if (req.method === 'GET' && req.url === '/api/defaults') return send(200, 'application/json', fs.readFileSync(DEFAULTS))
    if (req.method === 'GET' && req.url === '/api/info') {
      let styleSet = false
      try { styleSet = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude', 'settings.json'), 'utf8')).outputStyle === 'Highlighted' } catch {}
      return send(200, 'application/json', JSON.stringify({ configPath: CONFIG, styleSet }))
    }
    if (req.method === 'POST' && req.url === '/api/config') {
      // only accept saves from this page itself
      if (req.headers.origin && req.headers.origin !== `http://127.0.0.1:${PORT}`) return send(403, 'text/plain', 'forbidden')
      let body = ''
      for await (const chunk of req) { body += chunk; if (body.length > 200_000) throw new Error('too large') }
      const cfg = clean(JSON.parse(body))
      writeConfig(cfg)
      return send(200, 'application/json', JSON.stringify({ ok: true, config: cfg }))
    }
    send(404, 'text/plain', 'not found')
  } catch (err) {
    send(400, 'application/json', JSON.stringify({ ok: false, error: String(err.message ?? err) }))
  }
})

server.on('error', err => {
  // another Claude session already has the panel open: that one serves the same settings
  if (err.code === 'EADDRINUSE') process.exit(0)
  throw err
})
server.listen(PORT, '127.0.0.1', () => console.log(`Highlighter panel on http://127.0.0.1:${PORT}`))
