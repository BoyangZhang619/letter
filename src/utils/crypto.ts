import type { CipherPayload } from '@/types/letter'

/**
 * 零知识本地加解密（Web Crypto API / SubtleCrypto）。
 *
 * 边界约定：
 * - 仅在浏览器端加密与解密；密钥既不上传，也不写入 localStorage / sessionStorage / URL。
 * - 算法：PBKDF2-SHA256 派生 256 位 AES-GCM 密钥；每次加密随机生成 16 字节盐与 12 字节 IV。
 * - 认证失败（密钥不对或密文被篡改）统一抛出 DECRYPT_FAILED，不泄露内部细节。
 * - WebCrypto 需要安全上下文（https 或 localhost）。
 *
 * TODO(crypto): 在 TODO.md「AES-GCM 边界处理」中继续完善异常文案、导入旧版本迭代次数兼容与测试。
 */

export const PBKDF2_ITERATIONS = 310_000
const MIN_ITERATIONS = 10_000
const MAX_ITERATIONS = 2_000_000
const SALT_BYTES = 16
const IV_BYTES = 12
const KEY_LENGTH = 256

const encoder = new TextEncoder()
const decoder = new TextDecoder()

type Bytes = Uint8Array<ArrayBuffer>

export type CryptoErrorCode = 'EMPTY_KEY' | 'MALFORMED' | 'DECRYPT_FAILED'

export class CryptoError extends Error {
  readonly code: CryptoErrorCode

  constructor(code: CryptoErrorCode, message: string) {
    super(message)
    this.name = 'CryptoError'
    this.code = code
  }
}

// ---------- base64 <-> 字节 ----------

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!)
  }
  return btoa(binary)
}

function base64ToBytes(value: string): Bytes {
  let binary: string
  try {
    binary = atob(value)
  } catch {
    throw new CryptoError('MALFORMED', '密文格式已损坏，无法读取。')
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

// ---------- 密钥派生 ----------

async function deriveKey(secret: string, salt: Bytes, iterations: number): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(secret), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt'],
  )
}

// ---------- 结构校验 ----------

export function isCipherPayload(value: unknown): value is CipherPayload {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    v.v === 1 &&
    v.alg === 'AES-GCM' &&
    v.kdf === 'PBKDF2-SHA256' &&
    typeof v.iterations === 'number' &&
    Number.isInteger(v.iterations) &&
    v.iterations >= MIN_ITERATIONS &&
    v.iterations <= MAX_ITERATIONS &&
    typeof v.salt === 'string' &&
    v.salt.length > 0 &&
    typeof v.iv === 'string' &&
    v.iv.length > 0 &&
    typeof v.ciphertext === 'string' &&
    v.ciphertext.length > 0
  )
}

/** 解析 content 字段中的密文信封 JSON；不合法返回 null */
export function parseCipherPayload(raw: string): CipherPayload | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    return isCipherPayload(parsed) ? parsed : null
  } catch {
    return null
  }
}

// ---------- 对外接口 ----------

/**
 * 用密钥加密一段明文，返回可直接 JSON 序列化的密文信封。
 * 示例：const payload = await encryptText(JSON.stringify(content), key)
 */
export async function encryptText(plainText: string, key: string): Promise<CipherPayload> {
  if (!key) {
    throw new CryptoError('EMPTY_KEY', '加密密钥不能为空。')
  }

  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const cryptoKey = await deriveKey(key, salt, PBKDF2_ITERATIONS)
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    encoder.encode(plainText),
  )

  return {
    v: 1,
    alg: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipher)),
  }
}

/**
 * 用密钥在本地解密密文信封，返回原始明文字符串。
 * 密钥不对或密文被篡改时抛出 CryptoError('DECRYPT_FAILED')。
 */
export async function decryptText(payload: CipherPayload, key: string): Promise<string> {
  if (!key) {
    throw new CryptoError('EMPTY_KEY', '请输入解密密钥。')
  }
  if (!isCipherPayload(payload)) {
    throw new CryptoError('MALFORMED', '密文结构不完整或已损坏。')
  }

  try {
    const salt = base64ToBytes(payload.salt)
    const iv = base64ToBytes(payload.iv)
    const ciphertext = base64ToBytes(payload.ciphertext)
    const cryptoKey = await deriveKey(key, salt, payload.iterations)
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, cryptoKey, ciphertext)
    return decoder.decode(plain)
  } catch (error) {
    if (error instanceof CryptoError) throw error
    throw new CryptoError('DECRYPT_FAILED', '密钥不正确，无法解密这封信。')
  }
}
