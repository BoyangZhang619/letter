export const ENVELOPE_DESIGNS = [
  { id: 'vermilion', name: '朱印素笺', detail: '米白棉纸 · 朱砂团花', motif: 'rosette', paper: '#f7f0df', ink: '#463e32', accent: '#934733', line: '#c8b498', soft: '#efe3cc' },
  { id: 'herbarium', name: '苔色花笺', detail: '鼠尾草绿 · 植物压印', motif: 'botanical', paper: '#e7ecdf', ink: '#2d463a', accent: '#486a4e', line: '#a3b29b', soft: '#dce4d2' },
  { id: 'nocturne', name: '星河夜邮', detail: '午夜靛蓝 · 黄铜星轨', motif: 'stars', paper: '#253748', ink: '#f2e8cd', accent: '#cdb16d', line: '#8d8b78', soft: '#304658' },
  { id: 'tide', name: '青海回澜', detail: '雾蓝纤纸 · 海浪纹章', motif: 'waves', paper: '#e4edf0', ink: '#2b4a5c', accent: '#416c83', line: '#98b4c0', soft: '#d5e3e8' },
  { id: 'rosewood', name: '蔷薇旧梦', detail: '灰粉书纸 · 枝叶角花', motif: 'botanical', paper: '#f0e2df', ink: '#5c3c41', accent: '#975c68', line: '#c5a0a6', soft: '#e6d3cf' },
  { id: 'garnet', name: '绛红藏书', detail: '酒红布纹 · 装帧几何', motif: 'deco', paper: '#562e3c', ink: '#f6ead2', accent: '#d9ba80', line: '#ac8a71', soft: '#66394a' },
] as const

export type EnvelopeDesign = typeof ENVELOPE_DESIGNS[number]['id']

export function isEnvelopeDesign(value: unknown): value is EnvelopeDesign {
  return ENVELOPE_DESIGNS.some(design => design.id === value)
}

export function getEnvelopeDesign(value?: string) {
  return ENVELOPE_DESIGNS.find(design => design.id === value) ?? ENVELOPE_DESIGNS[0]
}

export function envelopeVariables(value?: string) {
  const design = getEnvelopeDesign(value)
  return {
    '--bg-paper': design.paper,
    '--bg-paper-soft': design.soft,
    '--ink-primary': design.ink,
    '--ink-secondary': design.ink,
    '--accent-seal': design.accent,
    '--on-accent': design.paper,
    '--accent-seal-soft': design.soft,
    '--accent-seal-strong': design.accent,
    '--border-crease': design.line,
    '--foil-highlight': design.line,
    '--foil-soft': design.line,
    '--foil-bright': design.soft,
    '--foil-rule': design.line,
  }
}

export const FINISHES = [
  { id: 'classic', label: '双线压印', wax: '#904535', foil: '#f6d5aa' },
  { id: 'gilt', label: '鎏金角花', wax: '#736038', foil: '#fff0bd' },
  { id: 'lace', label: '青铜蕾丝', wax: '#33574e', foil: '#e0edcc' },
] as const
export type EnvelopeFinish = typeof FINISHES[number]['id']
export function isEnvelopeFinish(value: unknown): value is EnvelopeFinish {
  return FINISHES.some(item => item.id === value)
}
export function getFinish(value?: string) {
  return FINISHES.find(item => item.id === value) ?? FINISHES[0]
}

export const MOTIFS = { rosette:'团花', botanical:'枝叶', stars:'星轨', waves:'海浪', deco:'几何角花', ginkgo:'银杏扇叶', lattice:'菱花窗格', plum:'折枝梅影', compass:'航海罗盘' } as const
export const SEALS = { wheat:'麦穗', serpent:'盘蛇' } as const
export type EnvelopeDecoration = {
  language?: 'zh' | 'en'
  motif?: keyof typeof MOTIFS
  seal?: keyof typeof SEALS
  motifColor?: string
  waxColor?: string
}

export function readDecoration(raw: unknown): EnvelopeDecoration | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const { language, motif, seal, motifColor, waxColor } = raw as Record<string, unknown>
  if (language !== undefined && language !== 'en' && language !== 'zh') return null
  if (motif !== undefined && (typeof motif !== 'string' || !Object.hasOwn(MOTIFS, motif))) return null
  if (seal !== undefined && (typeof seal !== 'string' || !Object.hasOwn(SEALS, seal))) return null
  for (const color of [motifColor, waxColor]) {
    if (color === undefined) continue
    if (typeof color !== 'string' || !/^#[0-9a-f]{8}$/i.test(color)) return null
  }
  return {
    ...(language === 'en' ? {language} : {}),
    ...(motif !== undefined ? { motif: motif as keyof typeof MOTIFS } : {}),
    ...(seal !== undefined ? { seal: seal as keyof typeof SEALS } : {}),
    ...(motifColor !== undefined ? { motifColor: (motifColor as string).toLowerCase() } : {}),
    ...(waxColor !== undefined ? { waxColor: (waxColor as string).toLowerCase() } : {}),
  }
}
