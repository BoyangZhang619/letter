import { getEnvelopeDesign, getFinish, type EnvelopeDecoration } from '@/types/envelope'
import grain from '@/assets/paper-grain.png'
import filigree from '@/assets/ornaments/filigree.png'
import rosette from '@/assets/engraved-rosette.png'
import stars from '@/assets/ornaments/stars.png'
import waves from '@/assets/ornaments/waves.png'
import botanical from '@/assets/ornaments/botanical.png'
import deco from '@/assets/ornaments/deco.png'

import ginkgo from '@/assets/ornaments/ginkgo.png'
import lattice from '@/assets/ornaments/lattice.png'
import plum from '@/assets/ornaments/plum.png'
import compass from '@/assets/ornaments/compass.png'

const motifs = { rosette, stars, waves, botanical, deco, ginkgo, lattice, plum, compass }
const images = new Map<string, Promise<HTMLImageElement>>()
function image(src:string) {
  let result = images.get(src)
  if (!result) {
    const img = new Image()
    img.src = src
    result = img.decode().then(() => img)
    images.set(src, result)
  }
  return result
}
function tint(img: HTMLImageElement, ink:string) {
  const plate = document.createElement('canvas')
  plate.width = img.width
  plate.height = img.height
  const ctx = plate.getContext('2d')!
  ctx.drawImage(img,0,0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = ink
  ctx.fillRect(0,0,plate.width,plate.height)
  return plate
}

export async function drawEnvelope(d:ReturnType<typeof getEnvelopeDesign>, finish:string|undefined, decoration:EnvelopeDecoration|undefined, seal:SVGElement,
  recipient:string, sender:string, date:string) {
  const [paper, corner, motif] = await Promise.all([grain,filigree,motifs[decoration?.motif ?? d.motif]].map(image))
  const sheet = document.createElement('canvas')
  sheet.width = 1080
  sheet.height = 720
  const c = sheet.getContext('2d')!
  c.fillStyle=d.paper
  c.fillRect(0,0,1080,720)
  c.strokeStyle=d.line
  c.lineWidth=3
  c.strokeRect(4,4,1072,712)
  c.strokeRect(22,22,1036,676)
  c.setLineDash(finish==='lace' ? [3,6] : [])
  c.strokeRect(34,34,1012,652)
  c.setLineDash([])
  const ornament=tint(motif,decoration?.motifColor ?? d.accent)
  c.globalAlpha=.3
  c.drawImage(ornament,-130,390,450,450)
  c.drawImage(ornament,798,300,420,420)
  c.globalAlpha=1
  c.fillStyle=d.soft
  c.beginPath()
  c.moveTo(4,4); c.lineTo(1076,4); c.lineTo(540,378); c.closePath(); c.fill(); c.stroke()
  c.beginPath(); c.moveTo(52,21); c.lineTo(540,353); c.lineTo(1028,21); c.stroke()
  const size=finish==='gilt' ? 256 : 176
  const engraving=tint(corner,d.accent)
  for(const [x,y,angle] of [[26,26,0],[1054,26,90],[1054,694,180],[26,694,270]]) {
    c.save(); c.translate(x,y); c.rotate(angle*Math.PI/180); c.globalAlpha=.62
    c.drawImage(engraving,0,0,size,size); c.restore()
  }
  c.fillStyle=c.createPattern(paper,'repeat')!
  c.fillRect(0,0,1080,720)
  const stamp=seal.cloneNode(true) as SVGElement
  stamp.setAttribute('width','200'); stamp.setAttribute('height','200')
  stamp.setAttribute('color', getFinish(finish).foil)
  const img=new Image()
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(stamp))
  await img.decode()
  c.drawImage(img,440,256,200,200)
  c.fillStyle=d.ink
  c.font='46px Georgia, "Songti SC", SimSun, serif'
  c.fillText(recipient,125,542,660)
  c.font='25px Georgia, "Songti SC", SimSun, serif'
  c.fillText(sender,125,600,630)
  c.save(); c.translate(860,570); c.rotate(-.06); c.strokeStyle=d.accent; c.fillStyle=d.accent
  c.strokeRect(-104,-38,208,76); c.lineWidth=1; c.strokeRect(-98,-32,196,64)
  c.textAlign='center'; c.font='22px monospace'; c.fillText(date,0,-2)
  c.font='14px Georgia,serif'; c.fillText('SEALED LETTER',0,21); c.restore()
  return sheet
}

export function downloadBlob(blob:Blob,name:string) {
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob); a.download=name
  document.body.append(a); a.click(); a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
