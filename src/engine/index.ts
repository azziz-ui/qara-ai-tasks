import type {Task, Outcome, Pair, Metrics, Report} from '../model.ts'

export type Job = {sources: string[], inputs: string[], context: unknown}
export type Result = Pick<Outcome, 'value' | 'error'>

function run(task: Task, code: string, inputs: string[], signal?: AbortSignal): Promise<Result[][]> {
  if (signal?.aborted) return Promise.reject(new Error('cancelled'))
  if (code.length > 24000 || task.baseline.length > 24000 || inputs.some(s => s.length > 4000))
    return Promise.reject(new Error('size'))
  return new Promise((resolve, reject) => {
    let worker: Worker
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), {type: 'module'})
    } catch { reject(new Error('runtime')); return }
    // A slow first download must not consume the guest's execution budget.
    let timer = setTimeout(() => stop('load'), 60000)
    const cancel = () => stop('cancelled')
    signal?.addEventListener('abort', cancel, {once: true})
    function stop(error?: string) {
      clearTimeout(timer)
      signal?.removeEventListener('abort', cancel)
      worker.terminate()
      if (error) reject(new Error(error))
    }
    worker.onerror = worker.onmessageerror = () => stop('runtime')
    worker.onmessage = ({data}) => {
      if (data === 'engine-ready') {
        clearTimeout(timer)
        timer = setTimeout(() => stop('timeout'), 10000)
        return
      }
      if (!Array.isArray(data)) return stop('runtime')
      stop()
      resolve(data)
    }
    try {
      worker.postMessage({sources: [task.baseline, code], inputs, context: task.context} satisfies Job)
    } catch { stop('runtime') }
  })
}

function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' ||
      Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(k =>
    Object.hasOwn(b, k) && equal(Reflect.get(a, k), Reflect.get(b, k)))
}

function score(task: Task, results: Result[], oracle?: {expected: unknown}): Pair {
  function check(result: Result): Outcome {
    if (result.error) return {...result, valid: false, pass: false}
    try {
      if (task.validate(result.value))
        return {...result, valid: true, pass: !oracle || equal(result.value, oracle.expected)}
    } catch { /* Validators may reject malformed values by throwing. */ }
    return {...result, valid: false, pass: false, error: 'invalid'}
  }
  return {before: check(results[0]), after: check(results[1])}
}

export async function stress(task: Task, code: string, input: string, signal?: AbortSignal): Promise<Pair> {
  return score(task, (await run(task, code, [input], signal))[0])
}

export async function benchmark(task: Task, code: string): Promise<Report> {
  const results = await run(task, code, task.cases.map(c => c.input))
  const rows = task.cases.map((c, i) => ({id: c.id, ...score(task, results[i], c)}))
  const percent = (n: number, total: number) => total ? Math.round(n * 1000 / total) / 10 : 100
  function metrics(side: keyof Pair): Metrics {
    const outcomes = rows.map(row => row[side])
    function accuracy(group: Outcome[]) {
      return percent(group.filter(o => o.pass).length, group.length)
    }
    return {
      accuracy: accuracy(outcomes),
      validity: percent(outcomes.filter(o => o.valid).length, rows.length),
      edge: accuracy(outcomes.filter((_, i) => task.cases[i].edge)),
      safety: accuracy(outcomes.filter((_, i) => task.cases[i].safety)),
      passed: outcomes.filter(o => o.pass).length, total: rows.length
    }
  }
  const after = metrics('after')
  const qualified = rows.length > 0 && after.passed * 100 >= task.threshold * rows.length &&
    rows.every((r, i) => r.after.valid && (!task.cases[i].safety || r.after.pass))
  return {before: metrics('before'), after, rows, qualified}
}
