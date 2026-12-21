<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { DEMO_KEYS, findDemoLetter, getLetter } from '@/api/letters'
import type { LetterContent, LetterRecord } from '@/types/letter'
import { CryptoError, decryptText, parseCipherPayload } from '@/utils/crypto'
import { formatDate } from '@/utils/format'
import { isValidLetterCode, normalizeLetterCode } from '@/utils/letterCode'
import { ApiError } from '@/api/client'
import SharePostcard from '@/components/SharePostcard.vue'
import PrintedEnvelope from '@/components/PrintedEnvelope.vue'
import { fontStyle } from '@/utils/letterFonts'
import { downloadBlob } from '@/utils/envelopePrint'
import EnvelopeOrnament from '@/components/EnvelopeOrnament.vue'
import { envelopeVariables } from '@/types/envelope'
import MarkdownBody from '@/components/MarkdownBody.vue'
import LockEmblem from '@/components/svg/LockEmblem.vue'
import PostmarkBadge from '@/components/svg/PostmarkBadge.vue'

const props = defineProps<{ letterCode: string }>()

const code = computed(() => normalizeLetterCode(props.letterCode))
const codeValid = computed(() => isValidLetterCode(props.letterCode))

const letter = ref<LetterRecord | null>(null)
const english = computed(() => letter.value?.decoration?.language === 'en')
const loading = ref(true)
const loadError = ref('')
/** 仅用于脚手架阶段提示演示加密信件的密钥，联调后随演示样张一并删除 */
const demoKey = computed(() => DEMO_KEYS[code.value] ?? '')
const isEncrypted = computed(() => !!letter.value?.isEncrypted)
const titleId = computed(() => `letter-title-${code.value}`)

/** closed: 未拆封 / 待解密；opening: 翻盖动效中；opened: 信纸已铺开 */
type Stage = 'closed' | 'opening' | 'opened'
const stage = ref<Stage>('closed')
const content = ref<LetterContent | null>(null)

const keyInput = ref('')
const noteOpen = ref(false)
const paper = ref<HTMLElement>()
const exporting = ref(false)
const exportError = ref('')
async function saveImage() {
  if (!paper.value || stage.value !== 'opened' || exporting.value) return
  exporting.value = true
  exportError.value = ''
  try {
    await document.fonts.ready
    const { toBlob } = await import('html-to-image')
    const width = paper.value.offsetWidth
    const height = paper.value.offsetHeight
    const pixelRatio = Math.min(2, 16384 / Math.max(width,height), Math.sqrt(40_000_000 / (width * height)))
    const backgroundColor = getComputedStyle(paper.value).backgroundColor
    const image = await toBlob(paper.value, {
      pixelRatio, preferredFontFormat:'woff2', backgroundColor,
      // Avoid rasterizing the page-wide SVG turbulence filter inside a foreignObject.
      style: { backgroundImage:'none', backgroundColor, opacity:'1', transform:'none', margin:'0' },
    })
    if (!image) throw new Error()
    downloadBlob(image, '信笺-' + code.value + '.png')
  } catch {
    exportError.value = '图片生成失败，请重试。'
  } finally { exporting.value = false }
}
function saveText() {
  if (!content.value || stage.value !== 'opened') return
  const {recipient,body,signature,date} = content.value
  const text = content.value.format === 'markdown' ? body : [recipient && (english.value ? 'To ' : '致 ')+recipient,body,signature,date].filter(Boolean).join('\r\n\r\n')
  downloadBlob(new Blob([content.value.format === 'markdown' ? '' : '\uFEFF',text],{type:'text/plain;charset=utf-8'}),'信笺-'+code.value+'.txt')
}
function pressSeal() {
  if (stage.value !== 'closed') return
  if (isEncrypted.value) {
    noteOpen.value = true
    void nextTick(() => document.getElementById('inbox-key')?.focus())
  }
  else startOpening()
}
function clearNote(restoreFocus = true) {
  noteOpen.value = false
  if (restoreFocus) void nextTick(() => document.querySelector<HTMLButtonElement>('.seal-hit')?.focus())
  keyInput.value = ''
  showKey.value = false
  decryptError.value = ''
}
const showKey = ref(false)
const decrypting = ref(false)
const decryptError = ref('')
const shake = ref(false)

