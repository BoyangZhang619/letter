<script setup lang="ts">
import { onMounted, ref } from 'vue'
import EnvelopePreview from './EnvelopePreview.vue'
import { ENVELOPE_DESIGNS, FINISHES, MOTIFS, SEALS, getEnvelopeDesign, getFinish, type EnvelopeDecoration, type EnvelopeDesign, type EnvelopeFinish } from '@/types/envelope'

const props = defineProps<{ selected: EnvelopeDesign; decoration?: EnvelopeDecoration; recipient: string; finish: EnvelopeFinish; encrypted: boolean; editing?: boolean }>()
const emit = defineEmits<{ confirm: [design: EnvelopeDesign, finish: EnvelopeFinish, decoration: EnvelopeDecoration]; close: [] }>()
const selected = ref(props.selected)
const finish = ref(props.finish)
const custom = ref<EnvelopeDecoration>({ ...props.decoration })
function setColor(field: 'motifColor' | 'waxColor', value: string, alpha: number) {
  custom.value = { ...custom.value, [field]: value.slice(0,7) + Math.round(alpha).toString(16).padStart(2,'0') }
}
function opacity(color?: string) {
  return color ? parseInt(color.slice(7), 16) : 255
}
const dialog = ref<HTMLDialogElement>()
const focusBefore = document.activeElement as HTMLElement | null

onMounted(() => dialog.value?.showModal())

function close() {
  dialog.value?.close()
  focusBefore?.focus()
  emit('close')
}
</script>

<template>
  <dialog ref="dialog" class="designer" aria-labelledby="designer-title" @cancel.prevent="close">
    <header class="designer__header">
      <div>
        <h2 id="designer-title">装帧与封缄</h2>
      </div>
      <button autofocus class="designer__close" type="button" aria-label="关闭信封设计" @click="close">×</button>
    </header>
    <div class="designer__body">
      <section class="designer__preview" aria-label="信封效果">
        <EnvelopePreview :finish="finish" :decoration="custom" :encrypted="encrypted" :design="selected" :recipient="recipient" />
        <label class="finish-choice">封缄工艺
          <select v-model="finish"><option v-for="item in FINISHES" :key="item.id" :value="item.id">{{ item.label }}</option></select>
        </label>
        <div class="custom-decoration">
          <label>花纹<select v-model="custom.motif" aria-label="花纹"><option :value="undefined">随纸色</option><option v-for="(name,id) in MOTIFS" :key="id" :value="id">{{ name }}</option></select></label>
          <label>泥印图案<select v-model="custom.seal" aria-label="泥印图案"><option :value="undefined">随加密状态</option><option v-for="(name,id) in SEALS" :key="id" :value="id">{{ name }}</option></select></label>
          <label>花纹颜色<input type="color" :value="custom.motifColor?.slice(0,7) ?? getEnvelopeDesign(selected).accent"
            @input="setColor('motifColor', ($event.target as HTMLInputElement).value, opacity(custom.motifColor))" /></label>
          <label>花纹不透明度<input type="range" min="0" max="255" :value="opacity(custom.motifColor)"
            @input="setColor('motifColor', custom.motifColor ?? getEnvelopeDesign(selected).accent, Number(($event.target as HTMLInputElement).value))" /></label>
          <label>泥印颜色<input type="color" :value="custom.waxColor?.slice(0,7) ?? getFinish(finish).wax"
            @input="setColor('waxColor', ($event.target as HTMLInputElement).value, opacity(custom.waxColor))" /></label>
          <label>泥印不透明度<input type="range" min="0" max="255" :value="opacity(custom.waxColor)"
            @input="setColor('waxColor', custom.waxColor ?? getFinish(finish).wax, Number(($event.target as HTMLInputElement).value))" /></label>
          <button class="btn btn--ghost btn--sm" type="button" @click="custom = {}">恢复默认纹样与颜色</button>
        </div>
      </section>
      <fieldset class="designer__options">
        <legend>信封款式</legend>
        <label v-for="design in ENVELOPE_DESIGNS" :key="design.id"
          class="designer__option" :class="{ 'is-selected': selected === design.id }">
          <input v-model="selected" type="radio" name="envelope-design" :value="design.id" />
          <EnvelopePreview :finish="finish" :encrypted="encrypted" :design="design.id" />
          <span>{{ design.name }}</span>
        </label>
      </fieldset>
    </div>
    <footer class="designer__footer">
      <button class="btn btn--ghost" type="button" @click="close">返回修改</button>
      <button class="btn btn--primary" type="button" @click="emit('confirm', selected, finish, custom)">{{ editing ? '应用装帧' : '确认款式并封缄' }}</button>
    </footer>
  </dialog>
