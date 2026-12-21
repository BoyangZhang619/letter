<script setup lang="ts">
import { computed } from 'vue'
import { getEnvelopeDesign, type EnvelopeDecoration } from '@/types/envelope'

const props = defineProps<{ design?: string; decoration?: EnvelopeDecoration; finish?: string }>()
const motif = computed(() => props.decoration?.motif ?? getEnvelopeDesign(props.design).motif)
</script>

<template>
  <span class="envelope-ornament" :class="['envelope-ornament--' + motif, 'finish-' + (finish || 'classic')]" :style="{ '--motif-color': decoration?.motifColor }" aria-hidden="true" >
    <i></i><i></i><b></b><b></b>
  </span>
</template>

<style scoped lang="scss">
.envelope-ornament {
  position: absolute;
  inset: 8px;
  border: 1px solid var(--border-crease);
  pointer-events: none;
  overflow: hidden;
  &::before {
    content: '';
    position: absolute;
    inset: 4px;
    border: 1px solid var(--border-crease);
    opacity: 0.6;
  }
  i {
    position: absolute;
    width: 45%;
    aspect-ratio: 1;
    background: var(--motif-color, var(--accent-seal));
    opacity: 0.21;
    mask-size: contain;
    mask-repeat: no-repeat;
    &:first-child { left: -12%; bottom: -12%; }
    &:nth-child(2) { right: -12%; top: -12%; transform: rotate(180deg); }
  }
}
.envelope-ornament--rosette i { mask-image: url('../assets/engraved-rosette.png'); }
.envelope-ornament--botanical i { mask-image: url('../assets/ornaments/botanical.png'); width: 38%; }
.envelope-ornament--stars i { mask-image: url('../assets/ornaments/stars.png'); width: 67%; }
.envelope-ornament--waves i { mask-image: url('../assets/ornaments/waves.png'); width: 55%; }
.envelope-ornament--deco i { mask-image: url('../assets/ornaments/deco.png'); width: 60%; }
.envelope-ornament--ginkgo i { mask-image: url('../assets/ornaments/ginkgo.png'); width: 51%; }
.envelope-ornament--plum i { mask-image: url('../assets/ornaments/plum.png'); width: 51%; }
.envelope-ornament--lattice i { mask-image: url('../assets/ornaments/lattice.png'); width: 51%; }
.envelope-ornament--compass i { mask-image: url('../assets/ornaments/compass.png'); width: 51%; }
.envelope-ornament b {
  position: absolute; width: 18%; aspect-ratio: 1; background: var(--accent-seal);
  mask: url('../assets/ornaments/filigree.png') left top / contain no-repeat;
  opacity: .48;
  &:nth-last-child(2) { top: 4px; left: 4px; }
  &:last-child { bottom: 4px; right: 4px; transform: rotate(180deg); }
}
.finish-gilt { border: 3px double var(--accent-seal); b { width: 31%; opacity: .68; } }
.finish-lace { border: 2px dotted var(--border-crease); b { width: 26%; } &::before { border-style: dashed; } }
</style>
