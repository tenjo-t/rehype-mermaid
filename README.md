# @tenjot/rehype-mermaid

Mermaid のコードブロックをインライン SVG に変換する [rehype](https://github.com/rehypejs/rehype) プラグインです。Mermaid v13 は DOM なしで描画できるため、Playwright もブラウザも要りません。

## インストール

```bash
npm install @tenjot/rehype-mermaid mermaid
```

Node.js 20 以上と Mermaid 13 が必要です。

## 使い方

````js
import rehypeMermaid from '@tenjot/rehype-mermaid'
import rehypeStringify from 'rehype-stringify'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'

const markdown = `
```mermaid
flowchart LR
  A[開始] --> B[終了]
```
`

const file = await unified()
  .use(remarkParse)
  .use(remarkRehype)
  .use(rehypeMermaid)
  .use(rehypeStringify)
  .process(markdown)

console.log(String(file)) // <svg …>…</svg>
````

変換の対象は次の2つです。

- `<pre><code class="language-mermaid">`
- `<pre class="mermaid">`

描画は非同期なので、`processSync` や `runSync` では使えません。構文ハイライトのプラグインを併用する場合は、このプラグインを先に置いてください。

## オプション

### `mermaid`

描画に使う Mermaid インスタンスです。既定値は `createMermaid()` です。テーマの設定やプラグインの登録は、渡す前にインスタンスに対して行います。

```js
import { createMermaid } from 'mermaid'

const mermaid = createMermaid()
mermaid.initialize({ theme: 'dark' })

processor.use(rehypeMermaid, { mermaid })
```

Mermaid 13.0.0 の `theme: 'auto'` は、ダーク表示のときにシーケンス図やサブグラフの背景が明るいまま残り、文字が読めなくなります。

### `prefix`

SVG の `id` の接頭辞です。既定値は `'mermaid-svg'` で、`id` は `mermaid-svg-0` からの連番になります。別々に処理した文書を1ページに並べるときは、`id` が重複しないように文書ごとに変えてください。

## エラーと警告

描画できない図があると、その図の位置を持つ `VFileMessage` で処理が失敗します。元の `MermaidError` は `cause` に入ります。

拒否された URL や描画されなかった数式など、Mermaid の警告は `file.messages` に入ります。`ruleId` は Mermaid の警告コードです。

## 開発

```bash
npm test
npm run typecheck
npm run build
```

## ライセンス

[MIT](LICENSE)
