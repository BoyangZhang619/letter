<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { listDemoPublicLetters, listPublicLetters } from '@/api/letters'
import type { PublicLetterSummary } from '@/types/letter'
import { formatDotDate } from '@/utils/format'
import EnvelopeOrnament from '@/components/EnvelopeOrnament.vue'
import { envelopeVariables } from '@/types/envelope'
import ArrowIcon from '@/components/svg/ArrowIcon.vue'
import EnvelopeMark from '@/components/svg/EnvelopeMark.vue'
import LockEmblem from '@/components/svg/LockEmblem.vue'

type Filter = 'all' | 'plain' | 'encrypted'

const letters = ref<PublicLetterSummary[]>([])
const filter = ref<Filter>('all')

const samples = import.meta.env.DEV ? listDemoPublicLetters() : []
const loading = ref(true)
const loadNotice = ref('')
onMounted(async () => {

  try {
    letters.value = await listPublicLetters()
  } catch {
    loadNotice.value = '暂时无法连接公共信箱。'
  } finally {
    loading.value = false
  }
})

const filterOptions: { value: Filter; label: string }[] = [
  { value: 'all', label: '全部公开信' },
  { value: 'plain', label: '仅无密码公开信' },
  { value: 'encrypted', label: '仅加密公开信' },
]

const counts = computed<Record<Filter, number>>(() => ({
  all: letters.value.length,
  plain: letters.value.filter((letter) => !letter.isEncrypted).length,
  encrypted: letters.value.filter((letter) => letter.isEncrypted).length,
}))

const filtered = computed(() => {
  if (filter.value === 'plain') return letters.value.filter((letter) => !letter.isEncrypted)
  if (filter.value === 'encrypted') return letters.value.filter((letter) => letter.isEncrypted)
  return letters.value
})

function seedFromCode(code: string): number {
  let hash = 0
  for (let i = 0; i < code.length; i++) {
    hash = (hash * 31 + code.charCodeAt(i)) >>> 0
  }
  return hash
}

/** 每张卡片的轻微倾角由信封编号决定，像散放在分拣台上的信封 */
function cardTilt(code: string): string {
  return `${(((seedFromCode(code) % 5) - 2) * 0.28).toFixed(2)}deg`
}

function previewLines(preview: string | null): string[] {
  if (!preview) return []
  return preview.split('\n').slice(0, 2)
}
</script>

