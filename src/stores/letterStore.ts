import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { LetterDraft } from '@/types/letter'
import { formatToday } from '@/utils/format'
import { generateLetterCode, normalizeLetterCode } from '@/utils/letterCode'

/**
 * 信封草稿 Store。
 *
 * 职责：
 * - 本地持久化草稿（localStorage），刷新页面后仍在；
 * - letterCode 锁定：活跃草稿的编号一旦生成 / 打开，就一直保留到封缄确认（markSealed）为止；
 * - 状态流转：saveState: idle -> saving -> saved；草稿 status: draft -> sealed。
 *
 * 安全边界：
 * - 本 Store 不保存任何加密密钥；密钥只在 WriteView 组件内存中存在，随页面销毁。
 * - 草稿正文在本地按明文暂存仅用于脚手架阶段的刷新恢复；接入 Worker 后应改为密文 / 仅内存。
 */

const DRAFTS_STORAGE_KEY = 'letter:drafts:v1'
const ACTIVE_CODE_STORAGE_KEY = 'letter:active-code:v1'
const SAVE_DEBOUNCE_MS = 600

export type SaveState = 'idle' | 'saving' | 'saved'

function readDrafts(): Record<string, LetterDraft> {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return {}
    return parsed as Record<string, LetterDraft>
  } catch {
    return {}
  }
}

function readActiveCode(): string | null {
  try {
    return localStorage.getItem(ACTIVE_CODE_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // 隐私模式或配额不足时忽略：本次会话内仍可使用内存状态
  }
}

function countCharacters(text: string): number {
  return text.replace(/\s+/g, '').length
}

export const useLetterStore = defineStore('letter', () => {
  const drafts = ref<Record<string, LetterDraft>>(readDrafts())
  const activeCode = ref<string | null>(readActiveCode())
  const saveState = ref<SaveState>('idle')
  const lastSavedAt = ref<string | null>(null)

  let saveTimer: ReturnType<typeof setTimeout> | undefined

  const activeDraft = computed<LetterDraft | null>(() =>
    activeCode.value ? (drafts.value[activeCode.value] ?? null) : null,
  )

  /** 当前活跃草稿的正文字数（不含空白字符） */
  const activeWordCount = computed(() => countCharacters(activeDraft.value?.body ?? ''))

  function persistDrafts() {
    writeStorage(DRAFTS_STORAGE_KEY, JSON.stringify(drafts.value))
  }

  function setActiveCode(code: string | null) {
    activeCode.value = code
    writeStorage(ACTIVE_CODE_STORAGE_KEY, code)
  }

  function makeDraft(code: string): LetterDraft {
    const now = new Date().toISOString()
    return {
      letterCode: code,
      recipient: '',
      body: '',
      signature: '',
      date: formatToday(),
      isPublic: false,
      isEncrypted: false,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    }
  }

  function generateUniqueCode(): string {
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = generateLetterCode()
      if (!drafts.value[code]) return code
    }
    return generateLetterCode()
  }

  /** 当前活跃草稿（仅 draft 状态可继续编辑）；没有则返回 null */
  function ensureActiveDraft(): LetterDraft | null {
    const current = activeCode.value ? drafts.value[activeCode.value] : undefined
    if (current && current.status === 'draft') {
      lastSavedAt.value = current.updatedAt
      saveState.value = 'saved'
      return current
    }

    const code = generateUniqueCode()
    const draft = makeDraft(code)
    drafts.value = { ...drafts.value, [code]: draft }
    setActiveCode(code)
    persistDrafts()
    lastSavedAt.value = draft.createdAt
    saveState.value = 'saved'
    return drafts.value[code] ?? null
  }

  /** 只读获取某编号的本地草稿 */
  function getDraft(rawCode: string): LetterDraft | null {
    const code = normalizeLetterCode(rawCode)
    return drafts.value[code] ?? null
  }

  /**
   * 打开 / 继续编辑某个编号的草稿：保留原 letterCode 并设为活跃草稿。
   * 本地还没有这份草稿时，按该编号新建一份空壳草稿（保证编号不被替换）。
   */
  function openDraft(rawCode: string): LetterDraft {
    const code = normalizeLetterCode(rawCode)
    let draft = drafts.value[code]
    if (!draft) {
      draft = makeDraft(code)
      drafts.value = { ...drafts.value, [code]: draft }
      persistDrafts()
    }
    setActiveCode(code)
    lastSavedAt.value = draft.updatedAt
    saveState.value = 'saved'
    return draft
  }

  /** 修改活跃草稿字段（不包含密钥），触发本地暂存防抖 */
  function updateActiveDraft(
    patch: Partial<Pick<LetterDraft, 'recipient' | 'body' | 'signature' | 'date' | 'isPublic' | 'isEncrypted'>>,
  ) {
    const code = activeCode.value
    if (!code) return
    const current = drafts.value[code]
    if (!current || current.status !== 'draft') return

    drafts.value = {
      ...drafts.value,
      [code]: { ...current, ...patch, updatedAt: new Date().toISOString() },
    }
    saveState.value = 'saving'
    schedulePersist()
  }

  function schedulePersist() {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      commitSave()
    }, SAVE_DEBOUNCE_MS)
  }

  /** 立即把活跃草稿写入 localStorage，并把状态置为 saved */
  function commitSave() {
    if (saveTimer) {
      clearTimeout(saveTimer)
      saveTimer = undefined
    }
    const draft = activeDraft.value
    if (!draft) return
    persistDrafts()
    lastSavedAt.value = draft.updatedAt
    saveState.value = 'saved'
  }

  /** 离开页面前冲刷未落盘的暂存 */
  function flushSave() {
    if (saveTimer || saveState.value === 'saving') commitSave()
  }

  /**
   * 封缄确认后的状态流转：draft -> sealed，并解除活跃编号锁定。
   * TODO(worker): 等 sealLetter 接口联调成功后由 WriteView 在请求成功时调用。
   */
  function markSealed(code: string) {
    const normalized = normalizeLetterCode(code)
    const draft = drafts.value[normalized]
    if (!draft) return
    drafts.value = {
      ...drafts.value,
      [normalized]: { ...draft, status: 'sealed', updatedAt: new Date().toISOString() },
    }
    persistDrafts()
    if (activeCode.value === normalized) {
      setActiveCode(null)
      saveState.value = 'idle'
    }
  }

  return {
    drafts,
    activeCode,
    activeDraft,
    activeWordCount,
    saveState,
    lastSavedAt,
    countCharacters,
    ensureActiveDraft,
    getDraft,
    openDraft,
    updateActiveDraft,
    commitSave,
    flushSave,
    markSealed,
  }
})
