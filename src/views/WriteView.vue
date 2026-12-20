<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useLetterStore } from '@/stores/letterStore'
import { ApiError } from '@/api/client'
import { sealLetter } from '@/api/letters'
import EnvelopeDesigner from '@/components/EnvelopeDesigner.vue'
import { isEnvelopeDesign, type EnvelopeDesign } from '@/types/envelope'
import MarkdownBody from '@/components/MarkdownBody.vue'
import type { LetterContent, LetterFormat, LetterDraftPayload } from '@/types/letter'
import { CryptoError, encryptText } from '@/utils/crypto'
import { copyText } from '@/utils/clipboard'
import { errorMessage, formatTime, formatToday } from '@/utils/format'
import ArrowIcon from '@/components/svg/ArrowIcon.vue'
import EnvelopeMark from '@/components/svg/EnvelopeMark.vue'
import LockEmblem from '@/components/svg/LockEmblem.vue'

const store = useLetterStore()
const router = useRouter()

const pendingKey = 'letter:pending-seal:v1'
type PendingSeal = { code: string; payload: LetterDraftPayload }
const pending = ref<PendingSeal | null>(null)
const code = computed(() => pending.value?.code ?? store.activeCode ?? '')

// ---------- 表单状态（与 Store 草稿双向同步） ----------

const recipient = ref('')
const body = ref('')
const format = ref<LetterFormat>('plain')
const signature = ref('')
const date = ref(formatToday())
const isPublic = ref(false)
const envelopeDesign = ref<EnvelopeDesign>('vermilion')
const designerOpen = ref(false)
const isEncrypted = ref(false)

/**
 * 本地加密密钥：只存在于本组件内存中。
 * 不写入 Store、不写入 localStorage、不随暂存或封缄请求上传。
 */
const encryptionKey = ref('')
const showKey = ref(false)

const bodyEl = ref<HTMLTextAreaElement | null>(null)
const copied = ref(false)
const sealing = ref(false)
const formError = ref('')
const sealNotice = ref('')

let hydrated = false
let copyTimer: ReturnType<typeof setTimeout> | undefined

const saveStatusText = computed(() => {
  if (pending.value) return '等待确认封缄结果'
  if (store.saveState === 'error') return isEncrypted.value
    ? '本地存储操作失败，旧草稿可能仍在浏览器中'
    : '本地暂存失败，请保留当前页面'
  if (store.saveState === 'memory') return '加密草稿仅在当前会话中保留，刷新会丢失'
  if (store.saveState === 'saving') return '正在本地暂存…'
  if (store.saveState === 'saved' && store.lastSavedAt) {
    return `已暂存在本地 · ${formatTime(store.lastSavedAt)}`
  }
  return '尚未暂存'
})

// ---------- 初始化：锁定 / 恢复当前草稿 ----------

onMounted(() => {
  // 没有活跃草稿时新建一封；已有 draft 状态的活跃草稿则沿用同一个 letterCode
  try {
    const raw = sessionStorage.getItem(pendingKey)
    if (raw) pending.value = JSON.parse(raw) as PendingSeal
  } catch { /* A blocked store still permits retries in memory. */ }
  const draft = pending.value ? store.getDraft(pending.value.code) : store.ensureActiveDraft()
  if (draft) {
    envelopeDesign.value = isEnvelopeDesign(draft.envelopeDesign) ? draft.envelopeDesign : 'vermilion'
    recipient.value = draft.recipient
    body.value = draft.body
    format.value = draft.format === 'markdown' ? 'markdown' : 'plain'
    signature.value = draft.signature
    date.value = draft.date || formatToday()
    isPublic.value = draft.isPublic
    isEncrypted.value = draft.isEncrypted
  }
  hydrated = true
  void nextTick(autoGrow)
  window.addEventListener('beforeunload', handleBeforeUnload)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  store.flushSave()
  if (copyTimer) clearTimeout(copyTimer)
})

function handleBeforeUnload() {
  store.flushSave()
}

