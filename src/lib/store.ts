import { useSyncExternalStore } from 'react'
import { MMKV } from 'nitro-mmkv'
import bundled from '../lessons.json'
import { MAC } from './config'
import { blank, screensOf, type Lesson, type State } from './grade'


export type Progress = { at: number; st: Record<string, State>; t: number }
type Saved = { lessons: Record<string, Progress>; open: string | null; last: string | null; t: number }

const kv = new MMKV({ id: 'practice' })
function read<T>(key: string, fallback: T): T {
  try {
    const raw = kv.getString(key)
    return raw === undefined ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}
const validLessons = (v: unknown): v is Lesson[] =>
  Array.isArray(v) && v.length > 0 && v.every((l) => typeof l?.id === 'string' && Array.isArray(l.stretches) && l.stretches.every((s: { questions?: unknown }) => Array.isArray(s.questions)))

type Snapshot = { lessons: Lesson[]; saved: Saved }
// A new build may carry newer lessons than the last download, so both are kept: the download wins on the same id.
function merge(extra: Lesson[]): Lesson[] {
  const byId = new Map((bundled as unknown as Lesson[]).map((l) => [l.id, l]))
  for (const l of extra) byId.set(l.id, l)
  return [...byId.values()]
}
const cached = read<unknown>('lessons', [])
let snap: Snapshot = {
  lessons: merge(validLessons(cached) ? cached : []),
  saved: read<Saved>('saved', { lessons: {}, open: null, last: null, t: 0 }),
}
const listeners = new Set<() => void>()
export function useStore(): Snapshot {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => snap)
}
export const getStore = (): Snapshot => snap
function emit(next: Partial<Snapshot>): void {
  snap = { ...snap, ...next }
  for (const l of [...listeners]) l()
}

let timer: ReturnType<typeof setTimeout> | undefined
/** Written to the phone at once, on every tap, so nothing is lost if iOS closes the app. */
function save(saved: Saved): void {
  const next = { ...saved, t: Date.now() }
  kv.set('saved', JSON.stringify(next))
  emit({ saved: next })
  if (timer !== undefined) clearTimeout(timer)
  timer = setTimeout(() => void upload(), 3000)
}

export function openLesson(id: string | null): void {
  save({ ...snap.saved, open: id, last: id ?? snap.saved.last })
}
export function progressOf(id: string): Progress {
  return snap.saved.lessons[id] ?? { at: 0, st: {}, t: 0 }
}
function put(id: string, p: Progress): void {
  save({ ...snap.saved, last: id, lessons: { ...snap.saved.lessons, [id]: { ...p, t: Date.now() } } })
}
export function goTo(l: Lesson, at: number): void {
  put(l.id, { ...progressOf(l.id), at: Math.max(0, Math.min(screensOf(l).length - 1, at)) })
}
export function setState(l: Lesson, at: number, change: Partial<State>): void {
  const p = progressOf(l.id)
  const x = screensOf(l)[at]
  if (x === undefined) return
  put(l.id, { ...p, st: { ...p.st, [at]: { ...(p.st[at] ?? blank(x)), ...change } } })
}
/** Start again; ratings and notes stay. */
export function again(l: Lesson): void {
  const st: Record<string, State> = {}
  const screens = screensOf(l)
  for (const [k, s] of Object.entries(progressOf(l.id).st)) {
    const x = screens[Number(k)]
    if (s.rate && x !== undefined) st[k] = { ...blank(x), rate: s.rate, note: s.note }
  }
  put(l.id, { at: 0, st, t: 0 })
}
export function statOf(l: Lesson, saved: Saved): { n: number; done: number; first: number } {
  const all = Object.values(saved.lessons[l.id]?.st ?? {}).filter((s) => s.done)
  return { n: l.stretches.reduce((n, s) => n + s.questions.length, 0), done: all.length, first: all.filter((s) => s.ok && s.tries === 1 && !s.hint).length }
}

async function upload(): Promise<void> {
  try {
    await fetch(`${MAC}/progress`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(snap.saved) })
  } catch {
    // The Mac is asleep or Tailscale is off. The phone has everything; the next answer tries again.
  }
}

/** On launch: fetch new lessons, and after a fresh install bring the progress back from the Mac's copy. */
export async function syncWithMac(): Promise<void> {
  try {
    const res = await fetch(`${MAC}/lessons.json`)
    if (res.ok) {
      const got: unknown = await res.json()
      if (validLessons(got)) {
        kv.set('lessons', JSON.stringify(got))
        emit({ lessons: merge(got) })
      }
    }
    if (snap.saved.t === 0) {
      const old = await fetch(`${MAC}/progress`)
      if (old.ok) {
        const got = (await old.json()) as Saved
        if (snap.saved.t === 0 && typeof got.t === 'number' && got.t > 0 && got.lessons) {
          kv.set('saved', JSON.stringify(got))
          emit({ saved: got })
        }
      }
    } else await upload()
  } catch {
    // Offline: the lessons in the app and the last download are used.
  }
}
