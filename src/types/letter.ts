import type { EnvelopeDecoration, EnvelopeDesign, EnvelopeFinish } from './envelope'

/** 草稿 / 已封缄 */
export type LetterStatus = 'draft' | 'sealed'

export type LetterFormat = 'plain' | 'markdown'

/** 旧信件未指定格式时按纯文本展示 */
export interface LetterContent {
  recipient: string
  body: string
  fontZh?: string
  fontEn?: string
  format?: LetterFormat
  signature: string
  date: string
}

/**
 * AES-GCM 密文信封。
 * isEncrypted 为 true 时，信件的 content 字段保存本结构的 JSON 字符串；
 * 密钥与明文永远不离开浏览器。
 */
export interface CipherPayload {
  v: 1
  alg: 'AES-GCM'
  kdf: 'PBKDF2-SHA256'
  iterations: number
  /** base64：16 字节随机盐 */
  salt: string
  /** base64：12 字节随机 IV */
  iv: string
  /** base64：AES-GCM 密文（含 16 字节认证标签） */
  ciphertext: string
}

/** Pinia 本地持久化的草稿（密钥不包含在内，永不落盘） */
export interface LetterDraft {
  decoration?: EnvelopeDecoration
  finish?: EnvelopeFinish
  envelopeDesign?: EnvelopeDesign
  letterCode: string
  recipient: string
  body: string
  fontZh?: string
  fontEn?: string
  format?: LetterFormat
  signature: string
  date: string
  isPublic: boolean
  isEncrypted: boolean
  status: LetterStatus
  createdAt: string
  updatedAt: string
}

/** 服务端 / 演示样张中的一封信（Worker 联调契约） */
export interface LetterRecord {
  decoration?: EnvelopeDecoration
  finish?: EnvelopeFinish
  envelopeDesign?: EnvelopeDesign
  letterCode: string
  status: LetterStatus
  /** 仅控制是否出现在 /public，不影响 /inbox/:letterCode 访问 */
  isPublic: boolean
  isEncrypted: boolean
  /** 收信人（信封正面可见，不属于密文） */
  recipient: string
  /** 寄信人署名（信封正面可见） */
  sender: string
  /** 未加密：LetterContent 的 JSON；已加密：CipherPayload 的 JSON */
  content: string
  createdAt: string
  updatedAt: string
  sealedAt: string | null
}

/** 公共信箱列表项：加密信不返回预览 */
export interface PublicLetterSummary {
  decoration?: EnvelopeDecoration
  finish?: EnvelopeFinish
  envelopeDesign?: EnvelopeDesign
  letterCode: string
  recipient: string
  sender: string
  sealedAt: string
  isEncrypted: boolean
  /** 仅明文公开信返回正文前两行预览；加密信固定为 null */
  preview: string | null
}

/** 暂存 / 封缄时提交给 Worker 的载荷 */
export interface LetterDraftPayload {
  decoration?: EnvelopeDecoration
  finish?: EnvelopeFinish
  envelopeDesign?: EnvelopeDesign
  isPublic: boolean
  hasPassword: boolean
  content: string
}
