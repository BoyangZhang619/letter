<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { DEMO_KEYS, findDemoLetter, getLetter } from '@/api/letters'
import type { LetterContent, LetterRecord } from '@/types/letter'
import { CryptoError, decryptText, parseCipherPayload } from '@/utils/crypto'
import { formatDate, formatDotDate } from '@/utils/format'
import { isValidLetterCode, normalizeLetterCode } from '@/utils/letterCode'
import { ApiError } from '@/api/client'
import SharePostcard from '@/components/SharePostcard.vue'
import EnvelopeOrnament from '@/components/EnvelopeOrnament.vue'
import { envelopeVariables, getEnvelopeDesign } from '@/types/envelope'
import MarkdownBody from '@/components/MarkdownBody.vue'
import ArrowIcon from '@/components/svg/ArrowIcon.vue'
import EnvelopeMark from '@/components/svg/EnvelopeMark.vue'
import LockEmblem from '@/components/svg/LockEmblem.vue'
import PostmarkBadge from '@/components/svg/PostmarkBadge.vue'

const props = defineProps<{ letterCode: string }>()

const code = computed(() => normalizeLetterCode(props.letterCode))
const codeValid = computed(() => isValidLetterCode(props.letterCode))

const letter = ref<LetterRecord | null>(null)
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
    keyInput.value = ''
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
    el.scrollIntoView({
      block: 'start',
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
  })
}
</script>