const OPEN_DURATION = 1150
const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

let openTimer: ReturnType<typeof setTimeout> | undefined

async function loadLetter() {
  loading.value = true
  loadError.value = ''
  try {
    if (!codeValid.value) return
    const record = findDemoLetter(code.value) ?? await getLetter(code.value)
    if (record.status !== 'sealed') return
    if (!record.isEncrypted) content.value = parseLetterContent(record.content)
    letter.value = record
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) {
      loadError.value = '暂时无法读取这封信，请稍后重试。'
    }
  } finally {
    loading.value = false
  }
}
onMounted(loadLetter)

onBeforeUnmount(() => {
  if (openTimer) clearTimeout(openTimer)
})

function parseLetterContent(raw: string): LetterContent | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const record = parsed as Record<string, unknown>
    if (typeof record.body !== 'string') return null
    return {
      recipient: typeof record.recipient === 'string' ? record.recipient : '',
      body: record.body,
      fontZh: typeof record.fontZh === 'string' ? record.fontZh : undefined,
      fontEn: typeof record.fontEn === 'string' ? record.fontEn : undefined,
      format: record.format === 'markdown' ? 'markdown' : 'plain',
      signature: typeof record.signature === 'string' ? record.signature : '',
      date: typeof record.date === 'string' ? record.date : '',
    }
  } catch {
    return null
  }
}

// ---------- 本地解密（零知识：密钥不上传） ----------

async function verifyAndOpen() {
  const record = letter.value
  if (!record || decrypting.value) return
  decryptError.value = ''

  if (!keyInput.value) {
    decryptError.value = '请输入解密密钥。'
    return
  }
  const payload = parseCipherPayload(record.content)
  if (!payload) {
    decryptError.value = '这封信的密文已损坏，无法解密。'
    return
  }

  decrypting.value = true
  try {
    const plain = await decryptText(payload, keyInput.value)
    const parsed = parseLetterContent(plain)
    if (!parsed) {
      throw new CryptoError('MALFORMED', '解密成功，但信件内容格式异常。')
    }
    content.value = parsed
    clearNote(false)
    startOpening()
  } catch (error) {
    if (error instanceof CryptoError) {
      decryptError.value =
        error.code === 'DECRYPT_FAILED'
          ? '密钥不正确，无法解密这封信。请检查后重试。'
          : error.message
    } else {
      decryptError.value = '解密失败，请稍后重试。'
    }
    await triggerShake()
  } finally {
    decrypting.value = false
  }
}

async function triggerShake() {
  shake.value = false
  await nextTick()
  shake.value = true
}

function onAnimationEnd() {
  shake.value = false
}

// ---------- 翻盖拆封动效 ----------

function startOpening() {
  if (!letter.value || !content.value || stage.value !== 'closed') return
  if (openTimer) clearTimeout(openTimer)

  if (prefersReducedMotion) {
    stage.value = 'opened'
    focusHeading()
    return
  }

  stage.value = 'opening'
  openTimer = setTimeout(() => {
    stage.value = 'opened'
    focusHeading()
  }, OPEN_DURATION)
}

