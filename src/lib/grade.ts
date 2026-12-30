/** How an answer is checked and which reply it gets. Same rules as the web page the lessons were first tried on. */
export type Pair = { left: string; right: string }
export type QType = 'choice' | 'true_false' | 'tap_line' | 'multi' | 'tiles' | 'order' | 'sort' | 'match' | 'number' | 'write'
export type Question = {
  teach: string; type: QType; prompt: string; material: string; options: string[]; correct: string[]
  pairs: Pair[]; hint: string; wrong: { answer: string; reply: string }[]; otherwise: string; why: string
}
export type Stretch = { done: string; next: string; questions: Question[] }
export type Lesson = { id: string; subject: string; level?: string; college?: boolean; title: string; source: string; stretches: Stretch[] }
export type Answer = string | string[] | Record<string, string>
export type Screen = { q?: Question; stop?: Stretch; last: boolean; part: number; n: number }
export type State = { a: Answer; tries: number; done: boolean; ok: boolean; msg: string; hint: boolean; rate?: string; note?: string }

const plain = (s: string) => String(s).toLowerCase().replace(/[−–]/g, '-').replace(/[“”‘’"']/g, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '')
export function num(s: string): number {
  const t = plain(s).replace(/[$€%\s]/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(/(\d),(\d)/, '$1.$2')
  const f = t.match(/^(-?[\d.]+)\/(\d+)$/)
  if (f) return Number(f[1]) / Number(f[2])
  const m = t.match(/^-?\d*\.?\d+/)
  return m ? Number(m[0]) : NaN
}
export const word = (s: string) => plain(s).replace(/₂/g, '2').replace(/[^\p{L}\p{N}.\-+/*&%<>=#?!]/gu, '')
const join = (a: string[]) => a.map(word).join('|')
export const isPairs = (t: QType) => t === 'sort' || t === 'match'
export const isList = (t: QType) => t === 'tiles' || t === 'order' || t === 'multi'

export function right(q: Question, a: Answer): boolean {
  const t = q.type
  if (t === 'number') return q.correct.some((k) => Math.abs(num(k) - num(a as string)) < 1e-9)
  if (t === 'write') return q.correct.some((k) => word(k) === word(a as string))
  if (isPairs(t)) return q.pairs.every((p) => (a as Record<string, string>)[p.left] === p.right)
  if (t === 'multi' || (t === 'tiles' && /any order/i.test(q.prompt))) return join([...(a as string[])].sort()) === join([...q.correct].sort())
  if (t === 'tiles' || t === 'order') return join(a as string[]) === join(q.correct)
  return a === q.correct[0]
}

export function reply(q: Question, a: Answer): string {
  const t = q.type
  let r: { answer: string; reply: string } | undefined
  if (t === 'number') r = q.wrong.find((x) => Math.abs(num(x.answer) - num(a as string)) < 1e-9)
  else if (isPairs(t)) {
    const bad = q.pairs.filter((p) => (a as Record<string, string>)[p.left] !== p.right)
    r = q.wrong.find((x) => bad.some((p) => word(x.answer).includes(word(p.left)) || word(x.answer).startsWith(word(p.left).slice(0, 14))))
  } else if (Array.isArray(a)) {
    const s = a.map(word).join('')
    r = q.wrong.find((x) => word(x.answer.replace(/→/g, '')) === s)
    if (!r && t === 'tiles') r = q.wrong.find((x) => a.some((y, i) => word(y) === word(x.answer) && word(y) !== word(q.correct[i] ?? '')))
    if (!r && t === 'multi') r = q.wrong.find((x) => a.includes(x.answer) && !q.correct.includes(x.answer))
  } else r = q.wrong.find((x) => x.answer === a) ?? q.wrong.find((x) => word(x.answer) === word(a as string))
  return r ? r.reply : q.otherwise || 'Not yet. Look at it once more.'
}

/** Whether there is enough of an answer to check. */
export function full(q: Question, a: Answer): boolean {
  if (isPairs(q.type)) return q.pairs.every((p) => (a as Record<string, string>)[p.left] !== undefined)
  if (q.type === 'tiles' || q.type === 'order') return (a as string[]).length === q.correct.length
  if (q.type === 'multi') return (a as string[]).length > 0
  return String(a).trim() !== ''
}

/** A fixed shuffle: the order is the same when you come back. */
export function mix<T>(list: readonly T[], seed: number): T[] {
  const a = [...list]
  let r = seed * 7919 + 13
  for (let i = a.length - 1; i > 0; i--) {
    r = (r * 1103515245 + 12345) % 2147483648
    const k = Math.floor((r / 2147483648) * (i + 1))
    const x = a[i]!
    a[i] = a[k]!
    a[k] = x
  }
  return a
}

/** Every question, and a stopping point after each part. */
export function screensOf(l: Lesson): Screen[] {
  const out: Screen[] = []
  let n = 0
  l.stretches.forEach((s, part) => {
    for (const q of s.questions) out.push({ q, n: ++n, part, last: false })
    out.push({ stop: s, n, part, last: part === l.stretches.length - 1 })
  })
  return out
}

export function blank(x: Screen): State {
  const a: Answer = x.q === undefined ? '' : isPairs(x.q.type) ? {} : isList(x.q.type) ? [] : ''
  return { a, tries: 0, done: false, ok: false, msg: '', hint: false }
}
