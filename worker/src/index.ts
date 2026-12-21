import { readDecoration, type EnvelopeDecoration, isEnvelopeDesign, isEnvelopeFinish, type EnvelopeFinish, type EnvelopeDesign } from '../../src/types/envelope'

/**
 * 信笺 API · Cloudflare Worker
 *
 * 路由与数据约定见 docs/API.md（与 src/api/letters.ts 保持一致）。
 * 密匙与明文不经过这里：设了密匙的信件 content 是浏览器加密后的 CipherEnvelope。
 */

export interface Env {
  DB: D1Database
}

// ---------- 常量 ----------

const LETTER_CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // Crockford Base32
const LETTER_CODE_LENGTH = 10
const LETTER_CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{10}$/
const MAX_CONTENT_BYTES = 64 * 1024
const PUBLIC_LIST_LIMIT = 100
const EXCERPT_LENGTH = 80

// ---------- 类型（与 src/types/letter.ts 对应） ----------

type LetterStatus = 'draft' | 'sealed'

interface LetterRow {
  decoration: string
  finish: EnvelopeFinish
  envelope_design: EnvelopeDesign
  letter_code: string
  status: LetterStatus
  is_public: number
  has_password: number
  content: string
  created_at: string
  updated_at: string
  sealed_at: string | null
}

interface LetterMeta {
  decoration: EnvelopeDecoration
  finish: EnvelopeFinish
  envelopeDesign: EnvelopeDesign
  letterCode: string
  status: LetterStatus
  isPublic: boolean
  hasPassword: boolean
  createdAt: string
  updatedAt: string
  sealedAt: string | null
}

interface LetterRecord extends LetterMeta {
  content: string
}

interface PublicLetterItem extends LetterMeta {
  title: string | null
  excerpt: string | null
  sender: string | null
}

interface DraftInput {
  decoration: string
  finish: EnvelopeFinish
  envelopeDesign: EnvelopeDesign
  isPublic: boolean
  hasPassword: boolean
  content: string
}

// ---------- 响应工具 ----------

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}

function fail(status: number, error: string, message: string): Response {
  return json({ error, message }, status)
}

function toRecord(row: LetterRow): LetterRecord {
  return {
    decoration: JSON.parse(row.decoration),
    finish: row.finish,
    envelopeDesign: row.envelope_design,
    letterCode: row.letter_code,
    status: row.status,
    isPublic: row.is_public === 1,
    hasPassword: row.has_password === 1,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    sealedAt: row.sealed_at,
  }
}

// ---------- 信封编号 ----------

function generateLetterCode(): string {
  const bytes = new Uint8Array(LETTER_CODE_LENGTH)
  crypto.getRandomValues(bytes)
  let code = ''
  for (let i = 0; i < bytes.length; i++) {
    // 256 能被 32 整除，取低 5 位无偏
    code += LETTER_CODE_ALPHABET[bytes[i]! & 31]
  }
  return code
}

function isUniqueConstraintError(error: unknown): boolean {
  return String(error).toUpperCase().includes('UNIQUE')
}

// ---------- 请求校验 ----------

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 校验 content 是否符合对应加密状态的结构；返回错误文案或 null */
function validateContent(content: string, hasPassword: boolean): string | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch {
    return '信件内容不是合法的 JSON。'
  }
  if (!isPlainObject(parsed)) return '信件内容格式有误。'

  if (!hasPassword) {
    if (typeof parsed.title !== 'string' || typeof parsed.body !== 'string') {
      return '明文信件必须包含 title 与 body 字段。'
    }
    return null
  }

  const iterations = parsed.iterations
  const ok =
    parsed.v === 1 &&
    parsed.alg === 'AES-GCM' &&
    parsed.kdf === 'PBKDF2-SHA256' &&
    typeof iterations === 'number' &&
    Number.isInteger(iterations) &&
    iterations >= 10_000 &&
    iterations <= 2_000_000 &&
    typeof parsed.salt === 'string' &&
    parsed.salt.length > 0 &&
    parsed.salt.length <= 128 &&
    typeof parsed.iv === 'string' &&
    parsed.iv.length > 0 &&
    parsed.iv.length <= 128 &&
    typeof parsed.ciphertext === 'string' &&
    parsed.ciphertext.length > 0

  return ok ? null : '密文信封结构有误。'
}

