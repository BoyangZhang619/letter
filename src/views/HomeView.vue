<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import ArrowIcon from '@/components/svg/ArrowIcon.vue'
import EnvelopeMark from '@/components/svg/EnvelopeMark.vue'
import { isValidLetterCode, normalizeLetterCode } from '@/utils/letterCode'

const router = useRouter()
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
    <header class="masthead">
      <RouterLink class="brand" to="/" aria-label="信笺首页">
        <span class="brand-mark"><EnvelopeMark :size="23" /></span>信笺
      </RouterLink>
      <nav aria-label="主导航">
        <RouterLink to="/write">写信</RouterLink>
        <RouterLink to="/public">公共信箱</RouterLink>
      </nav>
    </header>

    <section class="desk" aria-labelledby="home-title">
      <div class="intro">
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

    <div class="services">
      <form class="service receive" novalidate @submit.prevent="openEnvelope">
        <h2>拆一封信</h2>
        <label for="letter-code">输入信封编号，拆开写给你的信。</label>
        <div class="code-row">
          <input id="letter-code" v-model="code" type="text" name="letterCode"
            autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14"
            placeholder="10 位信封编号" :aria-invalid="error ? 'true' : undefined"
            aria-describedby="letter-code-hint" @input="error = ''" />
          <button class="btn btn--primary" type="submit">拆信 <ArrowIcon :size="15" /></button>
        </div>
        <p id="letter-code-hint" class="hint" :class="{ error }" aria-live="polite">
          {{ error || '不区分大小写，可带连字符输入' }}
        </p>
      </form>
      <section class="service mailbox">
        <h2>公共信箱</h2>
        <p>读一封公开投递的信。</p>
        <RouterLink class="mail-link" to="/public">走进公共信箱 <ArrowIcon :size="17" /></RouterLink>
      </section>
    </div>
  </div>
</template>

<style scoped lang="scss">
.home {
  max-width: 78rem;
  margin-inline: auto;
  padding: 0 var(--page-gutter) 3rem;
}

.masthead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 5.5rem;
  border-bottom: 3px double var(--ink-primary);

  nav { display: flex; gap: clamp(1.3rem, 3vw, 2.4rem); }
  nav a { padding-block: 0.65rem; font-size: var(--fs-sm); text-decoration: none; }
  nav a:hover { text-decoration: underline; }
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  text-decoration: none;
  font: 600 1.8rem/1 var(--font-display);
  letter-spacing: 0.1em;
}

.brand-mark {
  padding: 4px;
  border: 1px solid var(--accent-seal);
  outline: 1px solid var(--accent-seal);
  outline-offset: 2px;
  color: var(--accent-seal);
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

.write-link, .mail-link {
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

.services {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  padding: 2rem 0;
  border-block: 1px solid var(--ink-primary);
}

.service {
  padding-inline: clamp(0.5rem, 2.5vw, 2.4rem);
  min-width: 0;

  h2 { font-size: clamp(1.5rem, 2.6vw, 2rem); margin-bottom: 0.6rem; }
  label, p { color: var(--ink-secondary); font-size: var(--fs-sm); }
}

.mailbox { padding-left: clamp(2rem, 5vw, 5rem); border-left: 1px solid var(--border-crease); }
.mail-link { margin-top: 1.35rem; border-bottom: 1px solid currentColor; color: var(--accent-seal); }
.mail-link:hover { color: var(--ink-primary); }

.code-row {
  display: flex;
  align-items: stretch;
  gap: 0.75rem;
  margin: 1.25rem 0 0.6rem;
  max-width: 28rem;
  input {
    min-width: 0;
    flex: 1;
    background: transparent;
    border: 0;
    border-bottom: 1px solid var(--ink-primary);
    border-radius: 0;
    padding: 0 0.2rem;
    font: 1rem var(--font-mono);
    text-transform: uppercase;
    &[aria-invalid='true'] { border-color: var(--danger); }
  }
}
.service .hint { font-size: var(--fs-xs); }
.service .error { color: var(--danger); }

@media (max-width: 680px) {
  .masthead { min-height: 4.35rem; }
  .desk { grid-template-columns: 1fr; gap: 2rem; padding-block: 2.25rem; }
  .intro { padding: 0; }
  .intro h1 { font-size: clamp(2.9rem, 10vw, 4rem); }
  .intro p { margin: 0.8rem 0 1.2rem; }
  .print { max-width: 30rem; }
  .services { grid-template-columns: 1fr; padding: 0; }
  .service { padding: 1.55rem 0; }
  .mailbox { border-left: 0; border-top: 1px solid var(--border-crease); }
  .mail-link { margin-top: 0.5rem; }
}
</style>
