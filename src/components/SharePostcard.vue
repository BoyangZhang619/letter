<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import cornerPrint from '@/assets/ornaments/filigree.png'
import grain from '@/assets/paper-grain.png'
import { getEnvelopeDesign, getFinish } from '@/types/envelope'
import { formatDotDate } from '@/utils/format'
import { downloadBlob } from '@/utils/envelopePrint'

const props = defineProps<{ code: string; sealedAt: string | null; design?: string; finish?: string; english?: boolean }>()
const router = useRouter()
const busy = ref(false)
const error = ref('')
const editor = ref<HTMLDialogElement>()
const quotes = [
  { text: '海上生明月，天涯共此时。', source: '张九龄《望月怀远》' },
  { text: '江南无所有，聊赠一枝春。', source: '陆凯《赠范晔诗》' },
  { text: '何当共剪西窗烛，却话巴山夜雨时。', source: '李商隐《夜雨寄北》' },
  { text: '但愿人长久，千里共婵娟。', source: '苏轼《水调歌头》' },
]
const selected = ref(0)
const custom = ref('')
const song = '"ZCOOL XiaoWei","Songti SC",SimSun,serif'

function wrapLine(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const segments = new Intl.Segmenter('zh', { granularity:'grapheme' }).segment(text)
  const rows: string[] = []
  let row = ''
  for (const { segment } of segments) {
    if (row && ctx.measureText(row + segment).width > width && !'，。！？、；：）』」'.includes(segment)) {
      rows.push(row)
      row = ''
    }
    row += segment
  }
  if (row) rows.push(row)
  return rows
}

