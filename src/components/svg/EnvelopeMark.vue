<script setup lang="ts">
// 几何信封线框：1.5px 描边，含封舌折线与底部折痕刻度
withDefaults(
  defineProps<{
    size?: number | string
    strokeWidth?: number
  }>(),
  { size: 28, strokeWidth: 1.5 },
)
</script>

<template>
  <svg
    class="envelope-mark"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <rect x="2.75" y="5" width="18.5" height="14" rx="1.5" />
    <path d="m3.6 6.2 8.4 6.2 8.4-6.2" />
    <path d="M6 17.4 9.8 14.3M18 17.4l-3.8-3.1" opacity="0.5" stroke-width="1" />
  </svg>
</template>
