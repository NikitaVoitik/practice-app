/** Splits a line into words, where a word may join text, `code` and gaps ("___"). */
export type Piece = { text: string; code: boolean } | { gap: number }
export type Block = { words: Piece[][] } | { code: string }

/** Puts each statement of one-line code on its own line. */
export function lay(c: string): string {
  let o = '', depth = 0, quote = ''
  for (let i = 0; i < c.length; i++) {
    const x = c[i]!
    o += x
    if (quote) {
      if (x === '\\') o += c[++i] ?? ''
      else if (x === quote) quote = ''
      continue
    }
    if (x === '"' || x === "'") quote = x
    else if ('([{'.includes(x)) depth++
    else if (')]}'.includes(x)) depth--
    if (!depth && (x === ';' || x === '}') && /^ (?!else|\w*;?$)/.test(c.slice(i + 1))) { o += '\n'; i++ }
  }
  return o
}

/** Drops the stars of **bold** words, never those of C code such as `int **p`. */
export const unbold = (s: string) => s.split(/(`[^`]+`)/).map((x) => (x.startsWith('`') ? x : x.replace(/\*\*([^\s*](?:[^*\n]*[^\s*])?)\*\*(?!\w)/g, '$1'))).join('')

/** `gapAt` numbers the gaps across the prompt and the material. */
export function rich(source: string, gapAt = 0, gaps = false): Block[] {
  const out: Block[] = []
  let words: Piece[][] = []
  let word: Piece[] = []
  let gap = gapAt
  const endWord = () => { if (word.length) { words.push(word); word = [] } }
  const endLine = () => { endWord(); if (words.length) { out.push({ words }); words = [] } }
  const add = (text: string, code: boolean) => {
    for (const part of gaps ? text.split(/(_{3,})/) : [text]) {
      if (part === '') continue
      if (gaps && /^_{3,}$/.test(part)) word.push({ gap: gap++ })
      else word.push({ text: part, code })
    }
  }
  unbold(source).split('\n').forEach((line) => {
    line.split(/(`[^`]+`)/).forEach((seg) => {
      if (seg === '') return
      const code = seg.length > 2 && seg.startsWith('`') && seg.endsWith('`')
      const text = code ? lay(seg.slice(1, -1)) : seg
      if (code && text.includes('\n')) { endLine(); out.push({ code: text }); return }
      text.split(/(\s+)/).forEach((t) => { if (t === '') return; if (/^\s+$/.test(t)) endWord(); else add(t, code) })
    })
    endLine()
  })
  // Punctuation left alone after a code block says nothing.
  return out.filter((b, i) => !(i > 0 && 'code' in out[i - 1]! && 'words' in b && b.words.length === 1 && b.words[0]!.every((p) => 'text' in p && /^[,.:;]+$/.test(p.text))))
}
export const countGaps = (s: string) => (s.match(/_{3,}/g) ?? []).length
export const looksLikeCode = (t: string) => /[{}]|;[ \t]*(\n|$)|; \w+(\[\w*\])? ?[-+]?= |printf|\bint |->/.test(t) && !t.includes('`')
