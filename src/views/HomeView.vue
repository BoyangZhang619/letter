<script setup lang="ts">
import { defineAsyncComponent, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import ArrowIcon from '@/components/svg/ArrowIcon.vue'
import EnvelopeMark from '@/components/svg/EnvelopeMark.vue'
import { isValidLetterCode, normalizeLetterCode } from '@/utils/letterCode'

const router = useRouter()
const PrivacyNote = defineAsyncComponent(() => import('@/components/PrivacyNote.vue'))
const privacyOpen = ref(false)
const code = ref('')
const error = ref('')

function openEnvelope() {
  if (!code.value.trim()) {
    error.value = '请输入信封编号。'
    return
  }
  if (!isValidLetterCode(code.value)) {
    error.value = '信封编号应为 10 位字母与数字，请核对后再试。'
    return
  }
  error.value = ''
  void router.push({
    name: 'inbox',
    params: { letterCode: normalizeLetterCode(code.value) },
  })
}
</script>

<template>
  <div class="home">
    <section class="desk" aria-labelledby="home-title">
      <div class="intro">
        <p class="desk-name">信笺</p>
        <h1 id="home-title">写一封<br />安静的信<span>。</span></h1>
        <p>封进纸里，交给想读的人。</p>
        <RouterLink to="/write" class="write-link">
          <EnvelopeMark :size="19" /> 开始写信 <ArrowIcon :size="17" />
        </RouterLink>
      </div>
      <figure class="print">
        <img src="@/assets/river-print.webp" width="1100" height="720"
          alt="版画风格的江面，一叶帆船驶过远山与松岸。" />
      </figure>
    </section>

    <div id="services" class="services">
      <form class="service receive" novalidate @submit.prevent="openEnvelope">
        <div class="receipt-head"><span class="counter-mark" aria-hidden="true">取</span><h2>拆一封信</h2></div>
        <label for="letter-code">凭信封编号取件</label>
        <div class="code-row">
          <input id="letter-code" v-model="code" type="text" name="letterCode" autocomplete="off"
            autocapitalize="characters" spellcheck="false" maxlength="14" placeholder="10 位信封编号"
            :aria-invalid="error ? 'true' : undefined" aria-describedby="letter-code-hint" @input="error = ''" />
          <button class="tear" type="submit" aria-label="拆信"><span>启封</span><ArrowIcon :size="15"/></button>
        </div>
        <p id="letter-code-hint" class="hint" :class="{ error }" aria-live="polite">
          {{ error || '不区分大小写，可带连字符输入' }}
        </p>
      </form>
      <RouterLink class="service mailbox" to="/public" aria-label="走进公共信箱">
        <span class="mail-slot" aria-hidden="true"><i></i><b></b></span>
        <div class="mail-caption"><h2>公共信箱</h2><p>抽取一封公开投递的信</p></div>
        <span class="drawer-pull" aria-hidden="true"></span>
      </RouterLink>
    </div>
    <footer class="site-foot">
      <div><strong>信笺</strong><p>Co-authors · zhangby619 &amp; codex &amp; chatgpt 6.2 astra</p></div>
      <div><a href="https://github.com/BoyangZhang619/letter">查看 GitHub 源码 ↗</a>
      <button type="button" @click="privacyOpen=true">安全详情</button></div>
    </footer>
    <PrivacyNote v-if="privacyOpen" @close="privacyOpen=false"/>
  </div>
</template>

<style scoped lang="scss">
.home {
  max-width: 78rem;
  margin-inline: auto;
  padding: 0 var(--page-gutter) 3rem;
}

.desk {
  display: grid;
  grid-template-columns: 0.83fr 1.17fr;
  align-items: center;
  gap: clamp(2rem, 5vw, 5rem);
  padding: clamp(2.5rem, 5vw, 4.6rem) 0;
}

.intro {
  padding-left: clamp(0rem, 2vw, 2rem);

  h1 {
    font-family: 'STKaiti', 'KaiTi', var(--font-display);
    font-size: clamp(3rem, 5.8vw, 5.4rem);
    font-weight: 500;
    line-height: 1.2;
    letter-spacing: 0.035em;
  }

  h1 span { color: var(--accent-seal); }
  p {
    margin: 1.3rem 0 1.8rem;
    font: 1.15rem/1.8 var(--font-display);
    letter-spacing: 0.08em;
    color: var(--ink-secondary);
  }
}

.write-link {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 2.8rem;
  font-size: var(--fs-sm);
  text-decoration: none;
  letter-spacing: 0.08em;
}

.write-link {
  padding: 0.15rem 1.25rem;
  background: var(--accent-seal);
  color: var(--bg-paper);
  &:hover { background: var(--accent-seal-strong); }
}

.print {
  position: relative;
  margin: 0 3px;
  padding: clamp(0.5rem, 1.3vw, 1rem);
  border: 1px solid #9a9683;
  outline: 1px solid #b8b09a;
  outline-offset: 3px;
  background: var(--bg-paper);
  img { width: 100%; height: auto; border: 1px solid #868b77; }
}

.services { display:grid; grid-template-columns:1.12fr 1fr; gap:clamp(1.4rem,4vw,3rem); align-items:stretch; padding:clamp(3rem,7vw,6rem) 0; }
.service { position:relative; min-width:0; padding:clamp(1.5rem,3.5vw,3rem); }
.service h2 { font:600 clamp(1.55rem,3vw,2.2rem)/1.2 var(--font-display); }
.receive { border-block:3px double var(--foil-highlight); background:var(--bg-paper) url('../assets/paper-grain.png'); box-shadow:1px 4px 0 #44371c12; }
.receipt-head { display:flex; align-items:center; gap:.8rem; margin-bottom:1.3rem; }
.counter-mark { display:grid; place-items:center; width:2.15rem; aspect-ratio:1; border:3px double; color:var(--accent-seal); transform:rotate(-7deg); font:600 1.25rem var(--font-display); }
.receive label,.hint { font-size:var(--fs-sm); color:var(--ink-secondary); }
.code-row { display:flex; align-items:stretch; margin:.6rem 0; min-width:0; }
.code-row input { flex:1; min-width:0; border:0; border-block:1px solid var(--foil-highlight); padding:.65rem; background:var(--bg-paper-soft); font:1rem var(--font-mono); letter-spacing:.1em; text-transform:uppercase; }
.code-row input[aria-invalid=true] { border-color:var(--danger); }
.tear { display:flex; align-items:center; gap:.5rem; padding:.5rem .9rem; color:var(--bg-paper); background:var(--accent-seal); border:0; border-left:3px dotted var(--bg-paper); font:600 1rem var(--font-display); }
.tear:hover { transform:rotate(2deg); transform-origin:left center; }
.hint {font-size:.78rem;} .error {color:var(--danger);}
.mailbox { display:grid; align-content:center; gap:1.2rem; text-align:center; color:#f4e7c9; text-decoration:none; background:#294a3e url('../assets/paper-grain.png'); outline:1px solid #a59d79; outline-offset:-8px; }
.mailbox h2 { color:inherit; } .mailbox p { font-size:.85rem; margin:.3rem 0; }
.mail-slot { display:block; position:relative; height:2.7rem; width:min(78%,16rem); margin:auto; overflow:hidden; border-bottom:6px solid #162b23; }
.mail-slot i,.mail-slot b { position:absolute; left:25%; bottom:-1.4rem; width:52%; height:3.3rem; transform:rotate(-7deg); background:#e2d3b3; border:3px double #ae9670; transition:transform .24s; }
.mail-slot b { left:30%; bottom:-1.8rem; transform:rotate(6deg); background:#f7efd9; }
.mail-slot b::before { content:''; position:absolute; inset:-100% 18% 30%; border:1px solid #b9a37b; transform:rotate(30deg); }
.mailbox:is(:hover,:focus-visible) .mail-slot b { transform:translateY(-.7rem) rotate(2deg); }
.drawer-pull { display:block; width:4rem; height:.6rem; border:2px solid #bfac7e; border-top-width:4px; border-radius:2px 2px 6px 6px; margin:auto; }
@media (max-width: 680px) {
  .masthead { min-height: 4.35rem; }
  .desk { grid-template-columns: 1fr; gap: 2rem; padding-block: 2.25rem; }
  .intro { padding: 0; }
  .intro h1 { font-size: clamp(2.9rem, 10vw, 4rem); }
  .intro p { margin: 0.8rem 0 1.2rem; }
  .print { max-width: 30rem; }
  .services { grid-template-columns:1fr; padding-block:2.5rem; }

}

.desk { min-height:100svh; position:relative; padding-block:clamp(2rem,7vw,5rem) 6rem; }
.desk::after { content:''; position:absolute; top:1.15rem; right:0; width:clamp(3rem,11vw,8rem); aspect-ratio:1; background:var(--accent-seal); mask:url('../assets/ornaments/filigree.png') center / contain; transform:rotate(90deg); opacity:.32; pointer-events:none; }
.desk::before { content:''; position:absolute; inset:1rem 0; border-block:3px double var(--foil-highlight); pointer-events:none; }
.intro .desk-name { margin:0 0 1.5rem; padding-bottom:.45rem; border-bottom:1px solid var(--foil-highlight); width:max-content; color:var(--accent-seal); }
.services { min-height:48svh; align-content:center; scroll-margin-top:1rem; }
.site-foot { display:flex; justify-content:space-between; flex-wrap:wrap; gap:1.25rem; border-top:3px double var(--foil-highlight); padding:2rem clamp(.6rem,2vw,1.5rem) 1rem; font-size:.88rem; background:transparent; }
.site-foot strong { font:1.5rem var(--font-display); }
.site-foot a,.site-foot button { display:block; margin-bottom:.65rem; color:var(--accent-seal); }
.site-foot button { padding:0; border:0; background:none; text-decoration:underline; }
</style>
