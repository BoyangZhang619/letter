import { request } from './client'
import type {
  LetterContent,
  LetterDraftPayload,
  LetterRecord,
  PublicLetterSummary,
} from '@/types/letter'
import { normalizeLetterCode } from '@/utils/letterCode'

// ============================================================
// Cloudflare Workers API 封装（预留）
// 契约：/api/letters、/api/letters/:letterCode、/api/letters/:letterCode/seal、/api/public

// ============================================================

/** 创建空白草稿，返回信封编号 */
export function createLetter(): Promise<{ letterCode: string }> {
  return request('/letters', { method: 'POST' })
}

type WorkerLetter = Omit<LetterRecord, 'sender' | 'recipient' | 'isEncrypted'> & {
  hasPassword: boolean
}

export async function getLetter(letterCode: string): Promise<LetterRecord> {
  const record = await request<WorkerLetter>(`/letters/${encodeURIComponent(letterCode)}`)
  const plain = !record.hasPassword && record.content ? JSON.parse(record.content) : {}
  return {
    ...record,
    isEncrypted: record.hasPassword,
    recipient: plain.recipient || plain.title || (record.decoration?.language === 'en' ? 'Reader' : '收信人'),
    sender: plain.signature || (record.decoration?.language === 'en' ? 'Anonymous' : '佚名'),
  }
}

export function saveDraft(letterCode: string, payload: LetterDraftPayload): Promise<WorkerLetter> {
  return request(`/letters/${encodeURIComponent(letterCode)}`, { method: 'PUT', body: payload })
}

export function sealLetter(letterCode: string, payload: LetterDraftPayload): Promise<WorkerLetter> {
  return request(`/letters/${encodeURIComponent(letterCode)}/seal`, { method: 'POST', body: payload })
}

export async function listPublicLetters(): Promise<PublicLetterSummary[]> {
  const items = await request<Array<Pick<WorkerLetter, 'letterCode' | 'hasPassword' | 'sealedAt' | 'envelopeDesign' | 'finish' | 'decoration'> & {
    title: string | null
    sender: string | null
    excerpt: string | null
  }>>('/public')
  return items.map(item => ({
    letterCode: item.letterCode,
    envelopeDesign: item.envelopeDesign,
    finish: item.finish,
    decoration: item.decoration,
    isEncrypted: item.hasPassword,
    recipient: item.title || (item.decoration?.language === 'en' ? 'Reader' : '收信人'),
    sender: item.sender || (item.decoration?.language === 'en' ? 'Anonymous' : '佚名'),
    sealedAt: item.sealedAt ?? '',
    preview: item.excerpt,
  }))
}

// ============================================================
// 独立样信目录

// ============================================================

/** 演示加密信件的密钥（仅用于脚手架验证本地解密流程） */
export const DEMO_KEYS: Record<string, string> = {
  R3V8HN5T2B: 'gallery-2026',
  T6N3ZC8P5H: 'silver-foil-7',
}

interface PlainLetterInput {
  letterCode: string
  recipient: string
  sender: string
  date: string
  sealedAt: string
  isPublic: boolean
  body: string
}

function buildPlainLetter(input: PlainLetterInput): LetterRecord {
  const content: LetterContent = {
    recipient: input.recipient,
    body: input.body,
    signature: input.sender,
    date: input.date,
  }
  return {
    letterCode: input.letterCode,
    status: 'sealed',
    isPublic: input.isPublic,
    isEncrypted: false,
    recipient: input.recipient,
    sender: input.sender,
    content: JSON.stringify(content),
    createdAt: input.sealedAt,
    updatedAt: input.sealedAt,
    sealedAt: input.sealedAt,
  }
}

function buildEncryptedLetter(input: {
  letterCode: string
  recipient: string
  sender: string
  sealedAt: string
  isPublic: boolean
  content: string
}): LetterRecord {
  return {
    letterCode: input.letterCode,
    status: 'sealed',
    isPublic: input.isPublic,
    isEncrypted: true,
    recipient: input.recipient,
    sender: input.sender,
    content: input.content,
    createdAt: input.sealedAt,
    updatedAt: input.sealedAt,
    sealedAt: input.sealedAt,
  }
}

