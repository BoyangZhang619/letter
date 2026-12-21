<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useLetterStore } from '@/stores/letterStore'
import { ApiError } from '@/api/client'
import { sealLetter } from '@/api/letters'
import EnvelopeDesigner from '@/components/EnvelopeDesigner.vue'
import { isEnvelopeDesign, isEnvelopeFinish, getEnvelopeDesign, getFinish, type EnvelopeDecoration, type EnvelopeFinish, type EnvelopeDesign } from '@/types/envelope'
import { chineseFonts, englishFonts, fontStyle } from '@/utils/letterFonts'
import FocusEditor from '@/components/FocusEditor.vue'
import EnvelopePreview from '@/components/EnvelopePreview.vue'
import type { LetterContent, LetterFormat, LetterDraftPayload } from '@/types/letter'
import { CryptoError, encryptText } from '@/utils/crypto'
import { copyText } from '@/utils/clipboard'
import { errorMessage, formatTime, formatToday } from '@/utils/format'
import ArrowIcon from '@/components/svg/ArrowIcon.vue'

const store = useLetterStore()
const router = useRouter()

const pendingKey = 'letter:pending-seal:v1'
type PendingSeal = { code: string; payload: LetterDraftPayload }
const pending = ref<PendingSeal | null>(null)
const code = computed(() => pending.value?.code ?? store.activeCode ?? '')

// ---------- 表单状态（与 Store 草稿双向同步） ----------

const recipient = ref('')
const body = ref('')
const fontZh = ref('song')
const fontEn = ref('book')
const format = ref<LetterFormat>('plain')
const signature = ref('')
const date = ref(formatToday())
const isPublic = ref(false)
const envelopeDesign = ref<EnvelopeDesign>('vermilion')
const designerOpen = ref(false)
const adjusting = ref(false)
const focusing = ref(false)
const finish = ref<EnvelopeFinish>('classic')
const decoration = ref<EnvelopeDecoration>({})
const isEncrypted = ref(false)

/**
 * 本地加密密钥仅在当前标签页内存中保留。
 * 不写入浏览器存储，不随暂存或封缄请求上传。
 */
const encryptionKey = ref('')
const copiedKey = ref(false)
watch(isEncrypted, enabled => {
  copiedKey.value = false
  if (pending.value) return
  if (enabled) encryptionKey.value = store.keyForDraft(code.value)
  else {
    store.forgetKey(code.value)
    encryptionKey.value = ''
  }
})

async function copyKey() {
  copiedKey.value = await copyText(encryptionKey.value)
}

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
    decoration.value = draft.decoration ?? {}
    finish.value = isEnvelopeFinish(draft.finish) ? draft.finish : 'classic'
    envelopeDesign.value = isEnvelopeDesign(draft.envelopeDesign) ? draft.envelopeDesign : 'vermilion'
    recipient.value = draft.recipient
    fontZh.value = draft.fontZh || 'song'
    fontEn.value = draft.fontEn || 'book'
    body.value = draft.body
    format.value = draft.format === 'markdown' ? 'markdown' : 'plain'
    signature.value = draft.signature
    date.value = draft.date || formatToday()
    isPublic.value = draft.isPublic
    isEncrypted.value = draft.isEncrypted
  }
  hydrated = true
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

function syncDraft() {
  if (!hydrated) return
  const draft = store.activeDraft
  if (!draft) return
  // 与草稿一致（例如刚完成恢复）时不写入，避免无谓刷新修改时间
  if (
    JSON.stringify(draft.decoration ?? {}) === JSON.stringify(decoration.value) &&
    (draft.finish ?? 'classic') === finish.value &&
    (draft.envelopeDesign ?? 'vermilion') === envelopeDesign.value &&
    draft.recipient === recipient.value &&
    (draft.fontZh ?? 'song') === fontZh.value &&
    (draft.fontEn ?? 'book') === fontEn.value &&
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
    decoration: decoration.value,
    finish: finish.value,
    envelopeDesign: envelopeDesign.value,
    recipient: recipient.value,
    body: body.value,
    format: format.value,
      fontZh: fontZh.value,
      fontEn: fontEn.value,
    signature: signature.value,
    date: date.value,
    isPublic: isPublic.value,
    isEncrypted: isEncrypted.value,
  })
  formError.value = ''
  sealNotice.value = ''
}

watch([recipient, fontZh, fontEn, body, format, signature, date, isPublic, isEncrypted, envelopeDesign, finish, decoration], syncDraft)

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

