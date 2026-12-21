<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useLetterStore } from '@/stores/letterStore'
import { ApiError } from '@/api/client'
import { sealLetter } from '@/api/letters'
import EnvelopeDesigner from '@/components/EnvelopeDesigner.vue'
import { isEnvelopeDesign, isEnvelopeFinish, getEnvelopeDesign, getFinish, type EnvelopeDecoration, type EnvelopeFinish, type EnvelopeDesign } from '@/types/envelope'
import ProofColor from '@/components/ProofColor.vue'
import FontSpecimen from '@/components/FontSpecimen.vue'
import PrintChoices from '@/components/PrintChoices.vue'
import { fontStyle } from '@/utils/letterFonts'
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
const language = computed<'zh' | 'en'>({
  get: () => decoration.value.language ?? 'zh',
  set: value => { decoration.value = {...decoration.value, language:value} },
})
const proofColor = ref('#294339ff')
try {
  const stored = localStorage.getItem('letter:workbench-color')
  if (stored && /^#[a-f0-9]{8}$/i.test(stored)) proofColor.value = stored
} catch { /* A non-persistent preference still works in this session. */ }
watch(proofColor, value => {
  try { localStorage.setItem('letter:workbench-color',value) } catch { /* Storage unavailable. */ }
})
const proofInk = computed(() => {
  const hex = proofColor.value.slice(1)
  const alpha = parseInt(hex.slice(6),16)/255
  const channels = [0,2,4].map(i => (parseInt(hex.slice(i,i+2),16)*alpha + 244*(1-alpha))/255)
  const light = channels.map(c => c <= 0.04045 ? c/12.92 : ((c+.055)/1.055)**2.4)
  return .2126*light[0]! + .7152*light[1]! + .0722*light[2]! > .32 ? '#242a23' : '#f7eedb'
})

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
  <div class="write" :style="{'--workbench-color':proofColor,'--workbench-ink':proofInk,'--workbench-veil':'color-mix(in srgb,'+proofColor+' 80%,transparent)'}">
    <div class="workbench">
      <section class="proof" aria-label="封套预览">
        <ProofColor v-model="proofColor"/>
        <div class="proof__meta"><span>封套样张</span><button @click="copyCode" :aria-label="copied ? '已复制编号' : '复制编号'">{{ copied ? '已复制' : code }}</button></div>
        <EnvelopePreview :design="envelopeDesign" :decoration="decoration" :finish="finish" :recipient="recipient" :encrypted="isEncrypted"/>
        <h2>{{ getEnvelopeDesign(envelopeDesign).name }}</h2>
        <p>{{ getFinish(finish).label }} · {{ (decoration.seal ? decoration.seal === 'serpent' : isEncrypted) ? '盘蛇蜡印' : '麦穗蜡印' }}</p>
        <button class="btn btn--ghost" :disabled="sealing || !!pending" @click="adjusting = true; designerOpen = true">调整封套与封蜡</button>
      </section>
      <section class="register" aria-labelledby="settings-title">
        <h1 id="settings-title">信封设置</h1>
        <p class="statusbar__save" role="status">{{ saveStatusText }}</p>
        <fieldset :disabled="sealing || !!pending" class="fields">
          <label>收信人<input v-model="recipient" maxlength="30" placeholder="收信人称呼（可不填）"/></label>
          <label>寄信人<input v-model="signature" maxlength="24" placeholder="署名"/></label>
          <label>落款日期<input v-model="date" maxlength="40" placeholder="日期"/></label>
        </fieldset>
        <fieldset class="type-settings" :disabled="sealing || !!pending">
          <FontSpecimen v-model="fontZh" language="zh"/>
          <FontSpecimen v-model="fontEn" language="en"/>
          <PrintChoices v-model="language" class="format-strip" label="信封语言" :choices="[{value:'zh',label:'中文'}, {value:'en',label:'English'}]"/>
          <PrintChoices v-model="format" class="format-strip" label="正文格式" :choices="[{value:'plain',label:'纯文本'}, {value:'markdown',label:'Markdown'}]"/>
        </fieldset>
        <div class="manuscript">
          <div class="manuscript-label"><svg aria-hidden="true" viewBox="0 0 40 44" width="34" height="40" fill="none" stroke="currentColor">
            <path d="M6 6h21l6 6v26H6z M26 6v7h7 M10 19h18 M10 24h18 M10 29h12 M3 10v31h26"/>
          </svg><div><h2>信件正文</h2><small>{{ store.countCharacters(body) }} 字 · {{ format === 'markdown' ? 'Markdown' : '纯文本' }}</small></div></div>
          <button class="btn btn--primary" :disabled="sealing || !!pending" @click="focusing = true">编辑正文 <ArrowIcon :size="16"/></button>
        </div>
        <fieldset class="delivery" :disabled="sealing || !!pending"><legend>投递方式</legend>
          <label class="switch"><input type="checkbox" v-model="isPublic"/><i aria-hidden="true"></i>公开投递</label>
          <label class="switch"><input type="checkbox" v-model="isEncrypted"/><i aria-hidden="true"></i>密钥加密</label>
          <div v-if="isEncrypted && encryptionKey" class="key">
            <label for="encryption-key">拆信密钥</label>
            <input id="encryption-key" :value="encryptionKey" readonly autocomplete="off" spellcheck="false" @focus="($event.target as HTMLInputElement).select()"/>
            <button class="btn btn--ghost btn--sm" type="button" @click="copyKey">{{ copiedKey ? '已复制' : '复制密钥' }}</button>
            <small>请在封缄前保存这串密钥，另行交给收信人。刷新或关闭页面会清除密钥和未投递的加密草稿。</small>
          </div>
        </fieldset>
        <p v-if="formError" role="alert">{{ formError }}</p><p v-if="sealNotice" role="status">{{ sealNotice }}</p>
        <footer><small>封缄后不可修改</small><button class="btn btn--primary dock__seal" :disabled="sealing" @click="handleSeal()"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M7 17c0-3 3-3 3-6 0-1-2-2-2-5a4 4 0 0 1 8 0c0 3-2 4-2 5 0 3 3 3 3 6H7zM5 17h14v4H5zM8 23h8"/></svg>{{ sealing ? '正在封缄…'  : pending ? '重试并确认封缄' : '盖章封缄' }}</button></footer>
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
.write { max-width:78rem; margin:auto; padding:0 var(--page-gutter) 3rem; }
.workbench { display:grid; grid-template-columns:minmax(0,.91fr) minmax(0,1.09fr); align-items:start; gap:clamp(1.5rem,4vw,4rem); margin:clamp(1.25rem,4vw,3.5rem) 0; }
.proof {
  position:relative; isolation:isolate; padding:clamp(1.5rem,3.3vw,3rem); text-align:center;
  background:var(--workbench-color) url('../assets/paper-grain.png'); color:var(--workbench-ink); border:1px solid var(--workbench-color);
  box-shadow:inset 0 0 0 7px var(--workbench-color),inset 0 0 0 8px #9d9c7d,2px 4px 0 #34382d16;
  &::before,&::after { content:''; position:absolute; z-index:-1; width:38%; aspect-ratio:1; background:#b9ac86; opacity:.26; mask:url('../assets/ornaments/filigree.png') center/contain; pointer-events:none; }
  &::before { left:9px;top:9px; } &::after { right:9px;bottom:9px;transform:rotate(180deg); }
  .envelope-preview { transform:rotate(-2deg); box-shadow:1px 6px 10px #15271f60; }
  h2 { margin:1.8rem 0 .4rem;color:inherit;font-weight:500;letter-spacing:.12em; }
  p {margin-bottom:1rem;font-size:.84rem;}
  .btn {background-color:#e5ddc6;color:#324139; border-color:#a5aa8f;}
}
.proof__meta { display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:1.5rem;padding-bottom:.6rem;border-bottom:3px double #84917a;font:.82rem var(--font-display);letter-spacing:.12em; }
.proof__meta button { background:#20372e url('../assets/paper-grain.png'); color:#e8dec3; border:1px dashed #98a18c; padding:.4rem .65rem; font:.82rem var(--font-mono);letter-spacing:.09em; }
.register { min-width:0; padding:clamp(1.1rem,3vw,2.5rem); background:var(--bg-paper) url('../assets/paper-grain.png');border-top:4px double var(--ink-primary);border-bottom:3px double var(--foil-highlight);box-shadow:2px 4px 0 #4a443017; }
.register h1 { font:500 clamp(1.8rem,3vw,2.5rem)/1.2 var(--font-display);letter-spacing:.12em; }
.statusbar__save {margin:.55rem 0 1.25rem;color:var(--ink-secondary);font-size:.8rem;}
.fields,.type-settings,.delivery {border:0;padding:0;min-width:0}
.fields,.type-settings {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.9rem;}
.fields { border-block:1px solid var(--border-crease);padding:.85rem 0 1.1rem; }
.fields label {display:grid;gap:.3rem;font:.8rem var(--font-display);color:var(--ink-secondary);}
.fields label:last-child {grid-column:1/-1;display:flex;align-items:baseline;gap:.8rem;}
.fields label:last-child input { flex:1; }
.fields input,.key input { min-width:0;width:100%;background:transparent;color:var(--ink-primary);border:0;border-bottom:1px solid var(--foil-highlight);border-radius:0;padding:.4rem .15rem;font:1rem var(--font-display); }
.type-settings {margin-top:1.2rem;}
.format-strip {grid-column:1/-1;}
.manuscript {display:flex;align-items:center;justify-content:space-between;gap:.6rem;position:relative;margin:1.3rem 0;padding:1rem;border:1px solid var(--border-crease);border-left:3px double var(--accent-seal);background:var(--bg-paper-soft) url('../assets/paper-grain.png');box-shadow:0 3px 0 -1px var(--bg-paper),0 4px 0 -1px var(--border-crease);}
.manuscript-label {display:flex;align-items:center;gap:.65rem;min-width:0;}
.manuscript-label svg {color:var(--accent-seal);}
.manuscript h2 {font-size:1.15rem;}
small {color:var(--ink-secondary);font-size:.78rem;}
.delivery legend {font:600 1rem var(--font-display);margin-bottom:.55rem;}
.switch {display:inline-flex;align-items:center;gap:.5rem;margin:0 .5rem .5rem 0;border:1px solid var(--border-crease);padding:.5rem .7rem;position:relative;cursor:pointer;font-size:.85rem;}
.switch input {position:absolute;inset:0;width:100%;height:100%;opacity:0;margin:0;cursor:pointer;}
.switch i {width:.9rem;height:.9rem;border:1px solid var(--foil-highlight);display:grid;place-items:center;}
.switch input:checked + i {background:var(--accent-seal);border-color:var(--accent-seal);}
.switch input:checked + i::after {content:'';width:.45rem;height:.25rem;border:solid var(--bg-paper);border-width:0 0 1.5px 1.5px;transform:rotate(-45deg) translateY(-1px);}
.switch:has(:checked) {border-color:var(--accent-seal);color:var(--accent-seal);}
.switch:focus-within {outline:2px solid var(--accent-seal);outline-offset:2px;}
.key {display:grid;grid-template-columns:1fr auto;gap:.55rem;align-items:center;margin:.5rem 0;padding:.9rem;background:var(--bg-paper-soft) url('../assets/paper-grain.png');border-block:1px dashed var(--foil-highlight);}
.key label,.key small {grid-column:1/-1;}
.key input {font:.9rem var(--font-mono);}
footer,.write-actions,.text-action {display:flex;align-items:center;gap:.7rem;}
footer,.write-actions {justify-content:space-between;}
footer {margin-top:1rem;padding:1rem 0;border-block:1px solid var(--border-crease);}
.write-actions {margin-top:.8rem;font-size:.85rem;color:var(--accent-seal);}
.text-action {padding:.4rem 0;background:transparent;border:0;border-bottom:1px solid var(--foil-highlight);color:inherit;}
[role=alert] {color:var(--danger);}
@media(min-width:760px) and (min-height:640px) { .proof {position:sticky;top:1.5rem;} }
@media(max-width:759px) {
  .workbench {grid-template-columns:1fr;gap:1rem;}
  .proof {padding-bottom:2.8rem;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:.45rem 1rem;align-items:center;}
  .proof__meta {grid-column:1/-1;margin-bottom:.5rem;}
  .proof .envelope-preview {grid-row:2/5;}
  .proof h2,.proof p {margin:0;} .proof h2 {font-size:1.25rem;}
  .proof .btn {min-height:2.5rem;padding:0 .35rem;font-size:.75rem;}
  .manuscript {padding:.75rem .6rem;} .manuscript .btn {padding:0 .75rem;}
}
@media(max-width:375px){.manuscript-label svg{display:none;}}
</style>
