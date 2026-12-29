import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMermaid } from 'mermaid'
import rehypeParse from 'rehype-parse'
import rehypeStringify from 'rehype-stringify'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import { VFileMessage } from 'vfile-message'
import rehypeMermaid, { type Options } from '../src/index.ts'

const markdown = (source: string, options?: Options) =>
  unified()
    .use(remarkParse)
    .use(remarkRehype)
    .use(rehypeMermaid, options)
    .use(rehypeStringify)
    .process(source)

const html = (source: string) =>
  unified()
    .use(rehypeParse, { fragment: true })
    .use(rehypeMermaid)
    .use(rehypeStringify)
    .process(source)

const fence = (source: string, lang = 'mermaid') => `\`\`\`${lang}\n${source}\n\`\`\`\n`

const svgIds = (output: unknown) =>
  [...String(output).matchAll(/<svg [^>]*?\bid="([^"]+)"/g)].map((match) => match[1])

test('mermaid のコードブロックを SVG に置き換え、前後の内容は残す', async () => {
  const output = String(await markdown(`before\n\n${fence('flowchart LR\n  A[開始] --> B[終了]')}\nafter`))

  assert.match(output, /^<p>before<\/p>\n<svg [\s\S]*<\/svg>\n<p>after<\/p>$/)
  assert.match(output, />開始<\/text>/)
  assert.match(output, />終了<\/text>/)
  assert.match(output, / viewBox="/)
  assert.doesNotMatch(output, /<pre|<code/)
})

test('<pre class="mermaid"> を文字参照を戻して描画する', async () => {
  const output = String(await html('<pre class="mermaid">flowchart LR\n  Foo --&gt; Bar</pre>'))

  assert.match(output, /^<svg [\s\S]*>Foo<\/text>[\s\S]*>Bar<\/text>[\s\S]*<\/svg>$/)
})

test('対象外のコードは変更しない', async () => {
  const source =
    '<pre><code class="language-js">a --> b</code></pre>' +
    '<p><code class="language-mermaid">flowchart LR</code></p>' +
    '<pre>note <code class="language-mermaid">flowchart LR</code></pre>'

  assert.equal(String(await html(source)), source)
})

test('文書内の図ごとに異なる id を付ける', async () => {
  const source = fence('flowchart LR\n  A --> B') + '\n' + fence('pie\n  "a" : 1')

  assert.deepEqual(svgIds(await markdown(source)), ['mermaid-svg-0', 'mermaid-svg-1'])
  assert.deepEqual(svgIds(await markdown(source, { prefix: 'post' })), ['post-0', 'post-1'])
})

test('渡された Mermaid インスタンスで描画する', async () => {
  const mermaid = createMermaid()
  mermaid.initialize({ theme: 'base', themeVariables: { lineColor: '#123456' } })
  const source = fence('flowchart LR\n  A --> B')

  assert.match(String(await markdown(source, { mermaid })), /#123456/)
  assert.doesNotMatch(String(await markdown(source)), /#123456/)
})

test('壊れた図の位置を示して失敗する', async () => {
  const source = `${fence('flowchart LR\n  A --> B')}\n${fence('flowchart LR\n  A --')}`

  await assert.rejects(markdown(source), (error) => {
    assert.ok(error instanceof VFileMessage)
    assert.equal(error.fatal, true)
    assert.equal(error.line, 6)
    assert.equal(error.source, 'rehype-mermaid')
    assert.ok(error.cause instanceof Error)
    return true
  })
})

test('Mermaid の警告をメッセージとして報告する', async () => {
  const file = await markdown(fence('flowchart LR\n  A --> B\n  click A "javascript:alert(1)"'))

  assert.deepEqual(
    file.messages.map(({ ruleId, line, fatal }) => ({ ruleId, line, fatal })),
    [{ ruleId: 'URL_REFUSED', line: 1, fatal: false }],
  )
  assert.doesNotMatch(String(file), /javascript:/)
})
