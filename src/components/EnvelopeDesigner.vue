<script setup lang="ts">
import { onMounted, ref } from 'vue'
import PrintChoices from './PrintChoices.vue'
import InkMixer from './InkMixer.vue'
import EnvelopePreview from './EnvelopePreview.vue'
import { ENVELOPE_DESIGNS, FINISHES, MOTIFS, SEALS, getEnvelopeDesign, getFinish, type EnvelopeDecoration, type EnvelopeDesign, type EnvelopeFinish } from '@/types/envelope'

const props = defineProps<{ selected: EnvelopeDesign; decoration?: EnvelopeDecoration; recipient: string; finish: EnvelopeFinish; encrypted: boolean; editing?: boolean }>()
const emit = defineEmits<{ confirm: [design: EnvelopeDesign, finish: EnvelopeFinish, decoration: EnvelopeDecoration]; close: [] }>()
const selected = ref(props.selected)
const finish = ref(props.finish)
const custom = ref<EnvelopeDecoration>({ ...props.decoration })
const motifOptions = [{value:undefined,label:'随纸色'}, ...Object.entries(MOTIFS).map(([value,label])=>({value:value as keyof typeof MOTIFS,label}))]
const sealOptions = [{value:undefined,label:'随加密状态'}, ...Object.entries(SEALS).map(([value,label])=>({value:value as keyof typeof SEALS,label}))]
const finishOptions = FINISHES.map(({id,label})=>({value:id,label}))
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
        <div class="custom-decoration">
          <PrintChoices v-model="finish" label="封缄工艺" :choices="finishOptions"/>
          <PrintChoices v-model="custom.motif" label="花纹" :choices="motifOptions"/>
          <PrintChoices v-model="custom.seal" label="泥印图案" :choices="sealOptions"/>
          <InkMixer v-model="custom.motifColor" label="花纹颜色" :fallback="getEnvelopeDesign(selected).accent"/>
          <InkMixer v-model="custom.waxColor" label="泥印颜色" :fallback="getFinish(finish).wax"/>
          <button class="btn btn--ghost btn--sm" type="button" @click="custom = {language:custom.language}">恢复默认纹样与颜色</button>
        </div>
      </section>
      <fieldset class="designer__options">
        <legend>信封款式</legend>
        <label v-for="design in ENVELOPE_DESIGNS" :key="design.id"
          class="designer__option" :class="{ 'is-selected': selected === design.id }">
          <input v-model="selected" type="radio" name="envelope-design" :value="design.id" />
          <EnvelopePreview :finish="finish" :decoration="{language:custom.language}" :encrypted="encrypted" :design="design.id" />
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
  &::backdrop { background: var(--workbench-veil,#18231ed4); }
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
.custom-decoration { display:grid; gap:.9rem; margin-top:1.3rem; text-align:left; }
.designer__options { align-self:start; }
</style>
