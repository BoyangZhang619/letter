<script setup lang="ts">
import { computed } from 'vue'

// 圆角矩形邮戳：外框 + 内虚线框 + 两侧精密刻度线 + 等宽编号 / 日期
const props = withDefaults(
  defineProps<{
    label: string
    caption?: string
    width?: number | string
  }>(),
  { caption: '', width: 168 },
)

const labelY = computed(() => (props.caption ? 26 : 31.5))
const widthStyle = computed(() =>
  typeof props.width === 'number' ? `${props.width}px` : props.width,
)
const ariaLabel = computed(() =>
  props.caption ? `邮戳：${props.label}，${props.caption}` : `邮戳：${props.label}`,
)
</script>

<template>
  <svg
    class="postmark-badge"
    viewBox="0 0 168 56"
    role="img"
    :aria-label="ariaLabel"
    :style="{ width: widthStyle }"
    fill="none"
    stroke="currentColor"
  >
    <!-- 外框与内虚线框 -->
    <rect x="1" y="1" width="166" height="54" rx="5" stroke-width="1.5" />
    <rect
      x="5"
      y="5"
      width="158"
      height="46"
      rx="3"
      stroke-width="0.75"
      stroke-dasharray="2 2.5"
      opacity="0.55"
    />

    <!-- 两侧精密刻度线 -->
    <path
      d="M11 16v2.2M11 22v3.4M11 30v2.2M11 35.8v3.4M11 42v1.8M157 16v2.2M157 22v3.4M157 30v2.2M157 35.8v3.4M157 42v1.8"
      stroke-width="1"
      stroke-linecap="round"
      opacity="0.65"
    />

    <!-- 编号 / 日期 -->
    <text
      class="postmark-badge__label"
      x="84"
      :y="labelY"
      text-anchor="middle"
      fill="currentColor"
      stroke="none"
    >
      {{ label }}
    </text>
    <text
      v-if="caption"
      class="postmark-badge__caption"
      x="84"
      y="41"
      text-anchor="middle"
      fill="currentColor"
      stroke="none"
      opacity="0.72"
    >
      {{ caption }}
    </text>
  </svg>
</template>

<style scoped lang="scss">
.postmark-badge {
  height: auto;
  overflow: visible;
}

.postmark-badge__label {
  font-family: var(--font-mono);
  font-size: 14.5px;
  font-weight: 500;
  letter-spacing: 2.4px;
}

.postmark-badge__caption {
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 1.6px;
}
</style>
