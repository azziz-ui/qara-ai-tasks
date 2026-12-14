export type Lang = 'ru' | 'kk'
export type Localized = Record<Lang, string>
export type Case = {
  id: string
  title: Localized
  input: string
  expected: unknown
  hidden: boolean
  edge: boolean
  safety: boolean
  hint: Localized
}
export type Task = {
  id: 'triage' | 'rag' | 'guard'
  title: Localized
  brief: Localized
  requirements: Localized[]
  contract: string
  context: unknown
  example: string
  baseline: string
  reference: string
  cases: Case[]
  threshold: number
  hours: number
  level: 1 | 2 | 3
  stack: string
  languages: string[]
  validate: (value: unknown) => boolean
}
export type Outcome = {
  value?: unknown
  error?: 'syntax' | 'runtime' | 'timeout' | 'size' | 'invalid'
  valid: boolean
  pass: boolean
}
export type Pair = {before: Outcome, after: Outcome}
export type Row = Pair & {id: string}
export type Metrics = {accuracy: number, validity: number, edge: number, safety: number, passed: number, total: number}
export type Report = {before: Metrics, after: Metrics, rows: Row[], qualified: boolean}