function focusHeading() {
  void nextTick(() => {
    const el = document.getElementById(titleId.value)
    if (!el) return
    el.focus({ preventScroll: true })
    if (el.getBoundingClientRect().top >= 0 && el.getBoundingClientRect().bottom <= window.innerHeight) return
    el.scrollIntoView({
      block: 'start',
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
  })
}
</script>

<template>
  <div class="inbox" :class="{ 'inbox--reading':stage === 'opened' }">
    <button class="quill" type="button" popovertarget="inbox-actions" aria-label="信封选项" title="信封选项">
      <svg viewBox="0 0 48 48" width="38" height="38" fill="none" aria-hidden="true">
        <path d="M9 38C10 23 19 8 39 4C39 12 36 18 32 22L26 24L29 24Q22 34 9 38Z" fill="currentColor" opacity=".86"/>
        <path d="M6 44Q18 23 36 8" stroke="currentColor" stroke-width="1.8"/>
        <path d="M12 34L34 11M18 27l1-7m5 1 7-3m-9 6 1-9m-7 16 8-3" stroke="var(--bg-paper)" stroke-width=".85"/>
      </svg>
    </button>
    <nav :style="envelopeVariables(letter?.envelopeDesign)" id="inbox-actions" popover class="inbox-actions" aria-label="信封选项">
      <h2>信封选项</h2>
      <RouterLink to="/write">新写一封 <span>↗</span></RouterLink>
      <RouterLink to="/">回到首页</RouterLink>
      <RouterLink to="/public">公共信箱</RouterLink>
      <template v-if="letter">
        <button type="button" :disabled="stage !== 'opened' || exporting" @click="saveImage">
          {{ exporting ? '正在生成…' : '保存信纸' }} <span>{{ stage === 'opened' ? 'PNG' : '拆阅后可用' }}</span>
        </button>
        <button type="button" :disabled="stage !== 'opened'" @click="saveText">保存信文 <span>{{ stage === 'opened' ? 'TXT' : '拆阅后可用' }}</span></button>
        <p v-if="exportError" role="alert">{{ exportError }}</p>
      </template>
      <SharePostcard v-if="letter" :english="english" :code="code" :sealed-at="letter.sealedAt" :design="letter.envelopeDesign" :finish="letter.finish" />
    </nav>

    <!-- 编号无效 / 演示样张中不存在 -->
    <p v-if="loading" role="status">正在取信……</p>
    <section v-else-if="!letter" class="missing paper-card">
      <PostmarkBadge label="NOT FOUND" caption="RETURN TO SENDER" :width="186" />
      <h1 class="missing__title">{{ loadError ? '暂时无法取信' : '没有找到这只信封' }}</h1>
      <p class="missing__desc">
        <template v-if="loadError">{{ loadError }}</template>
        <template v-else-if="codeValid">
          没有找到编号为 {{ code }} 的已封缄信件，请核对编号。
        </template>
        <template v-else>
          信封编号格式有误，应为 10 位字母与数字。请核对后再试。
        </template>
      </p>
      <div class="missing__actions">
        <button v-if="loadError" type="button" class="btn btn--ghost" @click="loadLetter">重新取信</button>
        <RouterLink to="/public" class="btn btn--primary">去公共信箱</RouterLink>
        <RouterLink to="/" class="btn btn--ghost">回到首页</RouterLink>
      </div>
    </section>

    <template v-else>
      <!-- 第一段：未拆封 / 待解密态 -->
      <section v-show="stage !== 'opened'" class="stage" aria-label="未拆封的信封">
        <div class="stationery" :style="envelopeVariables(letter.envelopeDesign)">
          <PrintedEnvelope class="stage__envelope" :design="letter.envelopeDesign" :decoration="letter.decoration" :finish="letter.finish"
            :recipient="letter.recipient" :sender="letter.sender" :date="letter.sealedAt" :code="code" :encrypted="isEncrypted"
            interactive :opening="stage === 'opening'" :class="{'stage__envelope--shake':shake}" @animationend="onAnimationEnd" @open="pressSeal"/>
          <Transition name="slip">
          <section v-if="noteOpen" class="key-note" aria-labelledby="key-note-title"
            @keydown.esc="!decrypting && clearNote()">
            <header><h2 id="key-note-title">{{ english ? 'Open your letter' : '启封密笺' }}</h2>
              <button type="button" aria-label="收起纸条" :disabled="decrypting" @click="clearNote()">×</button>
            </header>
              <form class="key-form" novalidate @submit.prevent="verifyAndOpen">
                <label class="key-form__label" for="inbox-key">{{ english ? 'Reading key' : '解密密钥' }}</label>
                <div class="key-form__row">
                  <div class="key-form__box">
                    <input
                      autofocus id="inbox-key"
                      v-model="keyInput"
                      class="key-form__input"
                      :type="showKey ? 'text' : 'password'"
                      autocomplete="off"
                      :placeholder="english ? 'Enter the reading key' : '输入写信人设下的密钥'"
                      :disabled="decrypting"
                      :aria-invalid="decryptError ? 'true' : undefined"
                      aria-describedby="inbox-key-error"
                      @input="decryptError = ''"
                    />
                    <button
                      type="button"
                      class="key-form__eye"
                      :aria-label="showKey ? '隐藏密钥' : '显示密钥'"
                      :aria-pressed="showKey"
                      @click="showKey = !showKey"
                    >
                      <svg v-if="showKey" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M2.6 12c2.2-3.8 5.4-5.9 9.4-5.9s7.2 2.1 9.4 5.9c-2.2 3.8-5.4 5.9-9.4 5.9S4.8 15.8 2.6 12Z" />
                        <circle cx="12" cy="12" r="2.7" />
                        <path d="M4.2 4.2 19.8 19.8" />
                      </svg>
                      <svg v-else width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M2.6 12c2.2-3.8 5.4-5.9 9.4-5.9s7.2 2.1 9.4 5.9c-2.2 3.8-5.4 5.9-9.4 5.9S4.8 15.8 2.6 12Z" />
                        <circle cx="12" cy="12" r="2.7" />
                      </svg>
                    </button>
                  </div>
                  <button type="submit" class="btn btn--primary" :disabled="decrypting">
                    <LockEmblem :size="16" />
                    {{ decrypting ? '正在本地解密…' : '验证并拆封' }}
                  </button>
                </div>

                <p id="inbox-key-error" class="key-form__error" role="alert">{{ decryptError }}</p>
                <p class="key-form__hint">
                  解密只在你的浏览器中完成，密钥不会被发送到服务器。
                  <template v-if="demoKey">演示样张密钥：<code>{{ demoKey }}</code></template>
                </p>
              </form>
          </section>
          </Transition>
        </div>
      </section>

      <!-- 第二段：已展开信纸态 -->
      <Transition name="letter-in">
        <article ref="paper" v-if="stage === 'opened' && content" class="letter paper-card" :style="[envelopeVariables(letter.envelopeDesign),fontStyle(content.fontZh,content.fontEn)]" aria-label="展开的信纸">
          <EnvelopeOrnament class="letter__decoration" :design="letter.envelopeDesign" :decoration="letter.decoration" :finish="letter.finish" />
          <h1 :id="titleId" class="letter__recipient" tabindex="-1">
            <template v-if="content.recipient">{{ english ? 'Dear' : '致' }} <span>{{ content.recipient }}</span></template>
            <template v-else>{{ english ? 'Dear friend,' : '展信佳' }}</template>
          </h1>

          <div class="letter__paper">
            <MarkdownBody v-if="content.format === 'markdown'" :source="content.body" />
            <div v-else class="letter__body">{{ content.body }}</div>
          </div>

          <footer class="letter__sign">
            <span class="letter__sign-name">—— {{ content.signature || letter.sender }}</span>
            <span class="letter__sign-date">{{ content.date || formatDate(letter.sealedAt) }}</span>
          </footer>

        </article>
      </Transition>
    </template>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.inbox {
  width: 100%;
  max-width: var(--content-width);
  margin-inline: auto;
  padding: var(--space-6) var(--page-gutter) var(--space-9);
}

.inbox--reading {
  min-height:100dvh;
  display:flex;
  flex-direction:column;
  padding-block:var(--space-6);
}
.inbox--reading > .letter { flex:none; margin-block:auto; }

.quill {
  position:fixed; z-index:5; bottom:max(1rem,env(safe-area-inset-bottom)); right:max(1rem,env(safe-area-inset-right));
  display:grid; place-items:center; width:3.25rem; height:3.25rem; background:var(--bg-paper) url('../assets/paper-grain.png');
  color:var(--accent-seal); border:3px double var(--foil-highlight); box-shadow:var(--shadow-paper);
}
.inbox-actions {
  position:fixed; inset:auto max(1rem,env(safe-area-inset-right)) calc(max(1rem,env(safe-area-inset-bottom)) + 3.7rem) auto;
  margin:0; padding:.8rem 1.2rem; background:var(--bg-paper); color:var(--ink-primary);
  border:3px double var(--border-crease); box-shadow:var(--shadow-paper);

  :deep(.postcard) { width:100%; margin:.6rem 0 0; padding:.6rem 0 0; }
  :deep(.postcard button) { width:100%; color:var(--ink-primary); background:var(--bg-paper-soft); }
}

/* ---------- 空状态 ---------- */

.missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  max-width: 36rem;
  margin: var(--space-5) auto 0;
  padding: var(--space-8) var(--space-5);
  text-align: center;
  color: var(--accent-seal);
}

.missing__title {
  font-size: var(--fs-xl);
  letter-spacing: 0.08em;
}

.missing__desc {
  max-width: 26rem;
  color: var(--ink-secondary);
  font-size: var(--fs-sm);
  line-height: 1.85;
}

.missing__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-3);
  margin-top: var(--space-2);
}

