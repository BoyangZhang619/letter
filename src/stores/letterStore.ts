import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { LetterDraft } from '@/types/letter'
import { formatToday } from '@/utils/format'
import { generateLetterCode, normalizeLetterCode } from '@/utils/letterCode'

const LEGACY_DRAFTS = 'letter:drafts:v1'
const DRAFT_PREFIX = 'letter:draft:v2:'
const ACTIVE_CODE = 'letter:active-code:v1'
const SAVE_DEBOUNCE_MS = 600

export type SaveState = 'idle' | 'saving' | 'saved' | 'memory' | 'error'

function countCharacters(text: string): number {
  return text.replace(/\s+/g, '').length
}

export const useLetterStore = defineStore('letter', () => {
  const drafts = ref<Record<string, LetterDraft>>({})
  const activeCode = ref<string | null>(null)
  const saveState = ref<SaveState>('idle')
  const lastSavedAt = ref<string | null>(null)
  let migrationFailed = false

  // Migrate each ordinary draft independently before removing the legacy collection.
  // Encrypted legacy drafts remain editable in this session only.
  try {
    activeCode.value = localStorage.getItem(ACTIVE_CODE)
    const raw = localStorage.getItem(LEGACY_DRAFTS)
    if (raw) {
      const legacy = JSON.parse(raw) as Record<string, LetterDraft>
      const ordinary = Object.values(legacy).filter(draft => {
        if (draft?.status !== 'draft' || !draft.letterCode) return false
        if (draft.isEncrypted) drafts.value[draft.letterCode] = draft
        return !draft.isEncrypted
      })
      // Shrink the original first, so a quota error copying ordinary drafts
      // cannot leave legacy encrypted plaintext in the collection.
      localStorage.setItem(LEGACY_DRAFTS, JSON.stringify(Object.fromEntries(
        ordinary.map(draft => [draft.letterCode, draft]),
      )))
      for (const draft of ordinary) {
        if (!localStorage.getItem(DRAFT_PREFIX + draft.letterCode)) {
          localStorage.setItem(DRAFT_PREFIX + draft.letterCode, JSON.stringify(draft))
        }
      }
      localStorage.removeItem(LEGACY_DRAFTS)
    }
  } catch {
    migrationFailed = true
    saveState.value = 'error'
  }

  let saveTimer: ReturnType<typeof setTimeout> | undefined

  const activeDraft = computed<LetterDraft | null>(() =>
    activeCode.value ? (drafts.value[activeCode.value] ?? null) : null,
  )

  /** 当前活跃草稿的正文字数（不含空白字符） */
  const activeWordCount = computed(() => countCharacters(activeDraft.value?.body ?? ''))

  function persistDraft(draft: LetterDraft) {
    try {
      const key = DRAFT_PREFIX + draft.letterCode
      if (draft.isEncrypted) localStorage.removeItem(key)
      else localStorage.setItem(key, JSON.stringify(draft))
      localStorage.setItem(ACTIVE_CODE, draft.letterCode)
      saveState.value = migrationFailed ? 'error' : draft.isEncrypted ? 'memory' : 'saved'
      lastSavedAt.value = saveState.value === 'saved' ? draft.updatedAt : null
    } catch {
      saveState.value = 'error'
      lastSavedAt.value = null
    }
  }

  function makeDraft(code: string): LetterDraft {
    const now = new Date().toISOString()
    return {
      letterCode: code,
      recipient: '',
      body: '',
      format: 'plain',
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
      if (!getDraft(code)) return code
    }
    return generateLetterCode()
  }

  /** 当前活跃草稿（仅 draft 状态可继续编辑）；没有则返回 null */
  function ensureActiveDraft(): LetterDraft | null {
    const current = activeCode.value ? getDraft(activeCode.value) : undefined
    if (current && current.status === 'draft') {
      persistDraft(current)
      return current
    }

    const code = generateUniqueCode()
    const draft = makeDraft(code)
    drafts.value = { ...drafts.value, [code]: draft }
    activeCode.value = code
    persistDraft(draft)
    return drafts.value[code] ?? null
  }

  /** 只读获取某编号的本地草稿 */
  function getDraft(rawCode: string): LetterDraft | null {
    const code = normalizeLetterCode(rawCode)
    if (drafts.value[code]) return drafts.value[code]!
    try {
      const raw = localStorage.getItem(DRAFT_PREFIX + code)
      if (raw) {
        const draft = JSON.parse(raw) as LetterDraft
        if (draft.letterCode === code && draft.status === 'draft') {
          drafts.value[code] = draft
          return draft
        }
      }
    } catch { saveState.value = 'error' }
    return null
  }

  /**
   * 打开 / 继续编辑某个编号的草稿：保留原 letterCode 并设为活跃草稿。
   * 本地还没有这份草稿时，按该编号新建一份空壳草稿（保证编号不被替换）。
   */
  function openDraft(rawCode: string): LetterDraft {
    const code = normalizeLetterCode(rawCode)
    let draft = getDraft(code)
    if (!draft) {
      draft = makeDraft(code)
      drafts.value = { ...drafts.value, [code]: draft }
    }
    activeCode.value = code
    persistDraft(draft)
    return draft
  }

  /** 修改活跃草稿字段（不包含密钥），触发本地暂存防抖 */
  function updateActiveDraft(
    patch: Partial<Pick<LetterDraft, 'decoration' | 'finish' | 'envelopeDesign' | 'recipient' | 'fontEn' | 'fontZh' | 'body' | 'format' | 'signature' | 'date' | 'isPublic' | 'isEncrypted'>>,
  ) {
    const code = activeCode.value
    if (!code) return
    const current = drafts.value[code]
    if (!current || current.status !== 'draft') return

    drafts.value = {
      ...drafts.value,
      [code]: { ...current, ...patch, updatedAt: new Date().toISOString() },
    }
    if (current.isEncrypted || patch.isEncrypted) {
      commitSave()
    } else {
      saveState.value = 'saving'
      schedulePersist()
    }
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
    persistDraft(draft)
  }

  /** 离开页面前冲刷未落盘的暂存 */
  function flushSave() {
    if (saveTimer || saveState.value === 'saving') commitSave()
  }

  // Keys live only in this tab's memory, including during in-app draft navigation.
  const draftKeys = new Map<string, string>()

  function keyForDraft(code: string): string {
    const existing = draftKeys.get(code)
    if (existing) return existing
    const bytes = crypto.getRandomValues(new Uint8Array(18))
    const key = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_')
    draftKeys.set(code, key)
    return key
  }

  function forgetKey(code: string) {
    draftKeys.delete(code)
  }

  function markSealed(code: string) {
    forgetKey(code)
    delete drafts.value[code]
    if (activeCode.value === code) activeCode.value = null
    try {
      localStorage.removeItem(DRAFT_PREFIX + code)
      if (localStorage.getItem(ACTIVE_CODE) === code) localStorage.removeItem(ACTIVE_CODE)
      saveState.value = 'idle'
    } catch {
      saveState.value = 'error'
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
    keyForDraft,
    forgetKey,
  }
})
