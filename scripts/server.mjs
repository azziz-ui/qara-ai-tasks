import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { readFile, realpath, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { dirname, extname, isAbsolute, join, relative, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'

const root = join(import.meta.dirname, '..')
const maxData = 1024 * 1024
const maxBody = 2 * maxData + 4096 // Escaped quotes and backslashes in the JSON envelope.
const lifetime = 30 * 24 * 60 * 60 * 1000
const derive = promisify(scrypt)
const digest = token => createHash('sha256').update(token).digest('hex')
const endpoints = new Set(['/api/register', '/api/login', '/api/save', '/api/logout', '/api/remove'])
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2',
  '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.jpg': 'image/jpeg',
  '.json': 'application/json'
}

class RequestError extends Error {
  constructor(status, code = 'invalid') {
    super(code)
    this.status = status
  }
}

function json(res, status, result) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(result))
}

async function payload(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) throw new RequestError(415)
  if (Number(req.headers['content-length']) > maxBody) throw new RequestError(413, 'limit')
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maxBody) throw new RequestError(413, 'limit')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch { /* malformed JSON or UTF-8 */ }
  throw new RequestError(400)
}

function validateData(data) {
  if (typeof data !== 'string') throw new RequestError(400)
  if (Buffer.byteLength(data) > maxData) throw new RequestError(413, 'limit')
  try { JSON.parse(data) } catch { throw new RequestError(400) }
}

async function serveFile(req, res, dist) {
  if (!['GET', 'HEAD'].includes(req.method)) throw new RequestError(405)
  let path
  try { path = decodeURIComponent(req.url.split('?')[0]) } catch { throw new RequestError(400) }
  if (path === '/') path = '/index.html'
  if (!/^\/[\w./-]+$/.test(path) || path.slice(1).split('/').some(part => !part || part.startsWith('.'))) {
    throw new RequestError(404)
  }
  const type = mime[extname(path)]
  if (!type) throw new RequestError(404)
  const base = await realpath(dist)
  const file = await realpath(join(base, path))
  const local = relative(base, file)
  if (isAbsolute(local) || local === '..' || local.startsWith('..' + sep) || !(await stat(file)).isFile()) {
    throw new RequestError(404)
  }
  let bytes = await readFile(file)
  if (path.endsWith('.html')) {
    bytes = Buffer.from(bytes.toString().replace(/<\/head>/i, '<meta name="qara-api" content="/api">\n</head>'))
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': bytes.length, 'Cache-Control': 'no-cache' })
  res.end(req.method === 'HEAD' ? undefined : bytes)
}

export function createQaraServer({
  dist = join(root, 'dist'),
  database = join(root, '.work', 'data', 'accounts.sqlite'),
  now = Date.now,
  publicOrigin
} = {}) {
  if (database !== ':memory:') mkdirSync(dirname(database), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(database)
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000; ' +
    'CREATE TABLE IF NOT EXISTS accounts (' +
    'name TEXT PRIMARY KEY COLLATE NOCASE, salt BLOB NOT NULL, password_hash BLOB NOT NULL, data TEXT NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS sessions (' +
    'token_hash TEXT PRIMARY KEY, name TEXT NOT NULL REFERENCES accounts(name) ON DELETE CASCADE, expires INTEGER NOT NULL);' +
    'CREATE INDEX IF NOT EXISTS expiry ON sessions(expires)')
  const find = db.prepare('SELECT * FROM accounts WHERE name = ?')
  const register = db.prepare('INSERT INTO accounts VALUES (?, ?, ?, ?) ON CONFLICT(name) DO NOTHING')
  const issue = db.prepare('INSERT INTO sessions VALUES (?, ?, ?)')
  const expire = db.prepare('DELETE FROM sessions WHERE expires <= ?')
  const session = db.prepare('SELECT name FROM sessions WHERE token_hash = ? AND expires > ?')
  const logout = db.prepare('DELETE FROM sessions WHERE token_hash = ?')
  const remove = db.prepare('DELETE FROM accounts WHERE name = ?')
  const save = db.prepare('UPDATE accounts SET data = ? WHERE name = ?')

  const counters = new Map()
  let nextReset = 0
  let pending = 0
  function limit(ip, auth) {
    if (now() >= nextReset) {
      counters.clear()
      nextReset = now() + 60_000
    }
    const count = counters.get(ip) || { requests: 0, attempts: 0 }
    counters.set(ip, count)
    if (++count.requests > 120 || (auth && ++count.attempts > 12) || (auth && pending >= 4)) {
      throw new RequestError(429, 'limit')
    }
  }

  async function authenticate(signup, { name, password, data }) {
    if (typeof name !== 'string' || !/^[a-zA-Z0-9_-]{3,24}$/.test(name) ||
        typeof password !== 'string' || password.length < 8 || password.length > 128) throw new RequestError(400)
    if (signup) validateData(data)
    const previous = signup ? undefined : find.get(name)
    const salt = previous?.salt ?? randomBytes(16)
    let hash
    pending++
    try {
      hash = await derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
    } finally {
      pending--
    }

    // Fetch again after scrypt in case a save or account removal occurred while hashing.
    const token = randomBytes(32).toString('base64url')
    db.exec('BEGIN IMMEDIATE')
    try {
      if (signup && !register.run(name, salt, hash, data).changes) throw new RequestError(409, 'taken')
      const account = find.get(name)
      if (!account || !timingSafeEqual(account.password_hash, hash)) throw new RequestError(401, 'credentials')
      expire.run(now())
      issue.run(digest(token), account.name, now() + lifetime)
      db.exec('COMMIT')
      return { name: account.name, data: account.data, token }
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  async function api(req, path) {
    if (!endpoints.has(path)) throw new RequestError(404)
    if (req.method !== 'POST') throw new RequestError(405)
    const auth = path === '/api/register' || path === '/api/login'
    limit(req.socket.remoteAddress, auth)
    const token = req.headers.authorization?.match(/^Bearer ([\w-]{43})$/i)?.[1]
    if (!auth && !token) throw new RequestError(401, 'credentials')
    const body = await payload(req)
    if (auth) return authenticate(path === '/api/register', body)
    const key = digest(token)
    const user = session.get(key, now())
    if (!user) throw new RequestError(401, 'credentials')
    if (path === '/api/save') {
      validateData(body.data)
      save.run(body.data, user.name)
    } else if (path === '/api/logout') logout.run(key)
    else remove.run(user.name)
    return { ok: true }
  }

  const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    try {
      const { host, origin, 'sec-fetch-site': site } = req.headers
      const path = req.url.split('?')[0]
      if (path === '/api' || path.startsWith('/api/')) {
        const expected = publicOrigin || 'http://' + host
        if (!host || (origin && origin !== expected) ||
            (site && !['none', 'same-origin'].includes(site))) throw new RequestError(403)
        json(res, 200, await api(req, path))
      } else await serveFile(req, res, dist)
    } catch (error) {
      req.resume()
      if (error instanceof RequestError) json(res, error.status, { error: error.message })
      else if (['ENOENT', 'ENOTDIR'].includes(error.code)) json(res, 404, { error: 'invalid' })
      else json(res, 500, { error: 'storage' })
    }
  })
  server.once('close', () => db.close())
  return server
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 4175)
  const host = process.env.HOST || '127.0.0.1'
  const server = createQaraServer({ publicOrigin: process.env.QARA_ORIGIN })
  server.listen(port, host, () => console.log('Qara AI http://' + host + ':' + server.address().port))
}
