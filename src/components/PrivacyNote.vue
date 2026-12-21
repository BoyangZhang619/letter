<script setup lang="ts">
import { onMounted, ref } from 'vue'
import katex from 'katex'
import 'katex/dist/katex.min.css'

const emit = defineEmits<{close:[]}>()
const dialog = ref<HTMLDialogElement>()
const equation = katex.renderToString(String.raw`\begin{aligned}K&=\operatorname{PBKDF2}_{\mathrm{SHA\text{-}256}}(P,s,310000)\\ C&=\operatorname{Enc}_{\mathrm{AES\text{-}GCM}}(K,v,M)\end{aligned}`, {
  displayMode:true, throwOnError:true,
})
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="privacy" aria-labelledby="privacy-title" @close="emit('close')">
    <header><h2 id="privacy-title">关于加密的安全边界</h2><button type="button" aria-label="关闭" @click="dialog?.close()">×</button></header>
    <p>在勾选加密的情况下，写信页先在浏览器生成 24 字符的随机拆信密钥，再加密信件。正文、称呼、署名、信内日期和字体设置在信件内容内。服务器保存密文、盐、随机 IV 和投递元数据。拆信口令由寄信人另行交给收信人。</p>
    <div class="formula" v-html="equation"></div>
    <p>这里 <i>P</i> 指拆信口令，<i>s</i> 是盐，<i>v</i> 是随机 IV，<i>M</i> 是信件内容，<i>C</i> 是含有认证标签的密文。收信人用同一口令和盐派生同一密钥，并在浏览器验证标签后解密。</p>
    <h3>能核查的保证</h3>
    <p>在当前实现中，请求构造发生在加密步骤之后，加密信的请求体不含口令或原文。可以在公开源码和浏览器的网络面板中核查这一点。公开状态、编号、封缄时间、装帧及密文长度仍可见。</p>
    <h3>成立的条件</h3>
    <p>这项保证依赖浏览器实际运行经过审查的版本、两端设备可信，以及口令未向旁人泄露。它描述的是正常部署下的收发流程。能够替换前端代码的人仍可能在加密前或拆信时看到内容。加密依赖标准算法的安全假设，不能据此给出任何环境下都无法解密的数学证明。</p>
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