async function download() {
  if (busy.value) return
  const quote = selected.value === -1 ? { text: custom.value.trim(), source: '' } : quotes[selected.value]!
  if (!quote.text) { error.value = '请写下一句题字。'; return }
  busy.value = true
  error.value = ''
  try {
    const href = router.resolve({ name: 'inbox', params: { letterCode: props.code } }).href
    const url = new URL(href, window.location.origin)
    const { default: qrcode } = await import('qrcode-generator')
    const qr = qrcode(0, 'M')
    qr.addData(url.href, 'Byte')
    qr.make()

    const [corner, texture] = await Promise.all([cornerPrint, grain].map(async src => {
      const image = new Image()
      image.src = src
      await image.decode()
      return image
    }))
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 720
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error()
    const design = getEnvelopeDesign(props.design)
    ctx.fillStyle = design.paper
    ctx.fillRect(0, 0, 1080, 720)
    const texturePattern = ctx.createPattern(texture, 'repeat')
    if (texturePattern) {
      ctx.fillStyle = texturePattern
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    const engraving = document.createElement('canvas')
    engraving.width = corner.width
    engraving.height = corner.height
    const plate = engraving.getContext('2d')!
    plate.drawImage(corner, 0, 0)
    plate.globalCompositeOperation = 'source-in'
    plate.fillStyle = design.accent
    plate.fillRect(0, 0, engraving.width, engraving.height)
    const cornerSize = props.finish === 'gilt' ? 118 : 90
    for (const [x,y,angle] of [[32,32,0],[1048,32,90],[1048,688,180],[32,688,270]]) {
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(angle * Math.PI / 180)
      ctx.globalAlpha = .7
      ctx.drawImage(engraving, 0, 0, cornerSize, cornerSize)
      ctx.restore()
    }
    ctx.strokeStyle = design.line
    ctx.setLineDash(props.finish === 'lace' ? [2,4] : [])
    ctx.strokeRect(18.5,18.5,1043,683)
    ctx.setLineDash([])
    ctx.strokeRect(25.5, 25.5, 1029, 669)
    ctx.strokeRect(32.5, 32.5, 1015, 655)
    await document.fonts.load('48px "ZCOOL XiaoWei"', quote.text)
    ctx.strokeRect(63.5, 125.5, 571, 401)
    ctx.strokeRect(73.5, 135.5, 551, 381)
    ctx.save()
    ctx.fillStyle = design.ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let fontSize = 52
    ctx.font = fontSize + 'px ' + song
    let lines = wrapLine(ctx,quote.text,460)
    while (lines.length * fontSize * 1.45 > 284 && fontSize > 20) {
      fontSize -= 2
      ctx.font = fontSize + 'px ' + song
      lines = wrapLine(ctx,quote.text,460)
    }
    lines.forEach((line,index) => ctx.fillText(line,349,309 + (index - (lines.length-1)/2)*fontSize*1.45, 476))
    if (quote.source) {
      ctx.font = '22px ' + song
      ctx.fillStyle = design.accent
      ctx.fillText(quote.source,349,476,476)
    }
    ctx.restore()
    ctx.fillStyle = design.accent
    ctx.font = 'bold 40px "Songti SC", SimSun, serif'
    ctx.fillText('信 笺', 108, 90)
    ctx.font = '20px serif'
    ctx.fillText(design.name + ' · ' + getFinish(props.finish).label, 240, 87)
    ctx.fillStyle = design.ink
    ctx.font = '26px "Songti SC", SimSun, serif'
    ctx.fillText(props.english ? 'Scan to open' : '扫码拆信', 720, 135)
    const count = qr.getModuleCount()
    const quiet = 6
    const cell = Math.floor(324 / (count + quiet * 2))
    if (cell < 1) throw new Error()
    const size = (count + quiet * 2) * cell
    const left = Math.round(841 - size / 2)
    const top = Math.round(320 - size / 2)
    const darkPaper = design.id === 'nocturne' || design.id === 'garnet'
    ctx.strokeStyle = design.accent
    ctx.strokeRect(left - 8.5, top - 8.5, size + 17, size + 17)
    ctx.strokeRect(left - 4.5, top - 4.5, size + 9, size + 9)
    ctx.fillStyle = darkPaper ? design.ink : design.paper
    ctx.fillRect(left, top, size, size)
    ctx.fillStyle = darkPaper ? design.paper : design.ink
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) ctx.fillRect(left + (col + quiet) * cell, top + (row + quiet) * cell, cell, cell)
      }
    }
    ctx.fillStyle = design.ink
    ctx.font = '26px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(props.code, 841, 508)
    ctx.textAlign = 'left'
    ctx.fillRect(64, 568, 952, 1)
    ctx.font = '22px "Songti SC", SimSun, serif'
    ctx.fillText(url.host, 64, 624, 590)
    if (props.sealedAt) {
      ctx.textAlign = 'right'
      ctx.fillText((props.english ? 'Sealed ' : '封缄于 ') + formatDotDate(props.sealedAt), 1016, 624)
    }
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(value => value ? resolve(value) : reject(new Error()), 'image/png'))
    downloadBlob(blob, '明信片-' + props.code + '.png')
    editor.value?.close()
  } catch {
    error.value = '图片生成失败，请重试。'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <aside class="postcard">
    <button class="btn btn--ghost" type="button" @click="error=''; editor?.showModal()">导出二维码明信片</button>
    <Teleport to="body">
      <dialog ref="editor" class="postcard-editor" aria-labelledby="postcard-title">
        <h2 id="postcard-title">明信片题字</h2>
        <form @submit.prevent="download">
          <label>选择诗句<select v-model="selected" aria-label="选择诗句">
            <option v-for="(quote,index) in quotes" :key="quote.text" :value="index">{{ quote.text }}</option>
            <option :value="-1">自写一句</option>
          </select></label>
          <label v-if="selected === -1">题字<input v-model="custom" maxlength="96" required aria-label="题字" /></label>
          <blockquote>{{ selected === -1 ? custom : quotes[selected]?.text }}</blockquote>
          <p v-if="error" role="alert">{{ error }}</p>
          <footer><button class="btn btn--ghost" type="button" @click="editor?.close()">返回</button>
            <button class="btn btn--primary" :disabled="busy">{{ busy ? '正在绘制…' : '保存明信片 PNG' }}</button></footer>
        </form>
      </dialog>
    </Teleport>
  </aside>
</template>

<style scoped>
.postcard {
  width: fit-content;
  margin: 2rem auto 0;
  padding: 0.85rem 1.5rem 0;
  text-align: center;
  border-top: 3px double var(--foil-highlight);
}
.postcard p { color: var(--danger); margin-top: 0.5rem; }
.postcard-editor { width:min(30rem,calc(100% - 2rem)); max-height:calc(100dvh - 2rem); margin:auto; padding:1.5rem; background:var(--bg-paper) url('../assets/paper-grain.png'); color:var(--ink-primary); border:3px double var(--foil-highlight); }
.postcard-editor::backdrop { background:#272e2580; }
.postcard-editor form,.postcard-editor label { display:grid; gap:.7rem; min-width:0; }
.postcard-editor form { margin-top:1rem; }
.postcard-editor :is(input,select) { min-width:0; width:100%; padding:.65rem; border:1px solid var(--border-crease); border-bottom:3px double var(--foil-highlight); border-radius:0; font:1rem var(--font-display); background:var(--bg-paper-soft) url('../assets/paper-grain.png'); }
.postcard-editor blockquote { padding:1rem; border-block:1px solid var(--border-crease); font:1.15rem/1.8 "ZCOOL XiaoWei",SimSun,serif; overflow-wrap:anywhere; }
.postcard-editor footer { display:flex; gap:.5rem; justify-content:flex-end; }
</style>