/** 校验暂存 / 封缄请求体；成功返回 DraftInput，失败返回错误文案 */
function parseDraftInput(body: unknown): DraftInput | string {
  if (!isPlainObject(body)) return '请求内容格式有误。'
  const { isPublic, hasPassword, content } = body
  if (typeof isPublic !== 'boolean' || typeof hasPassword !== 'boolean') {
    return 'isPublic 与 hasPassword 必须是布尔值。'
  }
  if (typeof content !== 'string') return 'content 必须是字符串。'
  if (new TextEncoder().encode(content).length > MAX_CONTENT_BYTES) {
    return '这封信太长了，信封里装不下（上限 64 KB）。'
  }
  const contentError = validateContent(content, hasPassword)
  if (contentError) return contentError
  const envelopeDesign = body.envelopeDesign ?? 'vermilion'
  if (!isEnvelopeDesign(envelopeDesign)) return '请选择有效的信封款式。'
  const finish = body.finish ?? 'classic'
  if (!isEnvelopeFinish(finish)) return '请选择有效的封缄工艺。'
  const decoration = readDecoration(body.decoration ?? {})
  if (!decoration) return '请选择有效的装帧颜色和纹样。'
  return { isPublic, hasPassword, content, envelopeDesign, finish, decoration: JSON.stringify(decoration) }
}

// ---------- 各接口 ----------

async function createDraft(env: Env): Promise<Response> {
  const now = new Date().toISOString()
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = generateLetterCode()
    try {
      await env.DB.prepare(
        `INSERT INTO letters (letter_code, status, is_public, has_password, content, created_at, updated_at, sealed_at)
         VALUES (?, 'draft', 0, 0, '', ?, ?, NULL)`,
      )
        .bind(code, now, now)
        .run()
      return json({ letterCode: code }, 201)
    } catch (error) {
      if (isUniqueConstraintError(error)) continue
      throw error
    }
  }
  return fail(500, 'internal_error', '暂时无法生成信封编号，请稍后再试。')
}

async function getLetterRow(env: Env, code: string): Promise<LetterRow | null> {
  return env.DB.prepare('SELECT * FROM letters WHERE letter_code = ?').bind(code).first<LetterRow>()
}

async function getLetter(env: Env, code: string): Promise<Response> {
  const row = await getLetterRow(env, code)
  if (!row) return fail(404, 'not_found', '没有找到这只信封。')
  return json(toRecord(row))
}

async function readDraftInput(request: Request): Promise<DraftInput | Response> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail(400, 'invalid_body', '请求内容不是合法的 JSON。')
  }
  const parsed = parseDraftInput(body)
  if (typeof parsed === 'string') return fail(400, 'invalid_body', parsed)
  return parsed
}

async function updateDraft(env: Env, code: string, request: Request): Promise<Response> {
  const input = await readDraftInput(request)
  if (input instanceof Response) return input

  const row = await getLetterRow(env, code)
  if (!row) return fail(404, 'not_found', '没有找到这只信封。')
  if (row.status === 'sealed') return fail(409, 'already_sealed', '这封信已经封缄，不能再修改了。')

  const now = new Date().toISOString()
  await env.DB.prepare(
    `UPDATE letters
        SET is_public = ?, has_password = ?, content = ?, updated_at = ?, envelope_design = ?, finish = ?, decoration = ?
      WHERE letter_code = ? AND status = 'draft'`,
  )
    .bind(input.isPublic ? 1 : 0, input.hasPassword ? 1 : 0, input.content, now, input.envelopeDesign, input.finish, input.decoration, code)
    .run()

  return json(
    toRecord({
      ...row,
      is_public: input.isPublic ? 1 : 0,
      has_password: input.hasPassword ? 1 : 0,
      content: input.content,
      decoration: input.decoration,
      finish: input.finish,
      envelope_design: input.envelopeDesign,
      updated_at: now,
    }),
  )
}