<template>
  <div class="inbox">
    <div class="inbox__bar">
      <RouterLink to="/" class="text-link">
        <ArrowIcon direction="left" :size="16" />
        回到首页
      </RouterLink>
      <RouterLink to="/public" class="text-link">
        公共信箱
        <ArrowIcon :size="15" />
      </RouterLink>
    </div>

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
      <Transition name="stage-out">
        <section v-if="stage !== 'opened'" class="stage" aria-label="未拆封的信封">
          <div
            class="stage__envelope"
            :style="envelopeVariables(letter.envelopeDesign)"
            :class="{
              'stage__envelope--opening': stage !== 'closed',
              'stage__envelope--shake': shake,
            }"
            @animationend="onAnimationEnd"
          >
            <!-- 后片（信封内里） -->
            <svg class="env__back" viewBox="0 0 360 240" fill="none" aria-hidden="true">
              <rect x="1.5" y="1.5" width="357" height="237" rx="1" fill="var(--bg-paper-soft)" stroke="var(--border-crease)" stroke-width="1.5" />
              <rect x="14" y="14" width="332" height="212" rx="0" fill="none" stroke="var(--foil-highlight)" stroke-width="1" opacity="0.4" />
            </svg>

            <!-- 信纸：开启动时抽出 -->
            <svg class="env__letter" viewBox="0 0 300 200" fill="none" aria-hidden="true">
              <rect x="1" y="1" width="298" height="198" rx="4" fill="var(--bg-paper)" stroke="var(--border-crease)" stroke-width="1.5" />
              <g stroke="var(--foil-bright)" stroke-width="1.4">
                <path d="M28 56h244M28 80h244M28 104h244M28 128h244M28 152h244" />
              </g>
              <g stroke="var(--ink-secondary)" stroke-width="2.4" stroke-linecap="round" opacity="0.42">
                <path d="M32 50h72" />
                <path d="M32 74h148" />
                <path d="M32 98h52" />
              </g>
            </svg>

            <!-- 前片：收信人 / 寄信人 / 折痕 / 银箔压印框 -->
            <svg class="env__front" viewBox="0 0 360 240" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="inbox-foil" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stop-color="var(--foil-soft)" />
                  <stop offset="0.38" stop-color="var(--bg-paper)" />
                  <stop offset="0.66" stop-color="var(--foil-highlight)" />
                  <stop offset="1" stop-color="var(--foil-bright)" />
                </linearGradient>
              </defs>
              <rect x="1.5" y="1.5" width="357" height="237" rx="1" fill="var(--bg-paper)" stroke="var(--border-crease)" stroke-width="1.5" />
              <rect x="13" y="13" width="334" height="214" rx="0" stroke="url(#inbox-foil)" stroke-width="1.4" opacity="0.9" />
              <path d="M12 230 180 128l168 102" stroke="var(--border-crease)" stroke-width="1.5" stroke-linejoin="round" />
              <path d="M36 202h108" stroke="var(--border-crease)" stroke-width="1.2" opacity="0.6" />
              <text class="env-text env-text--recipient" x="42" y="184">致 {{ letter.recipient }}</text>
              <text class="env-text env-text--sender" x="42" y="212">寄自 {{ letter.sender }}</text>
            </svg>

            <EnvelopeOrnament class="env__decoration" :design="letter.envelopeDesign" />

            <!-- 封舌 -->
            <svg class="env__flap" viewBox="0 0 360 132" preserveAspectRatio="none" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="inbox-flap-foil" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stop-color="var(--foil-highlight)" />
                  <stop offset="0.45" stop-color="var(--bg-paper)" />
                  <stop offset="1" stop-color="var(--foil-soft)" />
                </linearGradient>
              </defs>
              <path d="M3 3h354L180 122Z" fill="var(--bg-paper-soft)" stroke="var(--border-crease)" stroke-width="1.5" stroke-linejoin="round" />
              <path d="M28 12h304L180 108Z" stroke="url(#inbox-flap-foil)" stroke-width="1.2" opacity="0.9" />
            </svg>

            <!-- 印章：加密信封显示锁孔纹章，明文信封显示普鲁士蓝火漆星徽 -->
            <span class="env__seal" aria-hidden="true">
              <LockEmblem v-if="isEncrypted" :size="28" />
              <svg v-else viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 6.4c.6 2.7 1.4 3.5 4.1 4.1-2.7.6-3.5 1.4-4.1 4.1-.6-2.7-1.4-3.5-4.1-4.1 2.7-.6 3.5-1.4 4.1-4.1Z" />
              </svg>
            </span>

            <!-- 时间邮戳 -->
            <PostmarkBadge
              class="stage__postmark"
              :label="formatDotDate(letter.sealedAt)"
              caption="SEALED POSTMARK"
              :width="126"
            />
          </div>

          <!-- 拆封 / 解密操作面板 -->
          <div class="stage__panel paper-card">
            <!-- 加密信件：先输入密钥本地验证 -->
            <template v-if="isEncrypted && !content">
              <div class="stage__panel-head">
                <span class="stage__lock" aria-hidden="true"><LockEmblem :size="20" /></span>
                <div>
                  <h1 class="stage__heading">这封信已加密封存</h1>
                  <p class="stage__meta">
                    信封编号 <code class="letter-code">{{ code }}</code> · 封缄于 {{ formatDate(letter.sealedAt) }}
                  </p>
                </div>
              </div>

              <form class="key-form" novalidate @submit.prevent="verifyAndOpen">
                <label class="key-form__label" for="inbox-key">解密密钥</label>
                <div class="key-form__row">
                  <div class="key-form__box">
                    <input
                      id="inbox-key"
                      v-model="keyInput"
                      class="key-form__input"
                      :type="showKey ? 'text' : 'password'"
                      autocomplete="off"
                      placeholder="输入写信人设下的密钥"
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
            </template>

            <!-- 明文信件：直接拆封 -->
            <template v-else>
              <div class="stage__panel-head">
                <span class="stage__lock stage__lock--plain" aria-hidden="true"><EnvelopeMark :size="20" /></span>
                <div>
                  <h1 class="stage__heading">有一只信封等你拆开</h1>
                  <p class="stage__meta">
                    收信人 {{ letter.recipient }} · 寄信人 {{ letter.sender }} · 封缄于 {{ formatDate(letter.sealedAt) }}
                  </p>
                </div>
              </div>
              <button type="button" class="btn btn--primary stage__open-btn" @click="startOpening">
                <EnvelopeMark :size="16" />
                {{ stage === 'opening' ? '正在拆封…' : '拆封阅读' }}
              </button>
            </template>
          </div>
        </section>
      </Transition>

      <!-- 第二段：已展开信纸态 -->
      <Transition name="letter-in">
        <article v-if="stage === 'opened' && content" class="letter paper-card" :style="envelopeVariables(letter.envelopeDesign)" aria-label="展开的信纸">
          <EnvelopeOrnament class="letter__decoration" :design="letter.envelopeDesign" />
          <header class="letter__head">
            <PostmarkBadge :label="code" caption="OPENED LETTER" :width="172" class="letter__postmark" />
            <div class="letter__badges">
              <span v-if="letter.isEncrypted" class="badge badge--seal">
                <LockEmblem :size="13" />
                本地解密完成
              </span>
              <span v-else class="badge">
                <EnvelopeMark :size="13" />
                明文信件
              </span>
              <span class="badge">{{ getEnvelopeDesign(letter.envelopeDesign).name }}</span>
              <span class="badge">{{ letter.isPublic ? '公开投递' : '私密信封' }}</span>
            </div>
          </header>

          <h1 :id="titleId" class="letter__recipient" tabindex="-1">
            <template v-if="content.recipient">致 <span>{{ content.recipient }}</span></template>
            <template v-else>展信佳</template>
          </h1>

          <div class="letter__paper">
            <MarkdownBody v-if="content.format === 'markdown'" :source="content.body" />
            <div v-else class="letter__body">{{ content.body }}</div>
          </div>

          <footer class="letter__sign">
            <span class="letter__sign-name">—— {{ content.signature || letter.sender }}</span>
            <span class="letter__sign-date">{{ content.date || formatDate(letter.sealedAt) }}</span>
          </footer>

          <div class="letter__foot">
            <RouterLink to="/write" class="btn btn--primary">
              <EnvelopeMark :size="17" />
              我也写一封
            </RouterLink>
            <RouterLink to="/public" class="btn btn--ghost">回到公共信箱</RouterLink>
          </div>
        </article>
      </Transition>
      <SharePostcard :code="code" :sealed-at="letter.sealedAt" :design="letter.envelopeDesign" />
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

.inbox__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-6);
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
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-5);
}