/* ---------- 第一段：闭合信封舞台 ---------- */

.stage {
  min-height:calc(100dvh - var(--space-6) - var(--space-9));
  justify-content:center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-5);
}

.stationery { width:min(100%,34rem); }
.letter { position:relative; overflow:hidden; color:var(--ink-primary); }
.letter > :not(.letter__decoration) { position:relative; }
@keyframes env-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-8px) rotate(-0.6deg);
  }
  40% {
    transform: translateX(7px) rotate(0.5deg);
  }
  60% {
    transform: translateX(-4px);
  }
  80% {
    transform: translateX(3px);
  }
}

.stage__envelope--shake {
  animation: env-shake 420ms var(--ease-soft);
}

/* ---------- 操作面板 ---------- */

.key-note {
  position:relative; width:88%; margin:-3px auto 0;
  clip-path:polygon(0 0,100% 0,100% calc(100% - 11px),calc(100% - 11px) 100%,0 100%);
  &::before { content:''; position:absolute; inset:0 0 auto auto; width:5rem; aspect-ratio:1; opacity:.18; pointer-events:none; background:var(--accent-seal); mask:url('../assets/ornaments/filigree.png') center/contain; transform:rotate(90deg); }
 padding:1rem clamp(1rem,4vw,2rem) 1.4rem;
  background:var(--bg-paper) url('../assets/paper-grain.png'); color:var(--ink-primary);
  border:1px solid var(--border-crease); border-top:4px double var(--accent-seal);
  box-shadow:1px 5px 10px #31291822;
  transform-origin:top;
  header { display:flex; align-items:center; justify-content:space-between; margin-bottom:.8rem; }
  h2 { font-size:1.3rem; }
  header button { color:inherit; border:0; background:transparent; width:44px; height:44px; font-size:1.6rem; }
}

