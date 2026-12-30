import { ScrollView, ScrollViewContent, View, useSafeAreaInsets } from 'nitro-ui-renderer'
import { unbold } from './lib/rich'
import { openLesson, statOf, useStore } from './lib/store'
import { useTheme } from './theme'
import { Press, Txt } from './ui'

const bare = (s: string) => unbold(s).replace(/`/g, '')

export function Home() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const { lessons, saved } = useStore()
  const last = lessons.find((l) => l.id === saved.last)
  const lastStat = last && statOf(last, saved)
  const subjects = [...new Set(lessons.map((l) => l.subject))]
  const answered = lessons.reduce((n, l) => n + statOf(l, saved).done, 0)
  return (
    <View layout={{ flex: 1 }} style={{ background: theme.bg }}>
      <ScrollView contentInsetAdjustmentBehavior="never">
        <ScrollViewContent layout={{ paddingHorizontal: 16, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 28 }}>
          <Txt size={38} weight="bold" lh={42}>Practice</Txt>
          <Txt layout={{ marginTop: 4, marginBottom: 18 }}>{answered === 0 ? `${lessons.length} lessons. Pick one.` : `${answered} questions answered so far.`}</Txt>
          {last !== undefined && lastStat !== undefined && lastStat.done < lastStat.n ? (
            <Press onPress={() => openLesson(last.id)} layout={{ padding: 16 }} style={{ background: theme.act, cornerRadius: 20, cornerCurve: 'continuous' }}>
              <Txt color={theme.actInk}>Continue</Txt>
              <Txt size={20} weight="bold" color={theme.actInk}>{bare(last.title)}</Txt>
            </Press>
          ) : null}
          {subjects.map((subject) => (
            <View key={subject} layout={{ marginTop: 24 }}>
              <Txt size={20} weight="bold" layout={{ marginBottom: 8 }}>{subject}</Txt>
              <View layout={{ overflow: 'hidden' }} style={{ background: theme.card, cornerRadius: 20, cornerCurve: 'continuous' }}>
                {lessons.filter((l) => l.subject === subject).map((l, i) => {
                  const s = statOf(l, saved)
                  const level = l.level ?? (l.college ? 'college' : '')
                  return (
                    <View key={l.id}>
                      {i > 0 ? <View layout={{ height: 1, marginLeft: 16 }} style={{ background: theme.line }} /> : null}
                      <Press onPress={() => openLesson(l.id)} layout={{ paddingHorizontal: 16, paddingVertical: 13 }}>
                        <Txt size={17} weight="semibold">{bare(l.title)}</Txt>
                        <Txt size={14} color={theme.soft} layout={{ marginTop: 2 }}>{(s.done > 0 ? `${s.done} of ${s.n} done, ${s.first} right first try` : `${s.n} questions`) + (level ? ` · ${level} level` : '')}</Txt>
                        {s.done > 0 ? (
                          <View layout={{ height: 5, marginTop: 8, overflow: 'hidden' }} style={{ background: theme.line, cornerRadius: 3 }}>
                            <View layout={{ height: 5, width: `${(s.done / s.n) * 100}%` }} style={{ background: theme.act, cornerRadius: 3 }} />
                          </View>
                        ) : null}
                      </Press>
                    </View>
                  )
                })}
              </View>
            </View>
          ))}
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}
