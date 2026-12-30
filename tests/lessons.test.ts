import { expect, test } from 'bun:test'
import lessons from '../src/lessons.json'
import { full, isList, isPairs, reply, right, screensOf, type Lesson } from '../src/lib/grade'
import { looksLikeCode, rich, unbold } from '../src/lib/rich'

const all = (lessons as unknown as Lesson[]).flatMap((l) => l.stretches.flatMap((s, i) => s.questions.map((q, k) => ({ q, id: `${l.id} part ${i + 1} question ${k + 1}` }))))
test('every answer key is accepted and can be given', () => {
  expect(all.length).toBeGreaterThan(200)
  for (const { q, id } of all) {
    const a = isPairs(q.type) ? Object.fromEntries(q.pairs.map((p) => [p.left, p.right])) : isList(q.type) ? q.correct : q.correct[0]!
    expect([id, full(q, a), right(q, a)]).toEqual([id, true, true])
    if (['choice', 'true_false', 'tap_line', 'tiles', 'multi'].includes(q.type)) for (const c of q.type === 'tiles' || q.type === 'multi' ? q.correct : [q.correct[0]!]) expect([id, q.options.includes(c)]).toEqual([id, true])
  }
})
test('a wrong option is refused and gets a reply', () => {
  for (const { q, id } of all) if (q.type === 'choice') for (const o of q.options) if (o !== q.correct[0]) { expect([id, right(q, o)]).toEqual([id, false]); expect(reply(q, o).length).toBeGreaterThan(3) }
})
test('lesson ids are unique', () => expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length))
test('drawing a sentence loses no words', () => {
  const letters = (s: string) => unbold(s).replace(/[\s`]/g, '')
  for (const { q, id } of all) for (const s of [q.teach, q.prompt, q.why, q.hint]) if (s) {
    const got = letters(rich(s).map((b) => ('code' in b ? b.code : b.words.flat().map((p) => ('text' in p ? p.text : '')).join(''))).join(''))
    // Only punctuation after a code block may go.
    expect([id, got.replace(/[,.:;]/g, '')]).toEqual([id, letters(s).replace(/[,.:;]/g, '')])
  }
})
test('a stopping point follows each part', () => { for (const l of lessons as unknown as Lesson[]) expect(screensOf(l).filter((x) => x.stop).length).toBe(l.stretches.length) })
test('C stars stay, bold stars go', () => {
  expect(unbold('**The rule:** `int **p` and int **p, **q; a ** b')).toBe('The rule: `int **p` and int **p, **q; a ** b')
})
test('only the C lessons hold code', () => {
  for (const l of lessons as unknown as Lesson[]) for (const s of l.stretches) for (const q of s.questions) for (const t of [q.material, ...q.options]) if (looksLikeCode(t)) expect([l.subject, t]).toEqual(['C coding', t])
  for (const t of ['int a = 3;', 'p->next', 'a = b; b = c', 'while (x) { }']) expect(looksLikeCode(t)).toBe(true)
})