export const DEMO_LETTERS: LetterRecord[] = [
  buildPlainLetter({
    letterCode: 'K7M2QX9A4F',
    recipient: '阿澈',
    sender: '林晚',
    date: '2026年11月8日',
    sealedAt: '2026-11-08T10:24:00.000Z',
    isPublic: true,
    body: '见字如面。\n\n今天路过美术馆，看到一幅很安静的蓝灰色画。忽然想起你说过，好的颜色是不需要大声说话的。\n\n把这一刻寄给你。\n\n愿你一切都好。',
  }),
  buildEncryptedLetter({
    letterCode: 'R3V8HN5T2B',
    recipient: '予你',
    sender: '佚名',
    sealedAt: '2026-11-15T14:05:00.000Z',
    isPublic: true,
    content:
      '{"v":1,"alg":"AES-GCM","kdf":"PBKDF2-SHA256","iterations":310000,"salt":"ZLGsi1fgU/TXEqqg/XRElA==","iv":"EzaEsndO/5Fbgb6H","ciphertext":"i8tHmsC+AWQmtJASpQpFXwy8YbivZ/J8A+SbbSb/fKyS625mnatlGR0ZhN+eFrwPdbXTzhrXoBnOt7RggoKExN3xdiFor0IPDflr6wgjuhVbShtkha7LbDfBoXHMVb5q3EAT4Ks1tZhu4AFBvOZGmjiRGBaAUZ9deHBe+ehUa4Wa/UMaCcTyO8RxurCnNr+kX0r2gxkEpRNwdRWCAgJcLBTQCq5lLjhG+RrIS7k2rFujk8O6YwwF7yLtA5BTMD+qkuieYHZeXPn6RzhtriB3wWcKOK1Uczi8FVO0kgXsBu7XbdqGZ6GzOfevRiOEzcgPQS2j1iWVQ25SCtP9y1KllcA="}',
  }),
  buildPlainLetter({
    letterCode: 'B9F4WR2J6D',
    recipient: '小满',
    sender: '周予',
    date: '2026年10月21日',
    sealedAt: '2026-10-21T08:40:00.000Z',
    isPublic: true,
    body: '展信佳。\n\n窗外的银杏开始黄了。你说过秋天要去北方看一次银杏大道，我替你先去看了。\n\n风很轻，落叶落在肩上，像一封没写地址的信。',
  }),
  buildEncryptedLetter({
    letterCode: 'T6N3ZC8P5H',
    recipient: '旧友',
    sender: '鹿鸣',
    sealedAt: '2026-10-02T10:12:00.000Z',
    isPublic: true,
    content:
      '{"v":1,"alg":"AES-GCM","kdf":"PBKDF2-SHA256","iterations":310000,"salt":"W/KHmRVuMgi2GzlLs1bSPw==","iv":"41pabBnqL4kuSTuQ","ciphertext":"YrRxBAu05dZdsJq9uqQ2fzaHgp5pUzmSNY8zdtjily7pmNk8JACFRoMDLWhYYvYI4DE2mlKF0gkFIa43Z2dk0s2EoUn8zUf2t00Y2rvKAF6AK/4FPidG8rdDkQaEnkmmjRsxYfQNKwH27Py30slfIjTLrOUioFHSOV1iIcEraYZK/f3UdvgDoCpn8J4dOz05D3IF0BaMBUv05V6CSwnyRbubhcF8Aaqm7++p54XkItGibUUeOGb9KrvRtcqIUXHuODD94sVYmEAaLMhJSG84I+uBmZvqP1ZvAkCPIXTmGn6iouiycKbpw74xxgDl6AfU8Jo5/pt1dZ+NzLH4TcNiY72zu2mDXPpVb5zVtofXRrjZUG2M2bcxv1e/vg=="}',
  }),
  buildPlainLetter({
    letterCode: 'H2X9DM4K8C',
    recipient: '远方的你',
    sender: '苏木',
    date: '2026年9月30日',
    sealedAt: '2026-09-30T09:00:00.000Z',
    isPublic: true,
    body: '远方的你：\n\n这里刚刚下过一场雨，空气里有潮湿的松木味。\n\n想把这场雨分一半寄给你。',
  }),
  buildPlainLetter({
    letterCode: 'M5Q7YV3E9N',
    recipient: '自己',
    sender: '晚舟',
    date: '2026年12月1日',
    sealedAt: '2026-12-01T12:30:00.000Z',
    isPublic: true,
    body: '写给一年后的自己：\n\n希望你依然在写东西，依然对世界保持一点不合时宜的认真。\n\n慢慢地走，也没关系。',
  }),
  buildPlainLetter({
    letterCode: 'P8L4SK6U2W',
    recipient: '某位读者',
    sender: '顾青',
    date: '2026年12月10日',
    sealedAt: '2026-12-10T11:20:00.000Z',
    isPublic: false,
    body: '这封信没有出现在公共信箱里，只凭信封编号才能找到。\n\n有些话不必被很多人看见，被刚好的人读到就够了。',
  }),
]

/** 在演示样张中按编号查找（不区分大小写，允许连字符） */
export function findDemoLetter(rawCode: string): LetterRecord | undefined {
  const code = normalizeLetterCode(rawCode)
  return DEMO_LETTERS.find((letter) => letter.letterCode === code)
}

function makePreview(letter: LetterRecord): string | null {
  if (letter.isEncrypted) return null
  try {
    const parsed = JSON.parse(letter.content) as { body?: unknown }
    if (typeof parsed.body !== 'string') return null
    return (
      parsed.body
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 2)
        .join('\n') || null
    )
  } catch {
    return null
  }
}

/** 公共信箱演示列表：只包含已封缄且 isPublic 的信，按封缄时间倒序 */
export function listDemoPublicLetters(): PublicLetterSummary[] {
  return DEMO_LETTERS.filter((letter) => letter.status === 'sealed' && letter.isPublic)
    .slice()
    .sort((a, b) => (b.sealedAt ?? '').localeCompare(a.sealedAt ?? ''))
    .map((letter) => ({
      letterCode: letter.letterCode,
      recipient: letter.recipient,
      sender: letter.sender,
      sealedAt: letter.sealedAt ?? letter.createdAt,
      isEncrypted: letter.isEncrypted,
      preview: makePreview(letter),
    }))
}
