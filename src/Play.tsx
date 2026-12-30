import { useMemo, useState } from 'react'
import { Keyboard, ScrollView, ScrollViewContent, TextInput, View, useKeyboardInset, useSafeAreaInsets } from 'nitro-ui-renderer'
import { blank, full, isList, isPairs, mix, reply, right, screensOf, word, type Answer, type Lesson, type Question, type State } from './lib/grade'
import { countGaps, looksLikeCode } from './lib/rich'
import { again, goTo, openLesson, setState, statOf, useStore } from './lib/store'
import { useTheme } from './theme'
import { Button, CodeBox, Press, Rich, TopButton, Txt, type Gaps } from './ui'

const RATES = ['Good', 'Too easy', 'Confusing', 'Wrong']
type Mark = 'on' | 'good' | 'bad' | undefined

function Option({ label, mark, onPress, disabled, chip = false }: { label: string; mark?: Mark; onPress: () => void; disabled?: boolean; chip?: boolean }) {
  const theme = useTheme()
  const code = looksLikeCode(label)
  return (
    <Press onPress={onPress} disabled={disabled} layout={{ minHeight: chip ? 44 : 52, maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 9, justifyContent: 'center', borderWidth: 1.5, marginBottom: chip ? 0 : 8 }} style={{ background: mark === 'good' ? theme.ok : mark === 'bad' ? theme.no : mark === 'on' ? theme.pick : theme.card, borderColor: mark === 'good' ? theme.okLine : mark === 'bad' ? theme.noLine : mark === 'on' ? theme.ink : theme.line, cornerRadius: 14, cornerCurve: 'continuous' }}>
      {code ? <Txt weight="mono" size={14}>{label}</Txt> : <Rich size={chip ? 16 : 17} weight={chip ? 'semibold' : 'regular'}>{label}</Rich>}
    </Press>
  )
}
const Chips = ({ children }: { children: React.ReactNode }) => <View layout={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>{children}</View>

/** The picture part of a question: a table, code, or a few lines of text, any of them with gaps. */
function Material({ q, gaps }: { q: Question; gaps?: Gaps }) {
  const theme = useTheme()
  let text = q.material.replace(/`/g, '').replace(/^\n+|\s+$/g, '')
  if (q.type === 'tap_line') {
    // The lines to tap are drawn as buttons below; showing them twice would be noise.
    const shown = (l: string) => q.options.some((o) => word(o) === word(l) || word(o).endsWith(word(l)))
    text = text.split('\n').filter((l) => !l.trim() || !shown(l)).join('\n').trim()
  }
  if (!text) return null
  const lines = text.split('\n')
  const isRow = (l: string) => l.includes(' | ')
  if (lines.filter(isRow).length > 1) {
    let gap = gaps?.from ?? 0
    const at = (s: string) => { const from = gap; gap += countGaps(s); return gaps && { ...gaps, from } }
    let head = true
    return (
      <View layout={{ marginBottom: 14 }}>
        {lines.filter((l) => l.trim() && !/^[\s|:-]+$/.test(l)).map((l, i) => {
          if (!isRow(l)) return <Rich key={i} gaps={at(l)} layout={{ marginVertical: 4 }}>{l}</Rich>
          const bold = head
          head = false
          return (
            <View key={i} layout={{ flexDirection: 'row', gap: 10, paddingVertical: 7 }}>
              {l.replace(/^\s*\||\|\s*$/g, '').split('|').map((c, k) => <View key={k} layout={{ flex: 1 }}><Rich size={15} weight={bold ? 'bold' : 'regular'} gaps={at(c)}>{c.trim() || ' '}</Rich></View>)}
            </View>
          )
        })}
      </View>
    )
  }
  const mono = looksLikeCode(text) || lines.filter((l) => /\S {3,}\S/.test(l)).length > 1
  if (mono && (gaps === undefined || countGaps(text) === 0)) return <CodeBox code={text} />
  let gap = gaps?.from ?? 0
  return (
    <View layout={{ padding: 12, marginBottom: 14 }} style={{ background: theme.code, cornerRadius: 12 }}>
      {lines.map((l, i) => {
        const from = gap
        gap += countGaps(l)
        if (!l.trim()) return <View key={i} layout={{ height: 8 }} />
        return <Rich key={i} size={mono ? 13.5 : 16} weight={mono ? 'mono' : 'regular'} gaps={gaps && { ...gaps, from }} layout={{ marginLeft: mono ? (l.length - l.trimStart().length) * 8 : 0 }}>{l.trim()}</Rich>
      })}
    </View>
  )
}

function Answers({ q, n, s, set }: { q: Question; n: number; s: State; set: (a: Answer) => void }) {
  const theme = useTheme()
  const t = q.type
  if (t === 'choice' || t === 'true_false' || t === 'tap_line') {
    return <>{(t === 'choice' ? mix(q.options, n) : q.options).map((v) => <Option key={v} label={v} disabled={s.done} onPress={() => set(v)} mark={s.done && v === q.correct[0] ? 'good' : s.a === v ? (s.msg && !s.ok ? 'bad' : 'on') : undefined} />)}</>
  }
  if (t === 'number' || t === 'write') {
    if (s.done) return <Option label={String(s.a)} mark={s.ok ? 'good' : 'bad'} disabled onPress={() => {}} />
    return (
      <View layout={{ height: 54, borderWidth: 1.5, paddingHorizontal: 14, justifyContent: 'center' }} style={{ borderColor: theme.line, cornerRadius: 14 }}>
        <TextInput key={n} defaultValue={String(s.a)} placeholder={t === 'number' ? 'Type a number' : 'Type a short answer'} onTextChanged={(c) => set(c.text)} layout={{ height: 44 }} />
      </View>
    )
  }
  if (isList(t)) {
    const a = s.a as string[]
    if (t === 'multi') return <>{mix(q.options, n).map((v) => <Option key={v} label={v} disabled={s.done} onPress={() => set(a.includes(v) ? a.filter((x) => x !== v) : [...a, v])} mark={s.done && q.correct.includes(v) ? 'good' : a.includes(v) ? (s.done ? 'bad' : 'on') : undefined} />)}</>
    const place = (v: string) => set(a.length < q.correct.length ? [...a, v] : q.correct.length === 1 ? [v] : a)
    if (t === 'tiles') {
      // A line may ask for tiles without drawing gaps; then what was picked is listed here.
      const drawn = countGaps(q.prompt) + countGaps(q.material) > 0
      return (
        <>
          {!drawn && a.length > 0 ? <Txt weight="semibold" size={18} layout={{ marginBottom: 10 }}>{a.join('  ')}</Txt> : null}
          <Chips>
            {mix(q.options, n).map((v, i) => <Option key={i} chip label={v} disabled={s.done} onPress={() => place(v)} mark={a.includes(v) ? 'on' : undefined} />)}
            {a.length > 0 && !s.done ? <Option chip label="Undo" onPress={() => set(a.slice(0, -1))} /> : null}
          </Chips>
        </>
      )
    }
    return (
      <>
        {a.map((v, i) => <Option key={v} label={`${i + 1}. ${v}`} mark={s.done ? (s.ok ? 'good' : 'bad') : 'on'} disabled={s.done} onPress={() => set(a.filter((x) => x !== v))} />)}
        {mix(q.correct, n).filter((v) => !a.includes(v)).map((v) => <Option key={v} label={v} disabled={s.done} onPress={() => place(v)} />)}
      </>
    )
  }
  const a = s.a as Record<string, string>
  const groups = t === 'sort' ? q.options : mix([...new Set(q.pairs.map((p) => p.right))], n)
  return (
    <>
      {mix(q.pairs, n).map((p) => (
        <View key={p.left} layout={{ paddingTop: 10 }}>
          <Rich weight="semibold" layout={{ marginBottom: 8 }}>{p.left}</Rich>
          <Chips>{groups.map((g) => <Option key={g} chip label={g} disabled={s.done} onPress={() => set({ ...a, [p.left]: g })} mark={s.done && p.right === g ? 'good' : a[p.left] === g ? (s.done ? 'bad' : 'on') : undefined} />)}</Chips>
        </View>
      ))}
    </>
  )
}

export function Play({ lesson }: { lesson: Lesson }) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const keyboard = useKeyboardInset()
  const { saved } = useStore()
  const [source, setSource] = useState(false)
  const screens = useMemo(() => screensOf(lesson), [lesson])
  const progress = saved.lessons[lesson.id]
  const at = Math.min(progress?.at ?? 0, screens.length - 1)
  const x = screens[at]!
  const s = progress?.st[at] ?? blank(x)
  const q = x.q
  const total = screens.filter((y) => y.q !== undefined).length
  const part = screens.filter((y) => y.q !== undefined && y.part === x.part)

  const go = (to: number) => { void Keyboard.dismiss(); goTo(lesson, to) }
  const check = () => {
    if (q === undefined || s.done || !full(q, s.a)) return
    void Keyboard.dismiss()
    const ok = right(q, s.a)
    const tries = s.tries + 1
    setState(lesson, at, { ok, tries, done: ok || tries > 1, msg: ok ? q.why : reply(q, s.a) })
  }

  const bar = { flexDirection: 'row' as const, alignItems: 'center' as const, paddingTop: insets.top + 4, paddingHorizontal: 8, paddingBottom: 4 }
  if (source) {
    return (
      <View layout={{ flex: 1 }} style={{ background: theme.card }}>
        <View layout={bar}>
          <TopButton label="‹" size={30} onPress={() => setSource(false)} />
          <Txt weight="bold" align="center" layout={{ flex: 1 }}>Source text</Txt>
          <View layout={{ width: 44 }} />
        </View>
        <ScrollView contentInsetAdjustmentBehavior="never">
          <ScrollViewContent layout={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: insets.bottom + 28 }}>
            {lesson.source.split(/\n{2,}/).map((p, i) => <Txt key={i} lh={24} layout={{ marginBottom: 12 }}>{p}</Txt>)}
          </ScrollViewContent>
        </ScrollView>
      </View>
    )
  }

  let content
  let foot
  if (x.stop !== undefined) {
    const r = statOf(lesson, saved)
    content = (
      <View layout={{ paddingTop: 60, gap: 16 }}>
        <Txt size={34} weight="bold" lh={38}>{x.last ? 'Lesson done' : 'Good place to stop'}</Txt>
        <Rich size={18}>{x.stop.done}</Rich>
        {x.last ? <Txt size={18} weight="semibold">{`${r.first} of ${r.n} right first try, without a hint.`}</Txt> : x.stop.next ? (
          <View layout={{ padding: 14 }} style={{ background: theme.code, cornerRadius: 14 }}><Txt weight="bold">Next</Txt><Rich>{x.stop.next}</Rich></View>
        ) : null}
      </View>
    )
    foot = x.last
      ? <><Button quiet label="Again" onPress={() => { again(lesson) }} /><Button label="All lessons" onPress={() => openLesson(null)} /></>
      : <Button label="Continue" onPress={() => go(at + 1)} />
  } else if (q !== undefined) {
    const values = q.type === 'tiles' ? (s.a as string[]) : []
    const gaps = (from: number): Gaps | undefined => (q.type === 'tiles' ? { from, values, good: s.done && s.ok } : undefined)
    content = (
      <>
        {q.teach ? <Rich layout={{ marginBottom: 12 }}>{q.teach}</Rich> : null}
        <Rich size={21} weight="bold" gaps={gaps(0)} layout={{ marginBottom: 14 }}>{q.prompt}</Rich>
        <Material q={q} gaps={gaps(countGaps(q.prompt))} />
        <Answers q={q} n={x.n} s={s} set={(a) => setState(lesson, at, { a, msg: '' })} />
      </>
    )
    foot = s.done ? <Button label="Continue" onPress={() => go(at + 1)} /> : (
      <>
        {q.hint && !s.hint ? <Button quiet label="Hint" onPress={() => setState(lesson, at, { hint: true, msg: '' })} /> : null}
        <Button label="Check" disabled={!full(q, s.a)} onPress={check} />
      </>
    )
  }

  return (
    <View layout={{ flex: 1 }} style={{ background: theme.card }}>
      <View layout={bar}>
        <TopButton label="✕" size={20} onPress={() => { void Keyboard.dismiss(); openLesson(null) }} />
        <TopButton label="‹" size={30} disabled={at === 0} onPress={() => go(at - 1)} />
        <Txt weight="bold" align="center" lines={1} layout={{ flex: 1 }}>{x.stop !== undefined ? `Part ${x.part + 1} done` : `${x.n} of ${total}`}</Txt>
        <TopButton label="Source" size={15} onPress={() => { void Keyboard.dismiss(); setSource(true) }} />
        <TopButton label="›" size={30} disabled={at === screens.length - 1} onPress={() => go(at + 1)} />
      </View>
      <View layout={{ flexDirection: 'row', gap: 5, paddingHorizontal: 18, paddingBottom: 8 }}>
        {part.map((y) => <View key={y.n} layout={{ flex: 1, height: 6 }} style={{ background: x.stop !== undefined || y.n <= x.n ? theme.act : theme.line, opacity: x.stop === undefined && y.n === x.n ? 0.45 : 1, cornerRadius: 3 }} />)}
      </View>
      <ScrollView key={at} contentInsetAdjustmentBehavior="never">
        <ScrollViewContent layout={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 24 }}>{content}</ScrollViewContent>
      </ScrollView>
      <View layout={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + keyboard + 10, gap: 10 }} style={{ background: s.msg ? (s.ok ? theme.ok : theme.no) : theme.card }}>
        {q !== undefined && s.hint && !s.done && !s.msg ? <Rich>{q.hint}</Rich> : null}
        {q !== undefined && s.msg ? (
          <View>
            <Txt size={18} weight="bold">{s.ok ? 'Right' : s.done ? 'Not this time' : 'Not yet'}</Txt>
            {s.done && !s.ok ? (
              <>
                <Rich weight="semibold">{isPairs(q.type) ? 'The right groups are marked green.' : `Answer: ${(isList(q.type) ? q.correct.join(', ') : q.correct[0]) ?? ''}`}</Rich>
                <Rich>{q.why}</Rich>
              </>
            ) : <Rich>{s.msg}</Rich>}
          </View>
        ) : null}
        {q !== undefined && s.done ? (
          <View layout={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {RATES.map((r) => (
              <Press key={r} onPress={() => setState(lesson, at, { rate: s.rate === r ? '' : r })} layout={{ minHeight: 40, paddingHorizontal: 11, justifyContent: 'center', borderWidth: 1 }} style={{ background: s.rate === r ? theme.act : undefined, borderColor: s.rate === r ? theme.act : theme.soft, cornerRadius: 20 }}>
                <Txt size={14} color={s.rate === r ? theme.actInk : theme.ink}>{r}</Txt>
              </Press>
            ))}
          </View>
        ) : null}
        {q !== undefined && s.done && s.rate ? (
          <View layout={{ height: 46, paddingHorizontal: 12, justifyContent: 'center' }} style={{ background: theme.card, cornerRadius: 12 }}>
            <TextInput key={`note${at}`} defaultValue={s.note ?? ''} placeholder="Why? (optional)" onTextChanged={(c) => setState(lesson, at, { note: c.text })} layout={{ height: 40 }} />
          </View>
        ) : null}
        <View layout={{ flexDirection: 'row', gap: 10 }}>{foot}</View>
      </View>
    </View>
  )
}
