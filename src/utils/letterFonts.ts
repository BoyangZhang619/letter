import '@fontsource/unifrakturmaguntia/latin-400.css'
import '@fontsource/great-vibes/latin-400.css'
import '@fontsource/cormorant-garamond/latin-400.css'
import '@fontsource/cinzel/latin-400.css'
import '@fontsource/crimson-text/latin-400.css'
import '@fontsource/space-mono/latin-400.css'
import '@fontsource/lobster/latin-400.css'
import '@fontsource/zcool-xiaowei'
import '@fontsource/ma-shan-zheng'
import '@fontsource/long-cang'

export const chineseFonts = {
  xiaowei: {name:'站酷小薇体',family:'"ZCOOL XiaoWei","Songti SC",SimSun,serif'},
  brush: {name:'马善政毛笔楷书',family:'"Ma Shan Zheng",KaiTi,serif'},
  long: {name:'龙藏体',family:'"Long Cang",KaiTi,serif'},
  fang: {name:'仿宋',family:'FangSong,STFangsong,SimSun,serif'},
  li: {name:'隶书',family:'LiSu,STLiti,SimSun,serif'},
  round: {name:'圆体',family:'YouYuan,"PingFang SC","Microsoft YaHei",sans-serif'},
  song: {name:'宋体',family:'"Songti SC","Noto Serif CJK SC",SimSun,serif'},
  kai: {name:'楷体',family:'"Kaiti SC",KaiTi,STKaiti,SimSun,serif'},
  hei: {name:'黑体',family:'"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'},
}
export const englishFonts = {
  gothic: {name:'UnifrakturMaguntia · 哥特',family:'"UnifrakturMaguntia"'},
  script: {name:'Great Vibes · 花式手写',family:'"Great Vibes"'},
  cormorant: {name:'Cormorant Garamond',family:'"Cormorant Garamond"'},
  cinzel: {name:'Cinzel · 罗马碑铭',family:'Cinzel'},
  crimson: {name:'Crimson Text',family:'"Crimson Text"'},
  space: {name:'Space Mono',family:'"Space Mono"'},
  lobster: {name:'Lobster · 连笔',family:'Lobster'},
  palatino: {name:'Palatino',family:'"Palatino Linotype",Palatino'},
  book: {name:'Georgia',family:'Georgia,"Times New Roman"'},
  sans: {name:'Arial',family:'Arial,Helvetica'},
  mono: {name:'Courier',family:'"Courier New",Consolas'},
}
export function fontStyle(zh?:string,en?:string) {
  const chinese=Object.hasOwn(chineseFonts,zh ?? '') ? chineseFonts[zh as keyof typeof chineseFonts] : chineseFonts.song
  const english=Object.hasOwn(englishFonts,en ?? '') ? englishFonts[en as keyof typeof englishFonts] : englishFonts.book
  return {'--letter-font':english.family+','+chinese.family}
}
