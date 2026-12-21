<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import MarkdownBody from './MarkdownBody.vue'
import type { LetterFormat } from '@/types/letter'

const body = defineModel<string>({ required: true })
defineProps<{ format: LetterFormat; status: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const editor = ref<HTMLTextAreaElement>()
const toggle = ref<HTMLButtonElement>()
const preview = ref(false)
const position = ref<{x:number; y:number} | null>(null)
let drag: {id:number; x:number; y:number; left:number; top:number} | null = null
let moved = false
let observer: ResizeObserver | undefined
function place(x:number, y:number) {
  if (!dialog.value || !toggle.value) return
  const pad = 10
  position.value = {
    x: Math.max(pad, Math.min(x, dialog.value.clientWidth - toggle.value.offsetWidth - pad)),
    y: Math.max(pad, Math.min(y, dialog.value.clientHeight - toggle.value.offsetHeight - pad)),
  }
}
function start(event:PointerEvent) {
  const button = toggle.value
  if (!button || drag || event.button !== 0) return
  moved = false
  drag = { id:event.pointerId, x:event.clientX, y:event.clientY, left:button.offsetLeft, top:button.offsetTop }
  button.setPointerCapture(event.pointerId)
}
function move(event:PointerEvent) {
  if (!drag || drag.id !== event.pointerId) return
  const dx = event.clientX - drag.x
  const dy = event.clientY - drag.y
  if (Math.hypot(dx,dy) > 5) moved = true
  if (moved) place(drag.left + dx, drag.top + dy)
}
function swap(event:MouseEvent) {
  if (event.detail && moved) { moved = false; return }
  preview.value = !preview.value
  if (!preview.value) void nextTick(() => editor.value?.focus())
}
function fit() {
  const height = window.visualViewport?.height
  if (dialog.value && height) dialog.value.style.height = height + 'px'
  if (position.value) place(position.value.x, position.value.y)
}
function close() { dialog.value?.close(); emit('close') }
onMounted(() => {
  dialog.value?.showModal()
  editor.value?.focus()
  fit()
  window.visualViewport?.addEventListener('resize', fit)
  if (dialog.value) {
    observer = new ResizeObserver(fit)
    observer.observe(dialog.value)
  }
})
onBeforeUnmount(() => { observer?.disconnect(); window.visualViewport?.removeEventListener('resize', fit) })
</script>

<template>
  <dialog ref="dialog" class="focus-editor" aria-label="专注写信" @cancel.prevent="close">
    <header><h2>正文</h2><small role="status">{{ status }}</small>
      <button class="btn btn--ghost" @click="close">完成编辑</button>
    </header>
    <div class="panes" :class="{ markdown: format === 'markdown', reading: preview }">
      <textarea ref="editor" v-model="body" aria-label="信件正文" placeholder="见字如面……" spellcheck="false"></textarea>
      <section v-if="format === 'markdown'" class="preview" aria-label="实时预览">
        <h3>实时预览</h3>
        <MarkdownBody v-if="body.trim()" :source="body" />
        <p v-else>写下第一行后，即可在这里看到排版。</p>
      </section>
    </div>
    <button v-if="format === 'markdown'" ref="toggle" class="floating" type="button"
      :style="position ? {left:position.x+'px',top:position.y+'px',right:'auto',bottom:'auto'} : undefined"
      :aria-pressed="preview" title="点击切换，可拖动位置"
      @pointerdown="start" @pointermove="move" @pointerup="drag = null" @pointercancel="drag = null"
      @click="swap">{{ preview ? '写字' : '预览' }} ⇄</button>
  </dialog>
</template>

<style scoped>
.focus-editor[open] {
  position:fixed; inset:0; display:flex; flex-direction:column; width:100%; height:100dvh;
  max-width:none; max-height:none; margin:0; border:0; padding:0; overflow:hidden;
  background:var(--bg-paper) url('../assets/paper-grain.png'); color:var(--ink-primary);
}
header { display:flex; align-items:center; gap:1em; padding:.7rem clamp(.8rem,4vw,4rem); border-bottom:3px double var(--border-crease); }
header h2 { font-size:1.2rem; }
header small { flex:1; font-size:.75rem; color:var(--ink-secondary); }
.panes { flex:1; min-height:0; display:grid; grid-template-columns:minmax(0,1fr); }
.markdown { grid-template-columns:repeat(2,minmax(0,1fr)); }
textarea,.preview { min-width:0; min-height:0; overflow:auto; border:0; resize:none; padding:clamp(1.4rem,4vw,4rem); }
textarea { width:100%; height:100%; background:transparent; color:inherit; font:1.2rem/2 var(--letter-font,var(--font-display)); outline-offset:-3px; }
.markdown textarea { font:1rem/1.95 var(--font-mono); }
textarea,.preview {
  --rule-height: 2.4rem;
  --page-pad: clamp(1.4rem,4vw,4rem);
  --rule-color: color-mix(in srgb,var(--foil-highlight) 28%,transparent);
  background-image: url('../assets/paper-grain.png'),
    linear-gradient(90deg,transparent calc(var(--page-pad) - 0.7rem),#a85c4929 0, #a85c4929 calc(var(--page-pad) - 0.7rem + 1px),transparent 0),
    repeating-linear-gradient(to bottom, transparent 0 calc(var(--rule-height) - 1px),var(--rule-color) 0 var(--rule-height));
  background-position: 0 0,0 0,0 calc(var(--page-pad) - .25rem);
  background-attachment: local;
}
.markdown textarea { --rule-height: 1.95rem; }
.preview { border-left:1px solid var(--border-crease); }
.preview h3 { font-size:.85rem; color:var(--accent-seal); margin-bottom:1.5rem; }
.floating { display:none; }
@media(max-width:759px) {
  .markdown { grid-template-columns:minmax(0,1fr); }
  .markdown:not(.reading) .preview,.markdown.reading textarea { display:none; }
  textarea,.preview { padding-bottom:6rem; }
  .floating { display:block; position:absolute; right:1rem; bottom:max(1.2rem,env(safe-area-inset-bottom)); padding:.8rem 1.1rem;
    touch-action:none; user-select:none; border:3px double var(--bg-paper); background:var(--accent-seal) url('../assets/paper-grain.png'); color:var(--bg-paper); font:600 .9rem var(--font-display); }
}
</style>