<template>
  <div class="public">
    <div class="public__bar">
      <RouterLink to="/" class="text-link">
        <ArrowIcon direction="left" :size="16" />
        回到首页
      </RouterLink>
      <RouterLink to="/write" class="text-link">
        写一封信
        <ArrowIcon :size="15" />
      </RouterLink>
    </div>

    <header class="public__head">
      <div>
        <h1 class="public__title">公共信箱</h1>
        <p class="public__desc">
          公开的信封在这里分拣陈列。加密的信封只露出信封本身，想读里面的字，得先有密钥。
        </p>
      </div>

      <!-- 结构 5-A 顶部筛选器 -->
      <div class="filters" role="group" aria-label="筛选公开信">
        <button
          v-for="option in filterOptions"
          :key="option.value"
          type="button"
          class="filters__btn"
          :class="{ 'is-active': filter === option.value }"
          :aria-pressed="filter === option.value"
          @click="filter = option.value"
        >
          <span>{{ option.label }}</span>
          <span class="filters__count">{{ counts[option.value] }}</span>
        </button>
      </div>
    </header>

    <p v-if="loadNotice" role="status">{{ loadNotice }}</p>
    <hr class="foil-rule public__rule" />

    <!-- 信封分拣格栅 -->
    <div v-if="filtered.length" class="grid" aria-live="polite">
      <RouterLink
        v-for="item in filtered"
        :key="item.letterCode"
        :to="{ name: 'inbox', params: { letterCode: item.letterCode } }"
        class="card"
        :style="[{ '--tilt': cardTilt(item.letterCode) }, envelopeVariables(item.envelopeDesign)]"
        :aria-label="
          item.isEncrypted
            ? `加密信封，${formatDotDate(item.sealedAt)} 封缄`
            : `信封，致 ${item.recipient}，寄自 ${item.sender}，${formatDotDate(item.sealedAt)} 封缄`
        "
      >
        <EnvelopeOrnament :finish="item.finish" :design="item.envelopeDesign" />
        <!-- 信封折痕底纹 -->
        <svg class="card__creases" viewBox="0 0 360 200" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <path
            d="M0 200 180 94 360 200"
            stroke="var(--border-crease)"
            stroke-width="1.2"
            vector-effect="non-scaling-stroke"
            stroke-linejoin="round"
            opacity="0.85"
          />
          <path
            d="M0 0 180 94 360 0"
            stroke="var(--border-crease)"
            stroke-width="1.2"
            vector-effect="non-scaling-stroke"
            stroke-linejoin="round"
            opacity="0.4"
          />
        </svg>

        <!-- 右上角 SVG 状态角标：加密信显示锁徽章 -->
        <span
          class="card__corner"
          :class="item.isEncrypted ? 'card__corner--locked' : 'card__corner--plain'"
          aria-hidden="true"
        >
          <LockEmblem v-if="item.isEncrypted" :size="18" />
          <EnvelopeMark v-else :size="18" />
        </span>

        <div class="card__top">
          <div class="card__route">
            <p class="card__label">{{ item.isEncrypted ? '信封编号' : '收信人' }}</p>
            <h2 class="card__recipient">{{ item.isEncrypted ? item.letterCode : '致 ' + item.recipient }}</h2>
            <p v-if="!item.isEncrypted" class="card__sender">寄自 {{ item.sender }}</p>
          </div>
          <div class="card__post">
            <time class="card__date" :datetime="item.sealedAt">{{ formatDotDate(item.sealedAt) }}</time>
            <span class="card__sealed">封缄</span>
          </div>
        </div>

        <hr class="foil-rule card__rule" />

        <!-- 加密公开信：仅显示锁徽章，不暴露任何预览 -->
        <div v-if="item.isEncrypted" class="card__locked">
          <span class="card__locked-mark" aria-hidden="true"><LockEmblem :size="26" /></span>
          <p class="card__locked-text">内容已加密封存，凭密钥拆阅。</p>
        </div>

        <!-- 明文公开信：显示正文前两行预览 -->
        <div v-else class="card__preview">
          <template v-if="previewLines(item.preview).length">
            <p v-for="(line, index) in previewLines(item.preview)" :key="index" class="card__preview-line">
              {{ line }}
            </p>
          </template>
          <p v-else class="card__preview-line card__preview-line--empty">（信纸上没有留下文字）</p>
        </div>

        <div class="card__foot">
          <span class="card__code">{{ item.letterCode }}</span>
          <span class="card__open">
            拆阅
            <ArrowIcon :size="15" />
          </span>
        </div>
      </RouterLink>
    </div>

    <!-- 筛选结果为空 -->
    <p v-else-if="loading" role="status">正在取信……</p>
    <div v-else-if="!loadNotice" class="empty paper-card">
      <span class="empty__mark" aria-hidden="true"><EnvelopeMark :size="28" /></span>
      <p class="empty__text">这个筛选下暂时没有信封。</p>
      <button type="button" class="btn btn--ghost btn--sm" @click="filter = 'all'">
        查看全部公开信
      </button>
    </div>
    <details v-if="samples.length" class="samples">
      <summary>样信阅览</summary>
      <ul>
        <li v-for="sample in samples" :key="sample.letterCode">
          <RouterLink :to="{ name: 'inbox', params: { letterCode: sample.letterCode } }">
            致 {{ sample.recipient }} · {{ sample.sender }} {{ sample.isEncrypted ? '（加密样信）' : '' }}
          </RouterLink>
        </li>
      </ul>
    </details>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.public {
  width: 100%;
  max-width: var(--content-width);
  margin-inline: auto;
  padding: var(--space-6) var(--page-gutter) var(--space-9);
}

.samples { margin-top: 2rem; padding-block: 1rem; border-top: 1px solid var(--border-crease); }
.samples summary { cursor: pointer; color: var(--accent-seal); }
.samples ul { margin-top: 0.75rem; }

.public__bar {
  padding-bottom: 1rem;
  border-bottom: 3px double var(--ink-primary);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-6);
}

.public__head {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  margin-bottom: var(--space-5);

  @include respond-from('lg') {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-8);
  }
}

.public__title {
  margin-bottom: var(--space-2);
  font-size: clamp(var(--fs-2xl), 5vw, var(--fs-3xl));
  letter-spacing: 0.12em;
}

.public__desc {
  max-width: 34rem;
  color: var(--ink-secondary);
  font-size: var(--fs-md);
  line-height: 1.8;
}

/* ---------- 筛选器 ---------- */

.filters {
  display: inline-flex;
  flex-wrap: wrap;
  align-self: flex-start;
  gap: 0.3rem;
  padding: 0.3rem;
  border: 1px solid var(--border-crease);
  border-radius: var(--radius-md);
  background-color: transparent;

  @include respond-from('lg') {
    align-self: flex-end;
  }
}