function confirmDesign(design: EnvelopeDesign, chosenFinish: EnvelopeFinish, chosenDecoration: EnvelopeDecoration) {
  decoration.value = chosenDecoration
  finish.value = chosenFinish
  designerOpen.value = false
  envelopeDesign.value = design
  if (!adjusting.value) void handleSeal(true)
}

async function handleSeal(confirmed = false) {
  if (sealing.value) return
  formError.value = ''
  sealNotice.value = ''

  if (!pending.value && !body.value.trim()) {
    formError.value = '信纸还是空的，至少写下几句再封缄吧。'
    return
  }
  if (!pending.value && isEncrypted.value && encryptionKey.value.length !== 24) {
    formError.value = '请重新开启加密以生成拆信密钥。'
    return
  }

  if (!pending.value && !confirmed) {
    adjusting.value = false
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
      fontZh: fontZh.value,
      fontEn: fontEn.value,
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
        decoration: decoration.value,
        finish: finish.value,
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
    <div class="workbench">
      <section class="proof" aria-label="封套预览">
        <div class="proof__meta"><span>封套样张</span><button @click="copyCode" :aria-label="copied ? '已复制编号' : '复制编号'">{{ copied ? '已复制' : code }}</button></div>
        <EnvelopePreview :design="envelopeDesign" :decoration="decoration" :finish="finish" :recipient="recipient" :encrypted="isEncrypted"/>
        <h2>{{ getEnvelopeDesign(envelopeDesign).name }}</h2>
        <p>{{ getFinish(finish).label }} · {{ isEncrypted ? '盘蛇蜡印' : '麦穗蜡印' }}</p>
        <button class="btn btn--ghost" :disabled="sealing || !!pending" @click="adjusting = true; designerOpen = true">调整封套与封蜡</button>
      </section>
      <section class="register" aria-labelledby="settings-title">
        <h1 id="settings-title">信封设置</h1>
        <p class="statusbar__save" role="status">{{ saveStatusText }}</p>
        <fieldset :disabled="sealing || !!pending" class="fields">
          <label>收信人<input v-model="recipient" maxlength="30" placeholder="收信人称呼（可不填）"/></label>
          <label>寄信人<input v-model="signature" maxlength="24" placeholder="署名"/></label>
          <label>落款日期<input v-model="date" maxlength="40" placeholder="日期"/></label>
          <label>中文字体<select v-model="fontZh"><option v-for="(font,id) in chineseFonts" :value="id" :key="id">{{ font.name }}</option></select></label>
          <label>英文字体<select v-model="fontEn"><option v-for="(font,id) in englishFonts" :value="id" :key="id">{{ font.name }}</option></select></label>
          <label>正文格式<select v-model="format"><option value="plain">纯文本</option><option value="markdown">Markdown</option></select></label>
        </fieldset>
        <div class="manuscript">
          <div><h2>信件正文</h2><small>{{ store.countCharacters(body) }} 字 · {{ format === 'markdown' ? 'Markdown' : '纯文本' }}</small></div>
          <button class="btn btn--primary" :disabled="sealing || !!pending" @click="focusing = true">编辑正文 <ArrowIcon :size="16"/></button>
        </div>
        <fieldset class="delivery" :disabled="sealing || !!pending"><legend>投递方式</legend>
          <label class="switch"><input type="checkbox" v-model="isPublic"/>公开投递</label>
          <label class="switch"><input type="checkbox" v-model="isEncrypted"/>密钥加密</label>
          <div v-if="isEncrypted && encryptionKey" class="key">
            <label for="encryption-key">拆信密钥</label>
            <input id="encryption-key" :value="encryptionKey" readonly autocomplete="off" spellcheck="false" @focus="($event.target as HTMLInputElement).select()"/>
            <button type="button" @click="copyKey">{{ copiedKey ? '已复制' : '复制密钥' }}</button>
            <small>请在封缄前保存这串密钥，另行交给收信人。刷新或关闭页面会清除密钥和未投递的加密草稿。</small>
          </div>
        </fieldset>
        <p v-if="formError" role="alert">{{ formError }}</p><p v-if="sealNotice" role="status">{{ sealNotice }}</p>
        <footer><small>封缄后不可修改</small><button class="btn btn--primary dock__seal" :disabled="sealing" @click="handleSeal()">{{ sealing ? '正在封缄…' : pending ? '重试并确认封缄' : '盖章封缄' }}</button></footer>
        <nav class="write-actions" aria-label="写信选项">
          <RouterLink to="/">回到首页</RouterLink>
          <button class="text-action" :disabled="sealing || !!pending" @click="saveAndLeave">暂存离开 <ArrowIcon :size="14"/></button>
        </nav>
      </section>
    </div>
    <FocusEditor :style="fontStyle(fontZh,fontEn)" v-if="focusing" v-model="body" :format="format" :status="saveStatusText" @close="focusing = false"/>
    <EnvelopeDesigner v-if="designerOpen" :selected="envelopeDesign" :decoration="decoration" :finish="finish" :encrypted="isEncrypted" :editing="adjusting"
      :recipient="recipient" @close="designerOpen = false" @confirm="confirmDesign"/>
  </div>
</template>

<style scoped lang="scss">
.write { max-width:76rem; margin:auto; padding:0 var(--page-gutter) 3rem; }
.text-action,.proof__meta,.manuscript,footer { display:flex; align-items:center; gap:.85rem; }
.statusbar__save { margin-left:auto; font-size:.8rem; color:var(--ink-secondary); }
.text-action,.proof__meta button { background:none; border:0; padding:.5rem 0; color:var(--accent-seal); }
.workbench { margin:clamp(1.5rem,4vw,3rem) 0; display:grid; grid-template-columns:1fr 1.15fr; align-items:start; gap:clamp(1.5rem,4vw,4rem); }
.proof { padding:clamp(1.25rem,3vw,2.5rem); text-align:center; border:1px solid #334b40; background:#263e35 url('../assets/paper-grain.png'); color:#efe7d2; box-shadow:inset 0 0 0 7px #263e35,inset 0 0 0 8px #9d9c7d; }
.proof__meta { justify-content:space-between; margin-bottom:1.75rem; border-bottom:1px solid #718070; font-size:.8rem; letter-spacing:.12em; }
.proof__meta button { color:#eee5d1; font-family:var(--font-mono); }
.proof h2 { margin:1.6rem 0 .4rem; color:inherit; }
.proof p { margin-bottom:1.15rem; font-size:.85rem; }
.register { min-width:0; background:var(--bg-paper) url('../assets/paper-grain.png'); border-block:3px double var(--foil-highlight); padding:clamp(1rem,3vw,2.1rem); }
.register h1 { font-size:clamp(1.75rem,3vw,2.4rem); margin-bottom:1.4rem; }
.fields { border:0; padding:0; display:grid; grid-template-columns:1fr 1fr; gap:1.15rem 1rem; min-width:0; }
.fields label { display:grid; gap:.35rem; min-width:0; font-size:.8rem; color:var(--ink-secondary); }
.fields input,.fields select,.key input { min-width:0; width:100%; border:0; border-bottom:1px solid var(--foil-highlight); background:var(--bg-paper-soft); padding:.65rem .5rem; font:1rem var(--font-display); color:var(--ink-primary); border-radius:0; }
.fields select { border-bottom:3px double var(--accent-seal); color:var(--accent-seal); }
.manuscript,footer { justify-content:space-between; }
.manuscript { margin:1.6rem 0; padding:1rem 0; border-block:1px solid var(--border-crease); }
.manuscript h2 { font-size:1.25rem; }
small { color:var(--ink-secondary); font-size:.78rem; }
.delivery { border:0; padding:0; }
.delivery legend { font:600 1.1rem var(--font-display); margin-bottom:.6rem; }
.switch { display:inline-flex; align-items:center; padding:.5rem .9rem .5rem 0; gap:.45rem; cursor:pointer; }
.switch input { accent-color:var(--accent-seal); width:1rem; height:1rem; }
.key { display:grid; grid-template-columns:auto minmax(0,1fr) auto; align-items:center; gap:.6rem; margin:.8rem 0; }
.key input { font: .94rem var(--font-mono); }
.key button { background:transparent; border:1px solid var(--border-crease); padding:.6rem; }
.key small { grid-column:1/-1; }
footer { margin-top:1.2rem; padding-top:1.2rem; border-top:1px dashed var(--foil-highlight); }
[role=alert] { color:var(--danger); }
@media(max-width:759px) {
 .workbench { grid-template-columns:1fr; gap:1.25rem; }
 .proof { display:grid; grid-template-columns:minmax(0,1.15fr) 1fr; align-items:center; gap:.45rem 1rem; }
 .proof__meta { grid-column:1/-1; margin-bottom:.45rem; }
 .proof .envelope-preview { grid-row:2/5; }
 .proof h2,.proof p { margin:0; }
 .proof .btn { padding:0 .5rem; font-size:.78rem; }
}
.write-actions { display:flex; justify-content:space-between; gap:1rem; margin-top:1rem; align-items:center; color:var(--accent-seal); }
.statusbar__save { margin:-.8rem 0 1.2rem; }
</style>
