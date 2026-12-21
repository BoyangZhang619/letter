<script setup lang="ts" generic="T extends string">
import { useId } from 'vue'
defineProps<{ label:string; choices:ReadonlyArray<{value:T|undefined; label:string}> }>()
const model = defineModel<T>()
const name = useId()
</script>

<template>
  <fieldset class="choices">
    <legend>{{ label }}</legend>
    <label v-for="choice in choices" :key="choice.value ?? 'auto'">
      <input type="radio" :name="name" :checked="model === choice.value" @change="model = choice.value"/>
      <span>{{ choice.label }}</span>
    </label>
  </fieldset>
</template>

<style scoped>
.choices { display:flex; flex-wrap:wrap; gap:.38rem; min-width:0; padding:0; border:0; }
legend { margin-bottom:.45rem; font:.85rem var(--font-display); color:var(--ink-secondary); }
label { position:relative; cursor:pointer; }
input { position:absolute; inset:0; width:100%; height:100%; margin:0; opacity:0; cursor:pointer; }
span { display:block; padding:.45rem .65rem; border:1px solid var(--border-crease); font:.9rem var(--font-display); }
input:checked + span { background:var(--accent-seal); color:var(--bg-paper); border:1px solid var(--accent-seal); box-shadow:inset 0 0 0 2px var(--accent-seal),inset 0 0 0 3px #ffffff5c; }
input:focus-visible + span { outline:2px solid var(--accent-seal); outline-offset:2px; }
</style>
