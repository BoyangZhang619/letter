/**
 * 信封编号（letterCode）工具。
 * 约定：10 位 Crockford Base32（去掉易混淆的 I、L、O、U）。
 * 输入时忽略空白与连字符，不区分大小写，并把 O 归为 0、I/L 归为 1。
 */
export const LETTER_CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const LETTER_CODE_LENGTH = 10

export function normalizeLetterCode(raw: string): string {
  return raw
    .replace(/[\s-]/g, '')
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
}

export function isValidLetterCode(raw: string): boolean {
  const code = normalizeLetterCode(raw)
  if (code.length !== LETTER_CODE_LENGTH) return false
  return [...code].every((ch) => LETTER_CODE_ALPHABET.includes(ch))
}

/** 生成一个新的信封编号（256 可被 32 整除，取低 5 位无偏） */
export function generateLetterCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(LETTER_CODE_LENGTH))
  let code = ''
  for (let i = 0; i < bytes.length; i++) {
    code += LETTER_CODE_ALPHABET[bytes[i]! & 31]
  }
  return code
}
