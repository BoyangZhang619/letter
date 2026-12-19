const dateTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

const timeFormatter = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

function toDate(iso: string | null | undefined): Date | null {
  if (!iso) return null
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : date
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/** 例如：2026年11月8日 18:24 */
export function formatDateTime(iso: string | null | undefined): string {
  const date = toDate(iso)
  return date ? dateTimeFormatter.format(date) : ''
}

/** 例如：2026.11.08（邮戳与卡片日期） */
export function formatDotDate(iso: string | null | undefined): string {
  const date = toDate(iso)
  if (!date) return ''
  return `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())}`
}

/** 例如：2026年11月8日 */
export function formatDate(iso: string | null | undefined): string {
  const date = toDate(iso)
  return date ? dateFormatter.format(date) : ''
}

/** 例如：18:24 */
export function formatTime(iso: string | null | undefined): string {
  const date = toDate(iso)
  return date ? timeFormatter.format(date) : ''
}

/** 今天的中文日期，例如：2026年12月19日 */
export function formatToday(): string {
  return dateFormatter.format(new Date())
}

/** 把任意错误转成可展示的中文文案 */
export function errorMessage(error: unknown, fallback = '出了点小状况，请稍后再试。'): string {
  if (error instanceof Error && error.message) return error.message
  return fallback
}
