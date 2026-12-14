export type Session = { readonly name: string }

type Profile = {
  name: string
  salt: Uint8Array<ArrayBuffer>
  iv: Uint8Array<ArrayBuffer>
  version: string
  ciphertext: ArrayBuffer
}

type State = {
  key: CryptoKey
  profile: Profile
  pending: Promise<void>
}

const sessions = new WeakMap<Session, State>()
const encoder = new TextEncoder()
const storeName = 'profiles'

class VaultError extends Error {}

async function guard<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (error instanceof VaultError) throw error
    throw new Error('storage')
  }
}

function validate(name: string, password: string) {
  if (typeof name !== 'string' || !/^[a-zA-Z0-9_-]{3,24}$/.test(name) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new VaultError('invalid')
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('qara-ai-tasks-vault', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
}

// A null version requires a new name. Every subsequent change must match the
// last version seen by this session, even if the name has since been reused.
type Change = { expected: null; next: Profile } | { expected: string; next?: Profile }

async function access(name: string, change?: Change): Promise<Profile | undefined> {
  const db = await openDatabase()
  try {
    return await new Promise<Profile | undefined>((resolve, reject) => {
      const id = name.toLowerCase()
      const tx = db.transaction(storeName, change ? 'readwrite' : 'readonly')
      const store = tx.objectStore(storeName)
      const request = store.get(id)
      tx.onabort = () => reject(tx.error)
      tx.oncomplete = () => resolve(request.result)
      request.onsuccess = () => {
        if (!change) return
        const current: Profile | undefined = request.result
        if (change.expected === null) {
          if (current) return reject(new VaultError('taken'))
          store.add(change.next, id)
        } else if (current?.version !== change.expected) {
          reject(new VaultError('storage'))
        } else if (change.next) {
          store.put(change.next, id)
        } else {
          store.delete(id)
        }
      }
    })
  } finally {
    db.close()
  }
}

async function derive(password: string, salt: Profile['salt']) {
  const material = await crypto.subtle.importKey(
    'raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600_000, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  )
}

function params({ name, version, iv }: Omit<Profile, 'ciphertext'>) {
  return { name: 'AES-GCM', iv, additionalData: encoder.encode(`${name}:${version}`) }
}

async function seal(name: string, salt: Profile['salt'], key: CryptoKey, data: string): Promise<Profile> {
  const header = {
    name, salt, version: crypto.randomUUID(), iv: crypto.getRandomValues(new Uint8Array(12)),
  }
  const ciphertext = await crypto.subtle.encrypt(params(header), key, encoder.encode(data))
  return { ...header, ciphertext }
}

function start(profile: Profile, key: CryptoKey): Session {
  const session = Object.freeze({ name: profile.name })
  sessions.set(session, { profile, key, pending: Promise.resolve() })
  return session
}

export async function register(name: string, password: string, data: string): Promise<Session> {
  return guard(async () => {
    validate(name, password)
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const key = await derive(password, salt)
    const profile = await seal(name, salt, key, data)
    await access(name, { expected: null, next: profile })
    return start(profile, key)
  })
}

export async function login(name: string, password: string): Promise<{ session: Session, data: string }> {
  return guard(async () => {
    validate(name, password)
    const profile = await access(name)
    if (!profile) throw new VaultError('credentials')
    if (profile.name.toLowerCase() !== name.toLowerCase()) throw new VaultError('storage')
    const key = await derive(password, profile.salt)
    const bytes = await crypto.subtle.decrypt(params(profile), key, profile.ciphertext).catch(error => {
      if (error.name === 'OperationError') throw new VaultError('credentials')
      throw error
    })
    return { session: start(profile, key), data: new TextDecoder().decode(bytes) }
  })
}

function enqueue(session: Session, operation: (state: State) => Promise<void>) {
  return guard(async () => {
    const state = sessions.get(session)
    if (!state) throw new VaultError('storage')
    const task = state.pending.then(() => operation(state))
    state.pending = task.catch(() => {})
    return task
  })
}

export async function save(session: Session, data: string): Promise<void> {
  return enqueue(session, async state => {
    const { name, salt, version } = state.profile
    const next = await seal(name, salt, state.key, data)
    await access(name, { expected: version, next })
    state.profile = next
  })
}

export async function remove(session: Session): Promise<void> {
  return enqueue(session, async state => {
    await access(session.name, { expected: state.profile.version })
    sessions.delete(session)
  })
}
