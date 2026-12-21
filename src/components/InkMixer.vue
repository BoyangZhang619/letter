<script setup lang="ts">
import { computed, ref, watch } from 'vue'
const props=defineProps<{label:string; fallback:string}>()
const model=defineModel<string>()
const color=computed(()=>model.value?.slice(0,7) ?? props.fallback)
const alpha=computed(()=>model.value?.slice(7) || 'ff')
const hex=ref('')
watch(color, value=>{hex.value=value},{immediate:true})
const inks=[['朱砂','#934733'],['胭脂','#944959'],['松烟','#414443'],['黛青','#415b70'],['苔绿','#53755d'],['旧金','#b79352']]
function setInk(rgb:string) {
  model.value=rgb.toLowerCase()+alpha.value
}
function editHex() {
  const value=hex.value.trim().replace(/^#/, '')
  if (/^[0-9a-f]{6}$/i.test(value)) setInk('#'+value)
  else hex.value=color.value
}
</script>

<template>
  <fieldset class="ink" :style="{'--ink-chip':color}">
    <legend>{{ label }}</legend>
    <div class="swatches">
      <button v-for="[name,rgb] in inks" :key="rgb" type="button" :title="name" :aria-label="label+'：'+name"
        :aria-pressed="color===rgb" :style="{backgroundColor:rgb}" @click="setInk(rgb)"></button>
    </div>
    <div class="mix">
      <label class="hex"><i aria-hidden="true"></i><input v-model="hex" :aria-label="label+' RGB'" spellcheck="false" maxlength="7" @change="editHex" @keydown.enter.prevent="editHex"/></label>
      <label class="fade"><input type="range" min="0" max="255" :aria-label="label+'不透明度'" :value="parseInt(alpha,16)"
        @input="model=color+Number(($event.target as HTMLInputElement).value).toString(16).padStart(2,'0')"/>
        <output>{{ Math.round(parseInt(alpha,16)*100/255) }}%</output></label>
    </div>
  </fieldset>
</template>

<style scoped>
.ink { margin:0; padding:.55rem .65rem .65rem; border:1px solid var(--border-crease); min-width:0; }
legend { padding:0 .3rem; font:.85rem var(--font-display); }
.swatches,.mix,.hex,.fade { display:flex; align-items:center; gap:.4rem; }
.swatches { flex-wrap:wrap; }
.swatches button { width:1.55rem; height:1.55rem; border:2px solid var(--bg-paper); outline:1px solid var(--border-crease); border-radius:50% 45% 47% 44%; }
.swatches button:is(:focus-visible,[aria-pressed=true]) { outline:2px solid var(--ink-primary); }
.mix { margin-top:.7rem; flex-wrap:wrap; }
.hex { border-bottom:1px solid var(--foil-highlight); }
.hex i { width:.65rem;height:.65rem;background:var(--ink-chip); }
.hex input { width:5.2rem; font:.8rem var(--font-mono); border:0; background:transparent; padding:.25rem; }
.fade { flex:1; min-width:6rem; }
.fade input { appearance:none; flex:1; width:2rem; height:1.55rem; background:transparent; cursor:pointer; }
.fade input::-webkit-slider-runnable-track { height:4px; background:linear-gradient(to right,transparent,var(--ink-chip)); border:1px solid var(--border-crease); }
.fade input::-moz-range-track { height:4px; background:linear-gradient(to right,transparent,var(--ink-chip)); border:1px solid var(--border-crease); }
.fade input::-webkit-slider-thumb { appearance:none; margin-top:-6px; width:10px; height:15px; background:var(--ink-chip); border:1px solid var(--ink-primary); }
.fade input::-moz-range-thumb { width:10px;height:15px;background:var(--ink-chip);border:1px solid var(--ink-primary);border-radius:0; }
output { font:.7rem var(--font-mono);min-width:3ch; }
</style>
