<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import WaxSeal from './WaxSeal.vue'
import { getEnvelopeDesign, envelopeVariables, type EnvelopeDecoration } from '@/types/envelope'
import { formatDotDate } from '@/utils/format'
import { drawEnvelope } from '@/utils/envelopePrint'

const props = defineProps<{ design?: string; decoration?: EnvelopeDecoration; finish?: string; encrypted: boolean; recipient: string; sender: string; code: string; date: string | null; interactive?: boolean; opening?: boolean }>()
defineEmits<{ open: [] }>()
const canvas = ref<HTMLCanvasElement>()
const seal = ref<HTMLElement>()
const theme = computed(() => getEnvelopeDesign(props.design))
const english = computed(() => props.decoration?.language === 'en')
const address = computed(() => props.encrypted ? (english.value ? 'Private letter' : '密笺') : (english.value ? 'To ' : '致 ') + props.recipient)
let revision = 0
async function paint() {
  const version = ++revision
  if (!seal.value || !canvas.value) return
  const svg = seal.value.querySelector('svg')!
  const image = await drawEnvelope(theme.value, props.finish, props.decoration, svg, address.value,
    props.encrypted ? props.code : (english.value ? 'From ' : '寄自 ') + props.sender, props.date ? formatDotDate(props.date) : '')
  if (version === revision) canvas.value?.getContext('2d')?.drawImage(image, 0, 0)
}
onMounted(paint)
watch(() => ({...props}), paint, {flush:'post'})
</script>
<template>
  <div class="printed-envelope" :class="{'is-opening':opening}" :style="envelopeVariables(design)">
    <canvas ref="canvas" width="1080" height="720" :aria-label="theme.name + ' · ' + address" role="img"></canvas>
    <span ref="seal" hidden><WaxSeal :encrypted="decoration?.seal ? decoration.seal === 'serpent' : encrypted" :wax-color="decoration?.waxColor" :finish="finish" /></span>
    <button v-if="interactive" type="button" :disabled="opening" class="seal-hit" :aria-label="encrypted ? '输入密钥拆信' : '拆封阅读'" title="点击蜡印拆信" @click="$emit('open')"></button>
  </div>
</template>
<style scoped>
.printed-envelope { position:relative; width:100%; box-shadow:1px 5px 12px #30281b20; background:var(--bg-paper); }
canvas { display:block; width:100%; height:auto; }
.seal-hit { position:absolute; left:41%;top:36%;width:18%;height:27%;padding:0;border:0;border-radius:50%;background:transparent;cursor:pointer; }
.seal-hit:hover,.seal-hit:focus-visible { outline:2px dotted var(--accent-seal);outline-offset:3px; }
.is-opening { animation:break-seal 1.15s ease forwards; }
@keyframes break-seal { 50% {transform:perspective(800px) rotateX(-9deg) translateY(-4px)} 100% {opacity:0;transform:translateY(12px)} }
@media(prefers-reduced-motion:reduce){ .is-opening {animation:none} }
</style>
