<script setup lang="ts">
import WaxSeal from './WaxSeal.vue'
import EnvelopeOrnament from './EnvelopeOrnament.vue'
import { envelopeVariables, type EnvelopeDecoration } from '@/types/envelope'
defineProps<{ design?: string; decoration?: EnvelopeDecoration; recipient?: string; encrypted?: boolean; finish?: string }>()
</script>

<template>
  <div class="envelope-preview" :style="envelopeVariables(design)" aria-hidden="true">
    <EnvelopeOrnament :design="design" :finish="finish" :decoration="decoration" />
    <div class="envelope-preview__flap"></div>
    <WaxSeal class="envelope-preview__seal" :encrypted="decoration?.seal ? decoration.seal === 'serpent' : encrypted" :wax-color="decoration?.waxColor" :finish="finish"  />
    <span class="envelope-preview__address">{{ recipient || (decoration?.language === 'en' ? 'Dear friend' : '见字如面') }}</span>
    <span class="envelope-preview__stamp"></span>
  </div>
</template>

<style scoped lang="scss">
.envelope-preview {
  position: relative;
  isolation: isolate;
  width: 100%;
  aspect-ratio: 3 / 2;
  color: var(--ink-primary);
  background: var(--bg-paper) url('../assets/paper-grain.png');
  border: 1px solid var(--border-crease);
  box-shadow: 1px 3px 0 #29291b14;
  overflow: hidden;
}
.envelope-preview__flap {
  position: absolute;
  inset: 0 0 43%;
  clip-path: polygon(0 0, 100% 0, 50% 100%);
  background: var(--bg-paper-soft);
  opacity: 0.65;
}
.envelope-preview__seal {
  position: absolute;
  top: 48%;
  left: 50%;
  display: grid;
  place-items: center;
  width: 17%;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  height: auto;
}
.envelope-preview__address {
  position: absolute;
  bottom: 15%;
  left: 12%;
  max-width: 70%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-family: var(--font-display);
  letter-spacing: 0.2em;
}
.envelope-preview__stamp {
  position: absolute;
  width: 12%;
  aspect-ratio: 0.8;
  right: 9%;
  bottom: 12%;
  border: 3px double var(--accent-seal);
  opacity: 0.7;
}
</style>
