<script lang="ts">
import MarkdownIt from 'markdown-it'

// Raw HTML is escaped. A letter should never fetch remote images while being read.
const markdown = new MarkdownIt({ html: false, breaks: true }).disable('image')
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
  font: var(--fs-md)/1.9 var(--font-display);

  :deep(> * + *) { margin-top: 0.8em; }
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
