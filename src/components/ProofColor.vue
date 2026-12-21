<script setup lang="ts">
import { ref } from 'vue'
import InkMixer from './InkMixer.vue'

const model = defineModel<string>({required:true})
const dialog = ref<HTMLDialogElement>()
const sample = ref(model.value)
function open() {
  sample.value = model.value
  dialog.value?.showModal()
}
function apply() {
  model.value = sample.value
  dialog.value?.close()
}
</script>
<template>
  <button type="button" class="tint-link" aria-haspopup="dialog" @click="open">调衬色</button>
  <dialog ref="dialog" class="tint-dialog" aria-labelledby="tint-title">
    <h2 id="tint-title">工作台衬色</h2>
    <p>用于封套衬板与写信弹窗的蒙版。</p>
    <InkMixer v-model="sample" label="衬色" fallback="#294339"/>
    <footer>
      <button class="btn btn--ghost" type="button" @click="dialog?.close()">取消</button>
      <button class="btn btn--primary" type="button" @click="apply">应用衬色</button>
    </footer>
  </dialog>
</template>
<style scoped>
.tint-link {position:absolute;right:.85rem;bottom:.65rem;border:0;background:none;color:inherit;font:.72rem var(--font-display);padding:.4rem;text-decoration:underline;text-underline-offset:3px}
.tint-dialog {margin:auto;width:min(23rem,calc(100% - 2rem));padding:1.45rem;text-align:left;color:var(--ink-primary);background:var(--bg-paper) url('../assets/paper-grain.png');border:3px double var(--foil-highlight)}
.tint-dialog p {font-size:.85rem;color:var(--ink-secondary);margin:.6rem 0 1rem}
.tint-dialog footer {display:flex;justify-content:flex-end;gap:.6rem;margin-top:1rem}
.tint-dialog::backdrop {background:var(--workbench-veil,#20352ce0)}
</style>
