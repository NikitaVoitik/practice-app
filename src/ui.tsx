import { useMemo, useRef, type ReactNode } from 'react'
import { ScrollView, ScrollViewContent, TapGestureRecognizer, Text, View, type TextProps, type ViewProps, type ViewRef } from 'nitro-ui-renderer'
import { rich, unbold } from './lib/rich'
import { fonts, useTheme, type Weight } from './theme'

type Layout = NonNullable<ViewProps['layout']>

export function Txt({ children, size = 16, weight = 'regular', color, lh, align, lines, layout }: { children: string; size?: number; weight?: Weight; color?: string; lh?: number; align?: TextProps['textAlign']; lines?: number; layout?: TextProps['layout'] }) {
  const theme = useTheme()
  return (
    <Text font={fonts[weight]} fontSize={size} color={color ?? theme.ink} lineHeight={lh ?? Math.round(size * 1.38)} textAlign={align} numberOfLines={lines} iosRenderer="label" layout={layout}>
      {children}
    </Text>
  )
}

export function Press({ children, onPress, disabled = false, layout, style }: { children: ReactNode; onPress: () => void; disabled?: boolean; layout?: Layout; style?: ViewProps['style'] }) {
  const ref = useRef<ViewRef>(null)
  const latest = useRef(onPress)
  latest.current = onPress
  const taps = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => {
      const view = ref.current
      if (view !== null) {
        view.setScale(0.97, 0.97, 1)
        view.animateSpring(0.3, 0.7, () => view.setScale(1, 1, 1)).startAnimation()
      }
      latest.current()
    }
    return [tap]
  }, [])
  return <View ref={ref} layout={layout} style={style} gestureRecognizers={disabled ? undefined : taps}>{children}</View>
}

export function Button({ label, onPress, quiet = false, disabled = false }: { label: string; onPress: () => void; quiet?: boolean; disabled?: boolean }) {
  const theme = useTheme()
  return (
    <Press onPress={onPress} disabled={disabled} layout={{ flexGrow: quiet ? 0 : 1, minHeight: 52, paddingHorizontal: 20, justifyContent: 'center', alignItems: 'center', borderWidth: quiet ? 1.5 : 0 }} style={{ background: quiet ? undefined : disabled ? theme.off : theme.act, borderColor: theme.line, cornerRadius: 16, cornerCurve: 'continuous' }}>
      <Txt size={17} weight="bold" color={quiet ? theme.ink : disabled ? theme.offInk : theme.actInk}>{label}</Txt>
    </Press>
  )
}

/** A small tap target in the top bar. */
export function TopButton({ label, onPress, disabled = false, size = 24 }: { label: string; onPress: () => void; disabled?: boolean; size?: number }) {
  const theme = useTheme()
  return (
    <Press onPress={onPress} disabled={disabled} layout={{ minWidth: 44, height: 44, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' }} style={{ opacity: disabled ? 0.25 : 1 }}>
      <Txt size={size} weight="semibold" color={theme.ink} lines={1}>{label}</Txt>
    </Press>
  )
}

export function CodeBox({ code }: { code: string }) {
  const theme = useTheme()
  return (
    <View layout={{ marginBottom: 12, overflow: 'hidden' }} style={{ background: theme.code, cornerRadius: 12 }}>
      <ScrollView layout={{ flex: 0, flexDirection: 'row' }} showsHorizontalScrollIndicator={false}>
        <ScrollViewContent layout={{ flexShrink: 0, padding: 12 }}>
          <Txt weight="mono" size={13.5} lh={21}>{code}</Txt>
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}

export type Gaps = { from: number; values: string[]; good: boolean }

/** A sentence that may hold `code` and gaps to fill. Plain sentences are one native label. */
export function Rich({ children, size = 16, weight = 'regular', color, gaps, layout }: { children: string; size?: number; weight?: Weight; color?: string; gaps?: Gaps; layout?: Layout }) {
  const theme = useTheme()
  const blocks = useMemo(() => rich(children, gaps?.from, gaps !== undefined), [children, gaps?.from, gaps !== undefined])
  const simple = blocks.every((b) => 'words' in b && b.words.every((w) => w.every((p) => 'text' in p && !p.code)))
  if (simple) return <Txt size={size} weight={weight} color={color} layout={layout}>{unbold(children)}</Txt>
  return (
    <View layout={layout}>
      {blocks.map((b, i) => 'code' in b ? <CodeBox key={i} code={b.code} /> : (
        <View key={i} layout={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: size * (weight === 'mono' ? 0.6 : 0.26) }}>
          {b.words.map((w, k) => (
            <View key={k} layout={{ flexDirection: 'row', alignItems: 'center', maxWidth: '100%' }}>
              {w.map((p, j) => 'gap' in p ? (
                <View key={j} layout={{ minWidth: 48, minHeight: size * 1.6, paddingHorizontal: 8, marginVertical: 2, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' }} style={{ borderColor: gaps?.good ? theme.okLine : theme.soft, background: gaps?.good ? theme.ok : undefined, cornerRadius: 8 }}>
                  <Txt size={size} weight="semibold">{gaps?.values[p.gap] ?? ' '}</Txt>
                </View>
              ) : p.code ? (
                <View key={j} layout={{ paddingHorizontal: 4, flexShrink: 1 }} style={{ background: theme.code, cornerRadius: 5 }}>
                  <Txt weight="mono" size={size * 0.88} lh={Math.round(size * 1.38)} color={color}>{p.text}</Txt>
                </View>
              ) : <Txt key={j} size={size} weight={weight} color={color} layout={{ flexShrink: 1 }}>{p.text}</Txt>)}
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}
