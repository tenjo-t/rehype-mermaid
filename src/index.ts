import type { Element, Root } from 'hast'
import { fromHtml } from 'hast-util-from-html'
import { toText } from 'hast-util-to-text'
import { createMermaid, type Mermaid } from 'mermaid'
import type { Plugin } from 'unified'
import { visit } from 'unist-util-visit'

export interface Options {
  /**
   * 描画に使う Mermaid インスタンス。テーマの設定やプラグインの登録をしたものを渡せる。
   * 既定値は `createMermaid()`。
   */
  mermaid?: Pick<Mermaid, 'render'>
  /**
   * 各 SVG の `id` の接頭辞。別々に処理した文書を1ページに並べるときは、文書ごとに変える。
   * 既定値は `'mermaid-svg'`。
   */
  prefix?: string
}

/**
 * `<pre><code class="language-mermaid">` と `<pre class="mermaid">` をインライン SVG に置き換える。
 *
 * 描画できない図があれば処理全体を失敗させる。Mermaid の警告は VFile のメッセージになる。
 */
const rehypeMermaid: Plugin<[Options?], Root> = (options = {}) => {
  const { mermaid = createMermaid(), prefix = 'mermaid-svg' } = options

  return async (tree, file) => {
    const diagrams: { pre: Element; replace: (svg: Element) => void }[] = []

    visit(tree, 'element', (node, index, parent) => {
      if (index === undefined || !parent || !isDiagram(node)) return
      diagrams.push({
        pre: node,
        replace: (svg) => {
          parent.children[index] = svg
        },
      })
    })

    for (const [i, { pre, replace }] of diagrams.entries()) {
      const origin = { place: pre.position, source: 'rehype-mermaid' }
      const source = toText(pre, { whitespace: 'pre' })

      const result = await mermaid
        .render(`${prefix}-${i}`, source)
        .catch((cause: Error) => file.fail(cause.message, { ...origin, cause }))

      for (const warning of result.warnings) {
        file.message(warning.message, { ...origin, ruleId: warning.code })
      }
      replace(fromHtml(result.svg, { fragment: true }).children[0] as Element)
    }
  }
}

export default rehypeMermaid

function isDiagram(node: Element): boolean {
  if (node.tagName !== 'pre') return false
  if (hasClass(node, 'mermaid')) return true

  const [code, ...rest] = node.children.filter(
    (child) => child.type !== 'text' || child.value.trim() !== '',
  )
  return (
    rest.length === 0 &&
    code?.type === 'element' &&
    code.tagName === 'code' &&
    hasClass(code, 'language-mermaid')
  )
}

function hasClass(node: Element, name: string): boolean {
  const { className } = node.properties
  return Array.isArray(className) && className.includes(name)
}
