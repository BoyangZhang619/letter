<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import riverPrint from '@/assets/river-print.webp'
import cornerPrint from '@/assets/ornaments/filigree.png'
import grain from '@/assets/paper-grain.png'
import { getEnvelopeDesign, getFinish } from '@/types/envelope'
import { formatDotDate } from '@/utils/format'

const props = defineProps<{ code: string; sealedAt: string | null; design?: string; finish?: string }>()
const router = useRouter()
const busy = ref(false)
const error = ref('')

async function download() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const href = router.resolve({ name: 'inbox', params: { letterCode: props.code } }).href
    const url = new URL(href, window.location.origin)
    const { default: qrcode } = await import('qrcode-generator')
    const qr = qrcode(0, 'M')
    qr.addData(url.href, 'Byte')
    qr.make()

    const [art, corner, texture] = await Promise.all([riverPrint, cornerPrint, grain].map(async src => {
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
    ctx.drawImage(art, 0, 0, art.width, art.height, 64, 126, 570, 400)
    ctx.strokeRect(63.5, 125.5, 571, 401)
    ctx.fillStyle = design.accent
    ctx.font = 'bold 40px "Songti SC", SimSun, serif'
    ctx.fillText('信 笺', 108, 90)
    ctx.font = '20px serif'
    ctx.fillText(design.name + ' · ' + getFinish(props.finish).label, 240, 87)
    ctx.fillStyle = design.ink
    ctx.font = '26px "Songti SC", SimSun, serif'
    ctx.fillText('扫码拆信', 720, 135)
    const count = qr.getModuleCount()
    const cell = Math.floor(300 / (count + 8))
    if (cell < 1) throw new Error()
    const size = (count + 8) * cell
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
        if (qr.isDark(row, col)) ctx.fillRect(left + (col + 4) * cell, top + (row + 4) * cell, cell, cell)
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
      ctx.fillText('封缄于 ' + formatDotDate(props.sealedAt), 1016, 624)
    }
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(value => value ? resolve(value) : reject(new Error()), 'image/png'))
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = '信笺-' + props.code + '.png'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  } catch {
    error.value = '图片生成失败，请重试。'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <aside class="postcard">
    <button class="btn btn--ghost" type="button" :disabled="busy" @click="download">
      {{ busy ? '正在制作明信片……' : '导出二维码明信片' }}
    </button>
    <p v-if="error" role="alert">{{ error }}</p>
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
</style>