.stage__envelope {
  position: relative;
  width: min(100%, 34rem);
  aspect-ratio: 3 / 2;
  perspective: 1400px;
}

.env__back,
.env__front,
.env__flap,
.env__letter {
  position: absolute;
  display: block;
  margin: 0;
}

.env__decoration { z-index: 3; }

.letter {
  position: relative;
  overflow: hidden;
  > :not(.letter__decoration) { position: relative; z-index: 1; }
}

.env__back {
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
}

.env__letter {
  left: 12.5%;
  top: 6%;
  z-index: 2;
  width: 75%;
  height: auto;
  transform: translateY(16%);
  filter: drop-shadow(0 -2px 4px rgba(29, 36, 43, 0.1));
  transition: transform 640ms var(--ease-soft) 430ms;
  will-change: transform;
}

.env__front {
  inset: 0;
  z-index: 3;
  width: 100%;
  height: 100%;
}

.env__flap {
  left: 0;
  top: 0;
  z-index: 4;
  width: 100%;
  height: auto;
  transform-origin: 50% 0%;
  filter: drop-shadow(0 2px 2px rgba(29, 36, 43, 0.1));
  transition: transform 380ms var(--ease-soft);
  will-change: transform;
}

.env__seal {
  position: absolute;
  left: 50%;
  top: 52.5%;
  z-index: 5;
  display: grid;
  place-items: center;
  width: 19%;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  border: 2px solid var(--accent-seal-strong);
  color: var(--bg-paper);
  background: var(--accent-seal);
  box-shadow:
    inset 0 -3px 6px rgba(15, 28, 40, 0.35),
    0 6px 12px -4px rgba(29, 36, 43, 0.42);
  transition:
    transform 380ms var(--ease-soft),
    opacity 380ms var(--ease-soft);

  &::before {
    content: '';
    position: absolute;
    inset: 11%;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.4);
    pointer-events: none;
  }

  svg {
    width: 44%;
    height: 44%;
  }
}

.env-text {
  font-family: var(--font-display);
  fill: var(--ink-primary);
}

.env-text--recipient {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1px;
}

.env-text--sender {
  font-family: var(--font-ui);
  font-size: 10px;
  letter-spacing: 1.2px;
  fill: var(--ink-secondary);
}

.stage__postmark {
  position: absolute;
  right: 4%;
  bottom: 8%;
  z-index: 6;
  color: var(--accent-seal);
  opacity: 0.72;
  transform: rotate(-4deg);
  pointer-events: none;
}

/* ---------- 拆封动效 ---------- */

@keyframes seal-lift {
  0% {
    transform: translate(-50%, -50%) scale(1) rotate(0deg);
    opacity: 1;
  }
  35% {
    transform: translate(-50%, -58%) scale(1.1) rotate(-8deg);
    opacity: 1;
  }
  100% {
    transform: translate(-50%, -132%) scale(0.6) rotate(14deg);
    opacity: 0;
  }
}

.stage__envelope--opening .env__seal {
  animation: seal-lift 360ms var(--ease-soft) forwards;
}

.stage__envelope--opening .env__flap {
  transform: rotateX(178deg);
  z-index: 1;
  transition:
    transform 560ms var(--ease-envelope) 140ms,
    z-index 0s linear 430ms;
}

.stage__envelope--opening .env__letter {
  transform: translateY(-62%) rotate(-1.2deg);
}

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

.stage__panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  width: min(100%, 34rem);
  padding: var(--space-5);
  background-color: var(--bg-paper);
}

.stage__panel-head {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
}

.stage__lock {
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  color: #ffffff;
  background-color: var(--accent-seal);

  &--plain {
    color: var(--accent-seal);
    background-color: var(--accent-seal-soft);
  }
}

.stage__heading {
  margin-bottom: 0.25rem;
  font-size: var(--fs-lg);
  letter-spacing: 0.06em;
}

.stage__meta {
  color: var(--ink-secondary);
  font-size: var(--fs-xs);
  line-height: 1.7;

  .letter-code {
    font-size: var(--fs-xs);
    letter-spacing: 0.12em;
  }
}

.stage__open-btn {
  align-self: flex-start;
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

.letter__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-5);
}

.letter__postmark {
  color: var(--accent-seal);
}

.letter__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.28rem 0.62rem;
  border: 1px solid var(--border-crease);
  border-radius: var(--radius-sm);
  background-color: var(--bg-paper-soft);
  color: var(--ink-secondary);
  font-size: var(--fs-xs);
  letter-spacing: 0.06em;
  line-height: 1.4;
  white-space: nowrap;

  &--seal {
    color: var(--accent-seal);
    background-color: var(--accent-seal-soft);
    border-color: rgba(51, 78, 104, 0.25);
  }
}

.letter__recipient {
  scroll-margin-top: var(--space-6);
  margin-bottom: var(--space-4);
  font-family: var(--font-display);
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
  font-family: var(--font-display);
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
  font-family: var(--font-display);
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

.letter__foot {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-top: var(--space-6);
  padding-top: var(--space-5);
  border-top: 1px solid var(--border-crease);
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
