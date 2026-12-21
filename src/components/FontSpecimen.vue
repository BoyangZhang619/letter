<script setup lang="ts">
import { computed, ref } from 'vue'
import { chineseFonts, englishFonts } from '@/utils/letterFonts'

const props = defineProps<{ language: 'zh' | 'en' }>()
const model = defineModel<string>({ required:true })
const dialog = ref<HTMLDialogElement>()
const fonts = computed<Record<string, {name:string; family:string}>>(() =>
  props.language === 'zh' ? chineseFonts : englishFonts)
const label = computed(() => props.language === 'zh' ? '中文字体' : '英文字体')
const specimen = computed(() => props.language === 'zh' ? '见字如面' : 'Dear friend,')
function choose(id:string) {
  model.value = id
  dialog.value?.close()
}
</script>

<template>
  <div class="type-case">
    <button type="button" class="type-slip" :aria-label="label+'：'+fonts[model]?.name" aria-haspopup="dialog" @click="dialog?.showModal()">
      <span class="type-caption">{{ label }} <span aria-hidden="true">⌄</span></span>
      <span class="type-sample" :style="{fontFamily:fonts[model]?.family}">{{ specimen }}</span>
      <span class="type-name">{{ fonts[model]?.name }}</span>
    </button>
    <dialog ref="dialog" class="type-drawer" :aria-label="label">
      <header><h2>{{ label }}</h2><button type="button" class="btn btn--ghost btn--sm" @click="dialog?.close()">收起</button></header>
      <div class="type-grid">
        <button v-for="(font,id) in fonts" :key="id" type="button" :aria-label="font.name" :aria-pressed="id===model"
          @click="choose(String(id))">
          <span class="type-sample" :style="{fontFamily:font.family}">{{ specimen }}</span>
          <span class="type-name">{{ font.name }}</span>
        </button>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.type-case {min-width:0}
.type-slip,.type-grid button {
  display:grid;align-content:start;text-align:left;gap:.35rem;width:100%;height:100%;min-width:0;
  padding:.65rem .9rem;background:var(--bg-paper) url('../assets/paper-grain.png');
  border:1px solid var(--border-crease);color:var(--ink-primary);box-shadow:2px 2px 0 var(--bg-paper-soft);
}
.type-caption {display:flex;justify-content:space-between;font-size:.74rem;color:var(--ink-secondary)}
.type-sample {display:block;font-size:clamp(1.15rem,2vw,1.5rem);line-height:1.45}
.type-name {font-size:.72rem;color:var(--ink-secondary);overflow-wrap:anywhere}
.type-slip:hover,.type-grid button:hover {border-color:var(--accent-seal)}
.type-drawer {
  width:min(35rem,calc(100% - 2rem));max-height:80dvh;margin:auto;padding:1.3rem;
  color:var(--ink-primary);background:var(--bg-canvas) url('../assets/paper-grain.png');border:3px double var(--foil-highlight)
}
.type-drawer::backdrop {background:var(--workbench-veil,#24352bd1)}
header {display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:.9rem;padding-bottom:.8rem;border-bottom:1px solid var(--border-crease)}
header h2 {font-size:1.4rem}
.type-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.55rem}
.type-grid button[aria-pressed=true] {border-color:var(--accent-seal);outline:1px solid var(--accent-seal);outline-offset:-4px}
</style>