.filters__btn {
  @include button-reset;

  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.5rem 0.78rem;
  border-radius: var(--radius-sm);
  font-size: var(--fs-xs);
  letter-spacing: 0.06em;
  white-space: nowrap;
  color: var(--ink-secondary);
  transition:
    background-color var(--dur-fast) var(--ease-soft),
    color var(--dur-fast) var(--ease-soft),
    box-shadow var(--dur-fast) var(--ease-soft);

  &:hover {
    color: var(--ink-primary);
    background-color: var(--bg-paper);
  }

  &.is-active {
    color: var(--on-accent, #ffffff);
    background-color: var(--accent-seal);
    box-shadow: var(--shadow-emboss);

    .filters__count {
      color: #ffffff;
      background-color: rgba(255, 255, 255, 0.2);
    }
  }
}

.filters__count {
  display: inline-grid;
  place-items: center;
  min-width: 1.3rem;
  height: 1.3rem;
  padding: 0 0.3rem;
  border-radius: 0;
  background-color: var(--accent-seal-soft);
  color: var(--accent-seal);
  font-family: var(--font-mono);
  font-size: var(--fs-2xs);
  line-height: 1;
}

.public__rule {
  margin-bottom: var(--space-5);
}

/* ---------- 分拣格栅 ---------- */

.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-5);

  @include respond-from('md') {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @include respond-from('lg') {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.card {
  @include paper-surface;

  background-image: url('../assets/paper-grain.png');
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-5);
  overflow: hidden;
  color: inherit;
  text-decoration: none;
  background-color: var(--bg-paper);
  transform: rotate(var(--tilt, 0deg));
  transition:
    transform var(--dur-normal) var(--ease-soft),
    box-shadow var(--dur-normal) var(--ease-soft),
    border-color var(--dur-normal) var(--ease-soft);

  &:hover,
  &:focus-visible {
    transform: rotate(0deg) translateY(-4px);
    border-color: var(--foil-highlight);
    box-shadow: var(--shadow-lifted);

    .card__corner {
      transform: rotate(-4deg) scale(1.04);
    }

    .card__open {
      color: var(--accent-seal);
    }

    .card__open .arrow-icon {
      transform: translateX(3px);
    }
  }

  &:focus-visible {
    @include focus-ring(3px);
  }
}

.card__creases {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.card__corner {
  position: absolute;
  top: var(--space-4);
  right: var(--space-4);
  z-index: 1;
  display: grid;
  place-items: center;
  width: 2.15rem;
  height: 2.15rem;
  border: 1px solid var(--border-crease);
  border-radius: var(--radius-sm);
  background-color: var(--bg-paper);
  color: var(--ink-secondary);
  box-shadow: var(--shadow-emboss);
  transition: transform var(--dur-normal) var(--ease-soft);

  &--locked {
    color: var(--on-accent, #ffffff);
    background-color: var(--accent-seal);
    border-color: var(--accent-seal-strong);
  }
}

.card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  padding-right: 2.5rem;
}

.card__route {
  min-width: 0;
}

.card__label {
  margin-bottom: 0.2rem;
  font-size: var(--fs-2xs);
  letter-spacing: 0.16em;
  color: var(--ink-secondary);
}

.card__recipient {
  font-family: var(--font-display);
  font-size: var(--fs-lg);
  font-weight: var(--fw-semibold);
  letter-spacing: 0.05em;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.card__sender {
  margin-top: 0.25rem;
  font-size: var(--fs-sm);
  letter-spacing: 0.04em;
  color: var(--ink-secondary);
}

.card__post {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex-shrink: 0;
  gap: 0.1rem;
}

.card__date {
  font-family: var(--font-mono);
  font-size: var(--fs-xs);
  letter-spacing: 0.06em;
  color: var(--ink-primary);
  white-space: nowrap;
}

.card__sealed {
  font-size: var(--fs-2xs);
  letter-spacing: 0.18em;
  color: var(--ink-secondary);
}

.card__rule {
  flex-shrink: 0;
}

.card__preview {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.35rem;
  min-height: 3.5rem;
}

.card__preview-line {
  margin: 0;
  overflow: hidden;
  font-family: var(--font-display);
  font-size: var(--fs-sm);
  line-height: 1.75;
  color: var(--ink-primary);
  white-space: nowrap;
  text-overflow: ellipsis;

  &--empty {
    color: var(--ink-faint);
  }
}

.card__locked {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-3);
  min-height: 3.5rem;
}

.card__locked-mark {
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 2.6rem;
  height: 2.6rem;
  border-radius: 50%;
  background-color: var(--accent-seal-soft);
  color: var(--accent-seal);
}

.card__locked-text {
  font-size: var(--fs-sm);
  line-height: 1.7;
  color: var(--ink-secondary);
}

.card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding-top: var(--space-3);
  border-top: 1px dashed var(--border-crease);
}

.card__code {
  font-family: var(--font-mono);
  font-size: var(--fs-2xs);
  letter-spacing: 0.14em;
  color: var(--ink-secondary);
}

.card__open {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: var(--fs-xs);
  letter-spacing: 0.1em;
  color: var(--ink-secondary);
  transition: color var(--dur-fast) var(--ease-soft);
}

/* ---------- 空状态 ---------- */

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  max-width: 30rem;
  margin: var(--space-5) auto 0;
  padding: var(--space-8) var(--space-5);
  text-align: center;
}

.empty__mark {
  display: inline-grid;
  place-items: center;
  width: 4rem;
  height: 4rem;
  border-radius: 50%;
  color: var(--accent-seal);
  background-color: var(--accent-seal-soft);
}

.empty__text {
  color: var(--ink-secondary);
  font-size: var(--fs-sm);
}

@include reduced-motion {
  .card:hover,
  .card:focus-visible {
    transform: none;
  }
}
</style>