</template>

<style scoped lang="scss">
.designer {
  position: fixed;
  inset: 0;
  width: min(60rem, calc(100% - 2rem));
  max-height: calc(100dvh - 2rem);
  margin: auto;
  padding: 0;
  border: 1px solid var(--foil-highlight);
  outline: 4px double var(--border-crease);
  outline-offset: -8px;
  color: var(--ink-primary);
  background: var(--bg-canvas) url('../assets/paper-grain.png');
  overflow: auto;
  &::backdrop { background: #18231ed4; }
}
.designer__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 2rem 2rem 1.4rem;
  border-bottom: 1px solid var(--border-crease);
  h2 { font-size: clamp(1.4rem, 3vw, 2rem); }
}
.designer__eyebrow { font-size: var(--fs-xs); color: var(--accent-seal); letter-spacing: 0.15em; margin-bottom: 0.5rem; }
.designer__close { border: 0; background: transparent; font-size: 2rem; line-height: 1; min-width: 44px; min-height: 44px; }
.designer__body { display: grid; grid-template-columns: 1fr 1.1fr; gap: 2rem; padding: 2rem; }
.designer__preview {
  align-self: center;
  p { margin-top: 1.5rem; color: var(--ink-secondary); font: 0.9rem var(--font-display); text-align: center; letter-spacing: 0.1em; }
}
.designer__options {
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8rem;
  padding: 0;
  border: 0;
  legend { margin-bottom: 0.8rem; font-size: var(--fs-sm); color: var(--ink-secondary); }
}
.designer__option {
  position: relative;
  display: block;
  padding: 0.4rem;
  cursor: pointer;
  border: 1px solid transparent;
  span { display: block; margin-top: 0.5rem; padding-left: 1.4rem; font: 0.9rem var(--font-display); }
  input { position: absolute; bottom: 0.5rem; left: 0.5rem; accent-color: var(--accent-seal); }
  &.is-selected { border-color: var(--accent-seal); background: var(--bg-paper); }
  &:focus-within { outline: 2px solid var(--accent-seal); outline-offset: 2px; }
}
.designer__footer {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  border-top: 1px solid var(--border-crease);
  padding: 1rem 2rem;
  background: var(--bg-canvas);
}
@media (max-width: 680px) {
  .designer__header { padding: 1.25rem; }
  .designer__body { grid-template-columns: 1fr; padding: 1.25rem; gap: 1.25rem; }
  .designer__preview { width: min(100%, 21rem); margin-inline: auto; }
  .designer__preview p { margin-top: 0.75rem; }
  .designer__footer { padding: 1rem; }
}
.finish-choice { display:flex; align-items:center; justify-content:center; gap:.75rem; margin-top:1.2rem; font-size:.9rem; }
.finish-choice select { color:var(--ink-primary); background:var(--bg-paper); border:1px solid var(--border-crease); padding:.55rem; }
.custom-decoration { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.65rem; margin-top:1rem; text-align:left; }
.custom-decoration label { display:grid; gap:.35rem; font-size:.85rem; }
.custom-decoration input,.custom-decoration select { width:100%; min-width:0; accent-color:var(--accent-seal); }
.custom-decoration button { grid-column:1/-1; }
</style>