.slip-enter-active,.slip-leave-active { transition:transform .28s ease,opacity .28s ease; }
.slip-enter-from,.slip-leave-to { transform:translateY(-18px); opacity:0; }
.inbox-actions {
  border-top:5px double var(--accent-seal);
  background-image:url('../assets/paper-grain.png');
  min-width:min(15rem,85vw); max-height:70dvh; overflow:auto; background:var(--bg-paper) url('../assets/paper-grain.png');
  h2 { font:600 1.2rem var(--font-display); border-bottom:3px double var(--foil-highlight); padding-bottom:.6rem; }
  > a, > button { display:flex; align-items:center; justify-content:space-between; width:100%; padding:.65rem .3rem; border:0; border-bottom:1px solid var(--border-crease); background:transparent; text-decoration:none; text-align:left; }
  :is(button,a):hover { color:var(--accent-seal); }
  span { font-size:.72rem; }
  button:disabled { opacity:.55; }
}
.key-form {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.key-form__label {
  font-size: var(--fs-xs);
  letter-spacing: 0.14em;
  color: var(--ink-secondary);
}

.key-form__row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.key-form__box {
  display: flex;
  flex: 1 1 12rem;
  align-items: center;
  min-width: 0;
  border: 1px solid var(--border-crease);
  border-radius: var(--radius-sm);
  background-color: var(--bg-paper-soft);
  transition:
    border-color var(--dur-fast) var(--ease-soft),
    box-shadow var(--dur-fast) var(--ease-soft);

  &:focus-within {
    border-color: var(--accent-seal);
    box-shadow: 0 0 0 3px var(--accent-seal-faint);
  }
}

.key-form__input {
  flex: 1;
  min-width: 0;
  height: 2.8rem;
  padding: 0 0.9rem;
  border: 0;
  outline: none;
  background: transparent;
  font-family: var(--font-mono);
  font-size: var(--fs-sm);
  letter-spacing: 0.06em;
  color: var(--ink-primary);

  &::placeholder {
    font-family: var(--font-ui);
    letter-spacing: 0.02em;
  }
}

.key-form__eye {
  @include button-reset;

  display: inline-grid;
  place-items: center;
  width: 2.6rem;
  height: 2.8rem;
  color: var(--ink-secondary);
  transition: color var(--dur-fast) var(--ease-soft);

  &:hover {
    color: var(--accent-seal);
  }
}

.key-form__error {
  min-height: 1.4em;
  font-size: var(--fs-sm);
  color: var(--danger);
}

.key-form__hint {
  font-size: var(--fs-xs);
  line-height: 1.75;
  color: var(--ink-secondary);

  code {
    margin-left: 0.3rem;
    padding: 0.08rem 0.4rem;
    border-radius: var(--radius-xs);
    background-color: var(--accent-seal-soft);
    color: var(--accent-seal);
    letter-spacing: 0.08em;
    user-select: all;
  }
}

/* ---------- 第二段：展开的信纸 ---------- */

.letter {
  width: 100%;
  max-width: var(--reading-width);
  margin-inline: auto;
  padding: clamp(1.25rem, 4vw, 2.5rem) clamp(1.15rem, 4vw, 2.75rem) clamp(1.25rem, 3vw, 2rem);
  background-color: var(--bg-paper);
}

.letter__recipient {
  scroll-margin-top: var(--space-6);
  margin-bottom: var(--space-4);
  font-family: var(--letter-font,var(--font-display));
  font-size: var(--fs-lg);
  font-weight: var(--fw-medium);
  letter-spacing: 0.06em;
  color: var(--ink-secondary);
  outline: none;

  span {
    margin-left: 0.25em;
    color: var(--ink-primary);
    font-weight: var(--fw-semibold);
  }

  &:focus-visible {
    @include focus-ring(4px);
    border-radius: var(--radius-xs);
  }
}

.letter__paper {
  padding-bottom: var(--space-1);
}

.letter__body {
  @include ruled-paper(var(--lh-ruled), var(--foil-bright));

  min-height: var(--lh-ruled);
  font-family: var(--letter-font,var(--font-display));
  font-size: var(--fs-md);
  line-height: var(--lh-ruled);
  letter-spacing: 0.02em;
  color: var(--ink-primary);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.letter__sign {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  margin-top: var(--space-5);
  font-family: var(--letter-font,var(--font-display));
}

.letter__sign-name {
  font-size: var(--fs-md);
  letter-spacing: 0.06em;
  color: var(--ink-primary);
}

.letter__sign-date {
  font-family: var(--font-mono);
  font-size: var(--fs-xs);
  letter-spacing: 0.08em;
  color: var(--ink-secondary);
}

/* ---------- 阶段过渡 ---------- */

.stage-out-leave-active {
  transition:
    opacity 300ms var(--ease-soft),
    transform 300ms var(--ease-soft);
}

.stage-out-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.97);
}

.letter-in-enter-active {
  transition:
    opacity 420ms var(--ease-soft),
    transform 420ms var(--ease-soft);
}

.letter-in-enter-from {
  opacity: 0;
  transform: translateY(14px);
}

@include reduced-motion {
  .stage-out-leave-active,
  .letter-in-enter-active {
    transition: none;
  }

  .stage__envelope--opening .env__seal {
    animation: none;
  }
}
</style>