function autoGrow() {
  const el = bodyEl.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.max(el.scrollHeight, format.value === 'markdown' ? 220 : 360)}px`
}

function syncDraft() {
  if (!hydrated) return
  const draft = store.activeDraft
  if (!draft) return
  // 与草稿一致（例如刚完成恢复）时不写入，避免无谓刷新修改时间
  if (
    (draft.envelopeDesign ?? 'vermilion') === envelopeDesign.value &&
    draft.recipient === recipient.value &&
    draft.body === body.value &&
    (draft.format ?? 'plain') === format.value &&
    draft.signature === signature.value &&
    draft.date === date.value &&
    draft.isPublic === isPublic.value &&
    draft.isEncrypted === isEncrypted.value
  ) {
    return
  }

  store.updateActiveDraft({
    envelopeDesign: envelopeDesign.value,
    recipient: recipient.value,
    body: body.value,
    format: format.value,
    signature: signature.value,
    date: date.value,
    isPublic: isPublic.value,
    isEncrypted: isEncrypted.value,
  })
  formError.value = ''
  sealNotice.value = ''
  void nextTick(autoGrow)
}

watch([recipient, body, format, signature, date, isPublic, isEncrypted, envelopeDesign], syncDraft)

// ---------- 顶部状态栏操作 ----------

async function copyCode() {
  if (!code.value) return
  const ok = await copyText(code.value)
  if (!ok) return
  copied.value = true
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    copied.value = false
  }, 1600)
}

function saveAndLeave() {
  syncDraft()
  store.commitSave()
  if (store.saveState === 'error') return
  if (!store.activeCode) return
  // 带着同一个 letterCode 前往暂存确认页
  void router.push({ name: 'save', params: { letterCode: store.activeCode } })
}

function clearPending() {
  pending.value = null
  try { sessionStorage.removeItem(pendingKey) } catch { /* Memory copy cleared. */ }
}

async function sendPending() {
  const attempt = pending.value
  if (!attempt) return
  await sealLetter(attempt.code, attempt.payload)
  store.markSealed(attempt.code)
  clearPending()
  await router.push({ name: 'inbox', params: { letterCode: attempt.code } })
}

function confirmDesign(design: EnvelopeDesign) {
  envelopeDesign.value = design
  void handleSeal(true)
}

async function handleSeal(confirmed = false) {
  if (sealing.value) return
  formError.value = ''
  sealNotice.value = ''

  if (!pending.value && !body.value.trim()) {
    formError.value = '信纸还是空的，至少写下几句再封缄吧。'
    return
  }
  if (!pending.value && isEncrypted.value && encryptionKey.value.length < 4) {
    formError.value = '开启密钥加密时，请设置至少 4 个字符的密钥。'
    return
  }

  if (!pending.value && !confirmed) {
    designerOpen.value = true
    return
  }
  designerOpen.value = false
  sealing.value = true
  try {
    if (pending.value) {
      await sendPending()
      return
    }
    syncDraft()
    store.commitSave()

    const content: LetterContent = {
      recipient: recipient.value.trim(),
      body: body.value,
      format: format.value,
      signature: signature.value.trim(),
      date: date.value,
    }

    const letterCode = code.value
    const serialized = JSON.stringify({ ...content, title: content.recipient })
    const protect = isEncrypted.value
    const publish = isPublic.value
    const payload = protect
      ? JSON.stringify(await encryptText(serialized, encryptionKey.value))
      : serialized
    pending.value = {
      code: letterCode,
      payload: {
        isPublic: publish,
        hasPassword: protect,
        content: payload,
        envelopeDesign: envelopeDesign.value,
      },
    }
    try {
      sessionStorage.setItem(pendingKey, JSON.stringify(pending.value))
    } catch {
      sealNotice.value = '浏览器无法保存投递凭证，请在当前页面确认投递结果。'
    }
    await sendPending()
  } catch (error) {
    if (error instanceof ApiError && error.status >= 400 && error.status < 500) clearPending()
    if (pending.value) {
      formError.value = '封缄结果尚未确认。请重试，系统会核对同一次投递。'
      return
    }
    formError.value =
      error instanceof CryptoError
        ? error.message
        : errorMessage(error, '封缄校验失败，请稍后再试。')
  } finally {
    sealing.value = false
  }
}
</script>

<template>
  <div class="write">
    <!-- 结构 2-A 顶部状态栏 -->
    <header class="statusbar">
      <div class="statusbar__inner">
        <RouterLink to="/" class="statusbar__home" aria-label="回到首页">
          <EnvelopeMark :size="22" />
        </RouterLink>

        <div class="statusbar__code">
          <span class="statusbar__code-label">信封编号</span>
          <code class="letter-code">{{ code }}</code>
          <button
            type="button"
            class="icon-btn"
            :aria-label="copied ? '已复制信封编号' : '复制信封编号'"
            @click="copyCode"
          >
            <svg v-if="copied" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m4.5 12.5 5 5 10-11" />
            </svg>
            <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="8.75" y="8.75" width="11.5" height="11.5" rx="1.5" />
              <path d="M5.5 15.25h-.75A1.75 1.75 0 0 1 3 13.5V5.75A1.75 1.75 0 0 1 4.75 4h7.75A1.75 1.75 0 0 1 14.25 5.75v.75" />
            </svg>
          </button>
        </div>

        <p class="statusbar__save" aria-live="polite">
          <span
            class="statusbar__dot"
            :class="`statusbar__dot--${store.saveState}`"
            aria-hidden="true"
          ></span>
          {{ saveStatusText }}
        </p>

        <button type="button" class="btn btn--ghost btn--sm statusbar__leave" :disabled="sealing || !!pending" @click="saveAndLeave">
          暂存离开
          <ArrowIcon :size="15" />
        </button>
      </div>
    </header>

    <main class="write__main">
      <!-- 中央信纸区（最大宽 680px） -->
      <section :inert="sealing || !!pending" class="sheet" :class="{ 'sheet--markdown': format === 'markdown' }" aria-label="信纸">
        <div class="sheet__head">
          <label class="sheet__recipient">
            <span class="sheet__prefix" aria-hidden="true">致</span>
            <span class="sr-only">收信人称呼</span>
            <input
              v-model="recipient"
              class="sheet__recipient-input"
              type="text"
              maxlength="30"
              autocomplete="off"
              placeholder="收信人称呼（可不填）"
            />
          </label>
          <span class="sheet__date">{{ date }}</span>
        </div>

        <hr class="foil-rule sheet__rule" />

        <label class="format-choice">正文格式
          <span class="format-field">
          <select v-model="format">
            <option value="plain">纯文本</option>
            <option value="markdown">Markdown</option>
          </select>
          </span>
        </label>

        <div class="editor-layout">
          <div class="editor-source">
            <p v-if="format === 'markdown'" class="pane-label">原文</p>
            <textarea
              ref="bodyEl"
              v-model="body"
              class="sheet__body"
              rows="10"
              placeholder="见字如面……&#10;&#10;写下此刻想说的话。"
              aria-label="信件正文"
              spellcheck="false"
            ></textarea>
          </div>
          <section v-if="format === 'markdown'" class="preview-pane" aria-label="实时预览">
            <h2 class="pane-label">实时预览</h2>
            <MarkdownBody v-if="body.trim()" :source="body" />
            <p v-else class="preview-empty">写下第一行，排版就会出现在这里。</p>
          </section>
        </div>
        <p v-if="format === 'markdown'" class="format-hint">用 **文字** 加粗，用 &#92;* 显示星号。</p>

        <div class="sheet__sign">
          <span class="sheet__sign-dash" aria-hidden="true">——</span>
          <span class="sr-only">发信人署名</span>
          <input
            v-model="signature"
            class="sheet__sign-input"
            type="text"
            maxlength="24"
            autocomplete="off"
            placeholder="署名"
          />
        </div>
      </section>

      <!-- 结构 2-A 底部封缄控制坞 -->
      <section class="dock" aria-label="封缄控制坞">
        <div class="dock__row" :inert="sealing || !!pending">
          <label class="switch">
            <input v-model="isPublic" class="switch__input" type="checkbox" />
            <span class="switch__track" aria-hidden="true"><span class="switch__thumb"></span></span>
            <span class="switch__text">公开投递</span>
          </label>

          <span class="dock__divider" aria-hidden="true"></span>

          <label class="switch">
            <input v-model="isEncrypted" class="switch__input" type="checkbox" />
            <span class="switch__track" aria-hidden="true"><span class="switch__thumb"></span></span>
            <span class="switch__text">
              密钥加密
              <LockEmblem v-if="isEncrypted" :size="15" class="switch__emblem" />
            </span>
          </label>
        </div>

        <!-- 本地密钥输入（仅开启加密时展开） -->
        <Transition name="fade">
          <div v-if="isEncrypted" :inert="sealing || !!pending" class="key-field">
            <label class="key-field__label" for="encryption-key">本地密钥</label>
            <div class="key-field__row">
              <div class="key-field__box">
                <input
                  id="encryption-key"
                  v-model="encryptionKey"
                  class="key-field__input"
                  :type="showKey ? 'text' : 'password'"
                  autocomplete="new-password"
                  placeholder="设置至少 4 个字符的密钥"
                  aria-describedby="key-field-hint"
                />
                <button
                  type="button"
                  class="key-field__eye"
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
            </div>
            <p id="key-field-hint" class="key-field__hint">
              <LockEmblem :size="14" />
              <span>加密草稿仅在当前页面会话中保留，刷新或关闭会丢失。密钥由你另行交给收信人。</span>
            </p>
          </div>
        </Transition>

        <p v-if="formError" class="dock__error" role="alert">{{ formError }}</p>
        <p v-if="sealNotice" class="dock__notice" role="status">{{ sealNotice }}</p>

        <div class="dock__actions">
          <span class="dock__hint">封缄后不可修改 · 信封编号 {{ code }}</span>
          <button
            type="button"
            class="btn btn--primary dock__seal"
            :disabled="sealing"
            @click="handleSeal()"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="9.5" r="5.5" />
              <path d="M12 7c.4 1.4.8 1.8 2.2 2.2-1.4.4-1.8.8-2.2 2.2-.4-1.4-.8-1.8-2.2-2.2C11.2 8.8 11.6 8.4 12 7Z" fill="currentColor" stroke="none" />
              <path d="M8.5 18h7M9.8 20.8h4.4" />
            </svg>
            {{ sealing ? '正在封缄…' : pending ? '重试并确认封缄' : '盖章封缄' }}
          </button>
        </div>
      </section>
    </main>
    <EnvelopeDesigner v-if="designerOpen" :selected="envelopeDesign" :recipient="recipient"
      @close="designerOpen = false"
      @confirm="confirmDesign" />
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.write {
  min-height: 100vh;
  min-height: 100dvh;
}

.sr-only {
  @include visually-hidden;
}

/* ---------- 顶部状态栏 ---------- */

.statusbar {
  position: sticky;
  top: 0;
  z-index: var(--z-bar);
  background-color: var(--c-glass);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border-crease);
}

.statusbar__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3) var(--space-4);
  max-width: var(--content-width);
  margin-inline: auto;
  padding: var(--space-3) var(--page-gutter);
}

.statusbar__home {
  display: inline-grid;
  place-items: center;
  width: 2.35rem;
  height: 2.35rem;
  border-radius: var(--radius-sm);
  color: var(--accent-seal);
  background-color: var(--bg-paper);
  border: 1px solid var(--border-crease);
  text-decoration: none;
  box-shadow: var(--shadow-emboss);
  transition:
    border-color var(--dur-fast) var(--ease-soft),
    transform var(--dur-fast) var(--ease-soft);

  &:hover {
    border-color: var(--foil-highlight);
    transform: translateY(-1px);
  }
}

.statusbar__code {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.2rem 0.3rem 0.2rem 0.7rem;
  border: 1px dashed var(--foil-highlight);
  border-radius: var(--radius-sm);
  background-color: rgba(255, 255, 255, 0.65);
}

.statusbar__code-label {
  font-size: var(--fs-2xs);
  letter-spacing: 0.14em;
  color: var(--ink-secondary);
}

.icon-btn {
  @include button-reset;

  display: inline-grid;
  place-items: center;
  width: 1.9rem;
  height: 1.9rem;
  border-radius: var(--radius-xs);
  color: var(--ink-secondary);
  transition:
    background-color var(--dur-fast) var(--ease-soft),
    color var(--dur-fast) var(--ease-soft);

  &:hover {
    background-color: var(--accent-seal-soft);
    color: var(--accent-seal);
  }
}

.statusbar__save {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: var(--fs-xs);
  letter-spacing: 0.04em;
  color: var(--ink-secondary);
}

.statusbar__dot {
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 50%;
  background-color: var(--foil-highlight);
  transition: background-color var(--dur-fast) var(--ease-soft);

  &--saving {
    background-color: var(--foil-highlight);
  }

  &--saved {
    background-color: var(--accent-seal);
  }
}

.statusbar__leave {
  margin-left: auto;
}

/* ---------- 信纸区 ---------- */

.write__main {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: var(--content-width);
  margin-inline: auto;
  padding: var(--space-6) var(--page-gutter) var(--space-8);
}

.sheet {
  @include paper-surface;
  border-top: 3px double var(--accent-seal);

  width: 100%;
  max-width: var(--reading-width);
  padding: clamp(1.25rem, 4vw, 2.5rem) clamp(1.15rem, 4vw, 2.75rem) clamp(1.25rem, 3vw, 2rem);
  background-color: var(--bg-paper);
  transition:
    border-color var(--dur-normal) var(--ease-soft),
    box-shadow var(--dur-normal) var(--ease-soft);

  &:focus-within {
    border-color: var(--foil-highlight);
    box-shadow:
      var(--shadow-paper),
      0 0 0 3px var(--accent-seal-faint);
  }
}

.sheet__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
}

.sheet__recipient {
  display: flex;
  flex: 1;
  align-items: baseline;
  gap: 0.5rem;
  min-width: 0;
  max-width: 24rem;
  padding-bottom: 0.3rem;
  border-bottom: 1px solid var(--border-crease);
  transition: border-color var(--dur-fast) var(--ease-soft);

  &:focus-within {
    border-bottom-color: var(--accent-seal);
  }
}

.sheet__prefix {
  font-family: var(--font-display);
  font-size: var(--fs-md);
  color: var(--ink-secondary);
}

.sheet__recipient-input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  font-family: var(--font-display);
  font-size: var(--fs-md);
  letter-spacing: 0.04em;
  color: var(--ink-primary);

  &::placeholder {
    font-size: var(--fs-base);
    color: var(--ink-faint);
  }
}

.sheet__date {
  flex-shrink: 0;
  padding-bottom: 0.4rem;
  font-family: var(--font-mono);
  font-size: var(--fs-xs);
  letter-spacing: 0.08em;
  color: var(--ink-secondary);
  white-space: nowrap;
}

.sheet__rule {
  margin: var(--space-3) 0 var(--space-4);
}

.format-choice {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  margin-bottom: 1rem;
  font-size: var(--fs-sm);
  color: var(--ink-secondary);
  .format-field {
    position: relative;
    color: var(--accent-seal);
    &::after {
      content: '';
      position: absolute;
      top: 41%;
      right: 0.9rem;
      width: 0.45rem;
      height: 0.45rem;
      border: solid currentColor;
      border-width: 0 1.5px 1.5px 0;
      transform: rotate(45deg);
      pointer-events: none;
    }
  }
  select {
    appearance: none;
    cursor: pointer;
    font: 600 1rem var(--font-display);
    border-radius: 0;
    min-height: 2.75rem;
    padding-inline: 0.9rem 2.4rem;
    background: var(--bg-paper-soft);
    border: 1px solid var(--border-crease);
    color: var(--accent-seal);
    border-bottom: 3px double currentColor;
  }
}

.sheet--markdown {
  max-width: 64rem;
  .sheet__body {
    min-height: 220px;
    max-height: 50vh;
    overflow-y: auto;
    font: 1rem/var(--lh-ruled) var(--font-mono);
  }
}

.editor-source, .preview-pane { min-width: 0; }
.pane-label {
  margin-bottom: 0.75rem;
  font: 600 var(--fs-sm)/1.6 var(--font-ui);
  color: var(--accent-seal);
}

.preview-pane {
  border-top: 1px solid var(--border-crease);
  padding-top: 1rem;
  min-height: 8rem;
}

.format-hint, .preview-empty {
  color: var(--ink-secondary);
  font-size: var(--fs-sm);
}
.format-hint { margin-top: 1rem; }

@media (min-width: 800px) {
  .sheet--markdown .editor-layout {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.5rem;
  }
  .preview-pane {
    border-top: 0;
    border-left: 1px solid var(--border-crease);
    padding: 0 0 0 1.5rem;
  }
}

.sheet__body {
  @include ruled-paper(var(--lh-ruled), var(--foil-bright));

  display: block;
  width: 100%;
  min-height: 360px;
  padding: 0 0 var(--lh-ruled);
  border: 0;
  outline: none;
  resize: none;
  overflow: hidden;
  background-color: transparent;
  background-attachment: local;
  font-family: var(--font-display);
  font-size: var(--fs-md);
  line-height: var(--lh-ruled);
  letter-spacing: 0.02em;
  color: var(--ink-primary);

  &::placeholder {
    color: var(--ink-faint);
  }
}

.sheet__sign {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.4rem;
  margin-top: var(--space-2);
  font-family: var(--font-display);
  color: var(--ink-secondary);
}

.sheet__sign-dash {
  letter-spacing: 0.1em;
  user-select: none;
}

.sheet__sign-input {
  width: min(11rem, 46vw);
  padding: 0.15rem 0;
  border: 0;
  border-bottom: 1px solid transparent;
  outline: none;
  background: transparent;
  text-align: right;
  font-family: var(--font-display);
  font-size: var(--fs-md);
  letter-spacing: 0.06em;
  color: var(--ink-primary);
  transition: border-color var(--dur-fast) var(--ease-soft);

  &::placeholder {
    color: var(--ink-faint);
  }

  &:focus {
    border-bottom-color: var(--foil-highlight);
  }
}

/* ---------- 悬浮封缄控制坞 ---------- */

.dock {
  position: sticky;
  bottom: var(--space-4);
  z-index: var(--z-dock);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 100%;
  max-width: calc(var(--reading-width) + 3rem);
  margin-top: var(--space-5);
  padding: var(--space-4) var(--space-5);
  border: 1px solid var(--border-crease);
  border-radius: 0;
  background-color: var(--c-glass);
  box-shadow:
    var(--shadow-lifted),
    var(--shadow-emboss);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);

  @include respond-until('sm') {
    bottom: var(--space-3);
    padding: var(--space-4);
  }
}

.dock__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3) var(--space-5);
}

.dock__divider {
  width: 1px;
  height: 1.1rem;
  background-color: var(--border-crease);
}

.switch {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  font-size: var(--fs-sm);
  letter-spacing: 0.04em;
  color: var(--ink-primary);
  cursor: pointer;
  user-select: none;
}

.switch__input {
  @include visually-hidden;

  &:checked + .switch__track {
    background-color: var(--accent-seal);

    .switch__thumb {
      transform: translateX(1.05rem);
    }
  }

  &:focus-visible + .switch__track {
    @include focus-ring(3px);
  }
}

.switch__track {
  display: inline-flex;
  align-items: center;
  width: 2.35rem;
  height: 1.3rem;
  padding: 0.13rem;
  border-radius: var(--radius-pill);
  background-color: var(--border-crease);
  transition: background-color var(--dur-normal) var(--ease-soft);
}

.switch__thumb {
  width: 1.04rem;
  height: 1.04rem;
  border-radius: 50%;
  background-color: #ffffff;
  box-shadow: 0 1px 2px rgba(29, 36, 43, 0.3);
  transition: transform var(--dur-normal) var(--ease-soft);
}

.switch__text {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.switch__emblem {
  color: var(--accent-seal);
}

/* ---------- 密钥输入 ---------- */

.key-field {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.key-field__label {
  font-size: var(--fs-xs);
  letter-spacing: 0.14em;
  color: var(--ink-secondary);
}

.key-field__box {
  display: flex;
  align-items: center;
  max-width: 28rem;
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

.key-field__input {
  flex: 1;
  min-width: 0;
  height: 2.55rem;
  padding: 0 0.9rem;
  border: 0;
  outline: none;
  background: transparent;
  font-family: var(--font-mono);
  font-size: var(--fs-sm);
  letter-spacing: 0.08em;
  color: var(--ink-primary);

  &::placeholder {
    font-family: var(--font-ui);
    letter-spacing: 0.02em;
  }
}

.key-field__eye {
  @include button-reset;

  display: inline-grid;
  place-items: center;
  width: 2.5rem;
  height: 2.55rem;
  color: var(--ink-secondary);
  transition: color var(--dur-fast) var(--ease-soft);

  &:hover {
    color: var(--accent-seal);
  }
}

.key-field__hint {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  font-size: var(--fs-xs);
  line-height: 1.6;
  color: var(--ink-secondary);

  svg {
    flex-shrink: 0;
    margin-top: 0.18rem;
    color: var(--accent-seal);
  }
}

/* ---------- 提示与操作 ---------- */

.dock__error,
.dock__notice {
  padding: 0.55rem 0.8rem;
  border-radius: var(--radius-sm);
  font-size: var(--fs-sm);
  line-height: 1.65;
}

.dock__error {
  color: var(--danger);
  background-color: var(--danger-soft);
}

.dock__notice {
  color: var(--accent-seal);
  background-color: var(--accent-seal-soft);
}

.dock__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.dock__hint {
  font-size: var(--fs-xs);
  letter-spacing: 0.04em;
  color: var(--ink-secondary);
}

.dock__seal {
  min-width: 8.75rem;
}

@include reduced-motion {
  .dock,
  .sheet {
    transition: none;
  }
}
</style>
