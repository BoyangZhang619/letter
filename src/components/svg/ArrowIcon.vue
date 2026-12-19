<script setup lang="ts">
import { computed } from 'vue'

// 线性箭头：默认向右，可在 SVG 内部旋转到四个方向（根元素留给 CSS 做位移动效）
const props = withDefaults(
  defineProps<{
    direction?: 'right' | 'left' | 'up' | 'down'
    size?: number | string
  }>(),
  { direction: 'right', size: 18 },
)

const rotation = computed(
  () =>
    ({
      right: 0,
      down: 90,
      left: 180,
      up: 270,
    })[props.direction],
)
</script>

<template>
  <svg
    class="arrow-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <g :transform="`rotate(${rotation} 12 12)`">
      <path d="M4.5 12h15" />
      <path d="m13.5 6 6 6-6 6" />
    </g>
  </svg>
</template>

<style scoped lang="scss">
.arrow-icon {
  transition: transform var(--dur-normal) var(--ease-soft);
}
</style>
