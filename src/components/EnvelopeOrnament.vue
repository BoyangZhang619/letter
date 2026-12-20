<script setup lang="ts">
import { computed } from 'vue'
import { getEnvelopeDesign } from '@/types/envelope'

const props = defineProps<{ design?: string }>()
const motif = computed(() => getEnvelopeDesign(props.design).motif)
</script>

<template>
  <span class="envelope-ornament" :class="'envelope-ornament--' + motif" aria-hidden="true">
    <i></i><i></i>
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
    background: var(--accent-seal);
    opacity: 0.21;
    mask-size: contain;
    mask-repeat: no-repeat;
    &:first-child { left: -12%; bottom: -12%; }
    &:last-child { right: -12%; top: -12%; transform: rotate(180deg); }
  }
}
.envelope-ornament--rosette i { mask-image: url('../assets/engraved-rosette.png'); }
.envelope-ornament--botanical i { mask-image: url('../assets/ornaments/botanical.png'); width: 38%; }
.envelope-ornament--stars i { mask-image: url('../assets/ornaments/stars.png'); width: 67%; }
.envelope-ornament--waves i { mask-image: url('../assets/ornaments/waves.png'); width: 55%; }
.envelope-ornament--deco i { mask-image: url('../assets/ornaments/deco.png'); width: 60%; }
</style>
