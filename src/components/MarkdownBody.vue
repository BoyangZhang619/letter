<script lang="ts">
import MarkdownIt from 'markdown-it'

// Raw HTML is escaped. A letter should never fetch remote images while being read.
const markdown = new MarkdownIt({ html: false, breaks: true }).disable('image')

// Block maps let us restore the author's blank lines without changing the
// structure of lists, blockquotes, fenced code or tables.
markdown.core.ruler.before('inline', 'letter-spacing', state => {
  const lines = state.src.split('\n')
  const output: typeof state.tokens = []
  let end = 0
  function addBlankLines(count: number) {
    if (count <= 0) return
    const space = new state.Token('letter_gap', 'div', 0)
    space.attrSet('aria-hidden', 'true')
    space.attrSet('style', 'height:' + count + 'lh')
    output.push(space)
  }
  for (const token of state.tokens) {
    if (token.map && token.level === 0) {
      const [start, stop] = token.map
      addBlankLines(Math.max(0, start - end))
      end = stop
    }
    if (token.type === 'inline' && token.map && output.at(-1)?.type === 'paragraph_open' && token.level === 1) {
      const start = token.map[0]
      token.content = token.content.split('\n').map((line, index) => {
        const indent = lines[start + index]?.match(/^[ 	]+/)?.[0] ?? ''
        return indent.replace(/ /g, ' ') + line.replace(/^[ \t]+/, '')
      }).join('\n')
    }
    output.push(token)
  }
  if (state.src.endsWith('\n')) addBlankLines(lines.length - end)
  state.tokens = output
})
markdown.renderer.rules.letter_gap = (tokens, index) =>
  '<div class="letter-gap" aria-hidden="true" style="' + tokens[index]!.attrGet('style') + '"></div>'
markdown.renderer.rules.softbreak = markdown.renderer.rules.hardbreak = () => '<br>'
</script>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ source: string }>()
const rendered = computed(() => markdown.render(props.source))
</script>

<template>
  <div class="markdown-body" v-html="rendered"></div>
</template>

<style scoped lang="scss">
.markdown-body {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--ink-primary);
  font: var(--fs-md)/1.9 var(--letter-font,var(--font-display));
  :deep(:is(h1,h2,h3,h4,h5,h6)) { color:var(--ink-primary); font-family:inherit; line-height:1.35; }
  :deep(h4), :deep(h5), :deep(h6) { font-size:1em; }
  :deep(:is(code,pre,th,td,em,strong,li)) { color:inherit; }

  :deep(p) { white-space:break-spaces; tab-size:4; }
  :deep(p), :deep(.letter-gap) { margin:0; }
  :deep(h1) { font-size: 1.65em; }
  :deep(h2) { font-size: 1.4em; }
  :deep(h3) { font-size: 1.2em; }
  :deep(blockquote) {
    padding-inline-start: 1em;
    border-inline-start: 2px solid var(--accent-seal);
    color: var(--ink-secondary);
  }
  :deep(ul), :deep(ol) { padding-inline-start: 1.5em; }
  :deep(code) { font-size: 0.85em; background: var(--bg-paper-soft); }
  :deep(pre) {
    padding: 0.75em;
    background: var(--bg-paper-soft);
    overflow: auto;
    line-height: 1.6;
  }
  :deep(table) {
    display: block;
    max-width: 100%;
    overflow: auto;
    border-collapse: collapse;
  }
  :deep(th), :deep(td) { padding: 0.2em 0.6em; border: 1px solid var(--border-crease); }
  :deep(a) { color: var(--accent-seal); }
  :deep(hr) { border: 0; border-top: 1px solid var(--border-crease); }
}
</style>