async function sealLetter(env: Env, code: string, request: Request): Promise<Response> {
  const input = await readDraftInput(request)
  if (input instanceof Response) return input

  const now = new Date().toISOString()
  // Local drafts already have a code. Publish the first sealed version atomically.
  const result = await env.DB.prepare(
    `INSERT INTO letters (letter_code, status, is_public, has_password, content, created_at, updated_at, sealed_at, envelope_design, finish, decoration)
     VALUES (?, 'sealed', ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(letter_code) DO UPDATE SET
       status = 'sealed', is_public = excluded.is_public, has_password = excluded.has_password,
       decoration = excluded.decoration, finish = excluded.finish, envelope_design = excluded.envelope_design, content = excluded.content, updated_at = excluded.updated_at, sealed_at = excluded.sealed_at
     WHERE letters.status = 'draft'`,
  ).bind(code, Number(input.isPublic), Number(input.hasPassword), input.content, now, now, now, input.envelopeDesign, input.finish, input.decoration).run()
  const row = await getLetterRow(env, code)
  if (!row) return fail(500, 'internal_error', '封缄未完成，请重试。')
  if (!result.meta.changes && (row.decoration !== input.decoration || row.finish !== input.finish || row.envelope_design !== input.envelopeDesign || row.content !== input.content ||
      row.is_public !== Number(input.isPublic) || row.has_password !== Number(input.hasPassword))) {
    return fail(409, 'already_sealed', '这个编号已有一封封缄的信，请按编号查看。')
  }
  return json(toRecord(row))
}

function makeExcerpt(body: string): string {
  const flat = body.replace(/\s+/g, ' ').trim()
  return flat.length > EXCERPT_LENGTH ? `${flat.slice(0, EXCERPT_LENGTH)}…` : flat
}

async function listPublic(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    `SELECT * FROM letters
      WHERE status = 'sealed' AND is_public = 1
      ORDER BY sealed_at DESC
      LIMIT ?`,
  )
    .bind(PUBLIC_LIST_LIMIT)
    .all<LetterRow>()

  const items: PublicLetterItem[] = (results ?? []).map((row) => {
    const meta: LetterMeta = {
      decoration: JSON.parse(row.decoration),
      finish: row.finish,
      envelopeDesign: row.envelope_design,
      letterCode: row.letter_code,
      status: row.status,
      isPublic: true,
      hasPassword: row.has_password === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      sealedAt: row.sealed_at,
    }

    // 加密信不暴露标题与摘要
    if (row.has_password === 1) return { ...meta, title: null, excerpt: null, sender: null }

    let sender: string | null = null
    let title: string | null = null
    let excerpt: string | null = null
    try {
      const parsed: unknown = JSON.parse(row.content)
      if (isPlainObject(parsed)) {
        if (typeof parsed.signature === 'string') sender = parsed.signature
        if (typeof parsed.title === 'string') title = parsed.title
        if (typeof parsed.body === 'string') excerpt = makeExcerpt(parsed.body)
      }
    } catch {
      // 内容损坏时保持 null
    }
    return { ...meta, title, excerpt, sender }
  })

  return json(items)
}

// ---------- 路由 ----------

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)
    const method = request.method

    if (pathname === '/api/health') {
      if (method !== 'GET') return fail(405, 'method_not_allowed', '不支持的请求方法。')
      return json({ ok: true, service: 'letter-api' })
    }

    if (pathname === '/api/public') {
      if (method !== 'GET') return fail(405, 'method_not_allowed', '不支持的请求方法。')
      return listPublic(env)
    }

    if (pathname === '/api/letters') {
      if (method !== 'POST') return fail(405, 'method_not_allowed', '不支持的请求方法。')
      return createDraft(env)
    }

    const sealMatch = /^\/api\/letters\/([^/]+)\/seal$/.exec(pathname)
    if (sealMatch) {
      const code = decodeURIComponent(sealMatch[1]!)
      if (!LETTER_CODE_PATTERN.test(code)) return fail(404, 'not_found', '没有找到这只信封。')
      if (method !== 'POST') return fail(405, 'method_not_allowed', '不支持的请求方法。')
      return sealLetter(env, code, request)
    }

    const letterMatch = /^\/api\/letters\/([^/]+)$/.exec(pathname)
    if (letterMatch) {
      const code = decodeURIComponent(letterMatch[1]!)
      if (!LETTER_CODE_PATTERN.test(code)) return fail(404, 'not_found', '没有找到这只信封。')
      if (method === 'GET') return getLetter(env, code)
      if (method === 'PUT') return updateDraft(env, code, request)
      return fail(405, 'method_not_allowed', '不支持的请求方法。')
    }

    return fail(404, 'not_found', '接口不存在。')
  },
} satisfies ExportedHandler<Env>
