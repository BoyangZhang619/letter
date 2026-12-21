<script setup lang="ts">
import { onMounted, ref } from 'vue'
const emit = defineEmits<{close:[]}>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="privacy" aria-labelledby="privacy-title" @close="emit('close')">
    <header><h2 id="privacy-title">安全详情</h2><button type="button" aria-label="关闭" @click="dialog?.close()">×</button></header>
    <p>每封加密信的拆信密钥，都由浏览器的安全随机数生成器独立生成。它有 24 个字符，不取自名字、生日或常用词。</p>
    <p>浏览器先加密信件，再上传密文。密钥留在你的设备上，二维码里也只有拆信地址。请把密钥单独交给收信人：拿到信件和密钥的人就能阅读。</p>
  </dialog>
</template>

<style scoped>
.privacy { width:min(44rem,calc(100% - 2rem)); max-height:calc(100dvh - 2rem); margin:auto; padding:clamp(1rem,4vw,2.5rem); background:var(--bg-paper) url('../assets/paper-grain.png'); color:var(--ink-primary); border:3px double var(--foil-highlight); }
.privacy::backdrop { background:#22282180; }
header { display:flex; align-items:center; justify-content:space-between; gap:1rem; }
header button { border:0; background:transparent; font-size:1.6rem; min-width:44px; min-height:44px; }
p,h3 { margin-top:1rem; }
.formula { overflow:auto; font-size:.85rem; margin-top:1rem; }
</style>
