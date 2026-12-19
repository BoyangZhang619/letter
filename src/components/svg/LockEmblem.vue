<script setup lang="ts">
// 抽象锁孔纹章：盾形纹章外框 + 内圈刻线 + 锁孔
withDefaults(
  defineProps<{
    size?: number | string
  }>(),
  { size: 28 },
)
</script>

<template>
  <svg
    class="lock-emblem"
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
    <!-- 纹章外框 -->
    <path d="M12 2.4 20 5.8v6c0 4.7-3.2 8.2-8 10.2-4.8-2-8-5.5-8-10.2v-6L12 2.4Z" />
    <!-- 内圈纹章刻线 -->
    <path
      d="M12 5.6 17 7.8v3.9c0 3.1-2 5.5-5 7-3-1.5-5-3.9-5-7V7.8l5-2.2Z"
      stroke-width="0.9"
      opacity="0.45"
    />
    <!-- 锁孔 -->
    <circle cx="12" cy="10.2" r="1.9" />
    <path d="M10.9 11.7 10.1 15.8h3.8l-.8-4.1" />
  </svg>
</template>
