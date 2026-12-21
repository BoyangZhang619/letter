<script setup lang="ts">
import { computed } from 'vue'
import { getFinish } from '@/types/envelope'
const props = defineProps<{ encrypted?: boolean; finish?: string; waxColor?: string }>()
const palette = computed(() => ({ ...getFinish(props.finish), wax: props.waxColor || getFinish(props.finish).wax }))
</script>

<template>
  <svg class="wax" viewBox="0 0 100 100" :style="{color:palette.foil}" aria-hidden="true">
    <path d="M50 3C60 1 66 8 73 9S81 18 87 24 95 37 94 45 100 58 92 69 84 78 79 85 61 95 52 95 39 99 30 92 14 84 11 73 3 62 4 50 3 35 10 27 17 12 27 10 41 2 50 3Z" :fill="palette.wax" />
    <g fill="none" stroke="currentColor">
      <circle cx="50" cy="50" r="39" stroke-width="1.5"/>
      <circle cx="50" cy="50" r="35.5" stroke-dasharray="0.8 2.6"/>
      <g v-if="encrypted" stroke-linecap="round" stroke-linejoin="round">
        <path d="M35 72C20 62 40 56 52 59S74 68 61 71C47 77 30 65 39 55S67 52 68 41C69 31 56 30 51 35" stroke-width="5.8"/>
        <path d="M35 72C20 62 40 56 52 59S74 68 61 71C47 77 30 65 39 55S67 52 68 41C69 31 56 30 51 35" :stroke="palette.wax" stroke-width="2.8" stroke-dasharray="1 2.8"/>
        <path d="M54 33Q50 29 44 33L38 39Q39 43 47 40L54 37Z" fill="currentColor"/>
        <circle cx="46" cy="35.5" r="1" :fill="palette.wax" stroke="none"/>
        <path d="M39 39l-6 2-4-1m4 1-3 3M41 24l2-5 2 5 5 2-5 1-2 5-2-5-5-1Z" stroke-width="1.1"/>
      </g>
      <g v-else stroke-linecap="round" stroke-linejoin="round">
        <g v-for="angle in [-22, 12]" :key="angle" :transform="'rotate('+angle+' 50 72)'">
          <path d="M50 75Q48 52 50 26M50 40Q45 33 49 24Q54 31 50 40Z" stroke-width="1.5"/>
          <g v-for="n in 5" :key="n" :transform="'translate(0 '+(n-1)*5.5+')'">
            <path d="M49 44Q41 44 39 34Q47 36 49 44ZM50 46Q58 44 60 36Q52 38 50 46Z"/>
            <path d="M39 34l-2-6m23 8 3-7" stroke-width=".7"/>
          </g>
        </g>
        <path d="M43 69q7 6 14 0m-8 3-5 6m8-6 5 5" stroke-width="1.6"/>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.wax { display:block; width:100%; height:100%; filter:drop-shadow(0 2px 1px #39281d55); }
</style>
