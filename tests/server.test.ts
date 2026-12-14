import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { join } from 'node:path'
import { createQaraServer } from '../scripts/server.mjs'

const credentials = { name: 'Qara_1-A', password: 'a-long-password' }
const profile = { ...credentials, data: '{"score":1}' }

async function setup(t: TestContext) {
  let clock = Date.now()
  const server = createQaraServer({
    dist: join(import.meta.dirname, '..'), database: ':memory:', now: () => clock
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())))
  const url = 'http://127.0.0.1:' + server.address().port
  async function post(path: string, body: unknown, status = 200, token?: string) {
    const response = await fetch(url + '/api/' + path, {
      method: 'POST', body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }
    })
    const result = await response.json()
    assert.equal(response.status, status, path + ' ' + (result.error ?? 'success'))
    assert.equal(response.headers.get('cache-control'), 'no-store')
    return result
  }
  return { url, post, advance: (ms: number) => { clock += ms } }
}

test('profiles, case-insensitive login, save, logout and account removal', async t => {
  const { post } = await setup(t)
  const account = await post('register', profile)
  assert.deepEqual(account, { name: profile.name, data: profile.data, token: account.token })
  assert.match(account.token, /^[\w-]{43}$/)
  const lower = { ...credentials, name: credentials.name.toLowerCase() }
  assert.deepEqual(await post('register', { ...lower, data: '{}' }, 409), { error: 'taken' })
  assert.deepEqual(await post('login', { ...lower, password: 'incorrect' }, 401), { error: 'credentials' })
  const data = '{"score":4,"lang":"қазақша"}'
  assert.deepEqual(await post('save', { data }, 200, account.token), { ok: true })
  const login = await post('login', lower)
  assert.equal(login.name, credentials.name)
  assert.equal(login.data, data)
  assert.notEqual(login.token, account.token)
  assert.deepEqual(await post('logout', {}, 200, account.token), { ok: true })
  await post('save', { data: '{}' }, 401, account.token)
  const other = await post('login', lower)
  assert.deepEqual(await post('remove', {}, 200, login.token), { ok: true })
  await post('save', { data }, 401, other.token)
  await post('login', credentials, 401)
  await post('register', profile)
  await post('remove', {}, 401, login.token)
})

test('input validation, UTF-8 byte limits, bearer authentication and expiry', async t => {
  const { post, advance } = await setup(t)
  for (const bad of [{ name: 'яяя' }, { name: 'aa' }, { name: 'a'.repeat(25) },
    { password: '1234567' }, { password: 'a'.repeat(129) }, { data: 'broken' }, { data: {} }]) {
    assert.deepEqual(await post('register', { ...profile, ...bad }, 400), { error: 'invalid' })
  }
  await post('save', { data: '{}' }, 401)
  const { token } = await post('register', profile)
  const data = JSON.stringify('я'.repeat(524287))
  await post('save', { data }, 200, token)
  assert.deepEqual(await post('save', { data: data + ' ' }, 413, token), { error: 'limit' })
  await post('save', { data: 'x'.repeat(3_000_000) }, 413, token)
  await post('save', { data: '[' }, 400, token)
  assert.equal((await post('login', credentials)).data, data)
  advance(31 * 86400000)
  await post('remove', {}, 401, token)
})

test('login limit resets after one minute', async t => {
  const { post, advance } = await setup(t)
  for (let i = 0; i < 12; i++) await post('login', {}, 400)
  assert.deepEqual(await post('login', {}, 429), { error: 'limit' })
  advance(61000)
  await post('login', {}, 400)
})

test('HTML injection, path restrictions and same-origin JSON requests', async t => {
  const { url } = await setup(t)
  const page = await fetch(url + '/')
  assert.equal(page.status, 200)
  assert.match(await page.text(), /<meta name="qara-api" content="\/api">\s*<\/head>/)
  assert.equal((await fetch(url + '/index.html', { method: 'HEAD' })).status, 200)
  for (const path of ['/%2e%2e%2fpackage.json', '/.work/data/accounts.sqlite', '/%5c..%5cpackage.json', '/scripts/server.mjs']) {
    assert.equal((await fetch(url + path)).status, 404)
  }
  const api = url + '/api/login'
  assert.equal((await fetch(api)).status, 405)
  assert.equal((await fetch(api, { method: 'POST', body: '{}' })).status, 415)
  const headers = { 'Content-Type': 'application/json', Origin: url }
  assert.equal((await fetch(api, { method: 'POST', headers, body: '{' })).status, 400)
  headers.Origin = 'https://external.invalid'
  const cross = await fetch(api, { method: 'POST', headers, body: '{}' })
  assert.equal(cross.status, 403)
  assert.equal(cross.headers.has('Access-Control-Allow-Origin'), false)
  headers.Origin = url.replace('http:', 'https:')
  assert.equal((await fetch(api, { method: 'POST', headers, body: '{}' })).status, 403)
})
