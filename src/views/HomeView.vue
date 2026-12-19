<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import ArrowIcon from '@/components/svg/ArrowIcon.vue'
import EnvelopeMark from '@/components/svg/EnvelopeMark.vue'
import PostmarkBadge from '@/components/svg/PostmarkBadge.vue'
import { isValidLetterCode, normalizeLetterCode } from '@/utils/letterCode'

const router = useRouter()
const code = ref('')
const error = ref('')

function openEnvelope() {
  if (!code.value.trim()) {
    error.value = '请输入信封编号。'
    return
  }
  if (!isValidLetterCode(code.value)) {
    error.value = '信封编号应为 10 位字母与数字，请核对后再试。'
    return
  }
  error.value = ''
  void router.push({
    name: 'inbox',
    params: { letterCode: normalizeLetterCode(code.value) },
  })
}
</script>

<template>
  <div class="home">
    <!-- 页首：几何信封徽标 + 标题 -->
    <header class="home__header">
      <span class="home__monogram" aria-hidden="true">
        <EnvelopeMark :size="30" />
      </span>
      <h1 class="home__title">信笺</h1>
      <p class="home__subtitle">写一封安静的信，封进纸里，交给想读的人。</p>
    </header>

    <!-- 结构 1-A：双生信封对称式 -->
    <section class="twins" aria-label="选择写信或拆信">
      <!-- 左：写信信封（悬停盖角微启） -->
      <RouterLink to="/write" class="twin twin--write" aria-label="写一封信，前往写信工作台">
        <div class="env" aria-hidden="true">
          <!-- 封舌翻开时露出的信纸 -->
          <div class="env__letter">
            <svg viewBox="0 0 260 170" fill="none">
              <rect x="1" y="1" width="258" height="168" rx="4" fill="#FFFFFF" stroke="var(--border-crease)" stroke-width="1.5" />
              <g stroke="var(--foil-bright)" stroke-width="1.4">
                <path d="M28 42h204M28 62h204M28 82h204M28 102h204M28 122h204" />
              </g>
              <g stroke="var(--ink-secondary)" stroke-width="2.2" stroke-linecap="round" opacity="0.5">
                <path d="M32 36h64" />
                <path d="M32 56h128" />
                <path d="M32 76h46" />
              </g>
            </svg>
          </div>

          <!-- 信封前片：几何折痕 + 银箔压印内框 -->
          <div class="env__front">
            <svg viewBox="0 0 360 240" fill="none">
              <defs>
                <linearGradient id="home-foil-front" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stop-color="#CBD5E1" />
                  <stop offset="0.38" stop-color="#F8FAFC" />
                  <stop offset="0.66" stop-color="#94A3B8" />
                  <stop offset="1" stop-color="#E2E8F0" />
                </linearGradient>
              </defs>
              <rect x="1.5" y="1.5" width="357" height="237" rx="10" fill="var(--bg-paper)" stroke="var(--border-crease)" stroke-width="1.5" />
              <rect x="13" y="13" width="334" height="214" rx="6" stroke="url(#home-foil-front)" stroke-width="1.4" opacity="0.9" />
              <path d="M12 230 180 130l168 100" stroke="var(--border-crease)" stroke-width="1.5" stroke-linejoin="round" />
            </svg>
          </div>

          <!-- 封舌：绕上边翻起，火漆印随封舌一起运动 -->
          <div class="env__flap">
            <svg viewBox="0 0 360 132" preserveAspectRatio="none" fill="none">
              <defs>
                <linearGradient id="home-foil-flap" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stop-color="#94A3B8" />
                  <stop offset="0.45" stop-color="#F8FAFC" />
                  <stop offset="1" stop-color="#CBD5E1" />
                </linearGradient>
              </defs>
              <path d="M3 3h354L180 122Z" fill="var(--bg-paper-soft)" stroke="var(--border-crease)" stroke-width="1.5" stroke-linejoin="round" />
              <path d="M28 12h304L180 108Z" stroke="url(#home-foil-flap)" stroke-width="1.2" opacity="0.9" />
            </svg>

            <span class="env__seal">
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r="30" fill="var(--accent-seal)" />
                <circle cx="32" cy="32" r="29" fill="none" stroke="rgba(255, 255, 255, 0.28)" stroke-width="1.2" />
                <circle cx="32" cy="32" r="23.5" fill="none" stroke="rgba(255, 255, 255, 0.4)" stroke-width="1" stroke-dasharray="1.5 3" />
                <path d="M32 16.5 34.6 29.4 47.5 32 34.6 34.6 32 47.5 29.4 34.6 16.5 32 29.4 29.4Z" fill="#FFFFFF" fill-opacity="0.92" />
                <circle cx="32" cy="32" r="2.6" fill="var(--accent-seal)" />
              </svg>
            </span>
          </div>
        </div>

        <div class="twin__body">
          <div class="twin__rule" aria-hidden="true"></div>
          <h2 class="twin__title">写一封信</h2>
          <p class="twin__desc">落笔成文，压上封缄。</p>
          <span class="twin__cta">
            <span>开始写信</span>
            <ArrowIcon :size="16" />
          </span>
        </div>
      </RouterLink>

      <!-- 右：拆信信封（内嵌邮戳边框输入框 + 印章提交按钮） -->
      <form class="twin twin--read" novalidate @submit.prevent="openEnvelope">
        <div class="read-env">
          <svg class="read-env__lines" viewBox="0 0 360 240" preserveAspectRatio="none" fill="none" aria-hidden="true">
            <path d="M4 4 180 128 356 4" stroke="var(--border-crease)" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
            <path d="M4 236 180 128 356 236" stroke="var(--border-crease)" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" opacity="0.8" />
          </svg>

          <PostmarkBadge class="read-env__postmark" label="POSTAGE" caption="SEALED LETTER" :width="106" />

          <div class="read-env__content">
            <label class="read-env__label" for="letter-code">信封编号</label>
            <div class="code-frame" :class="{ 'code-frame--error': !!error }">
              <input
                id="letter-code"
                v-model="code"
                class="code-frame__input"
                type="text"
                name="letterCode"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                maxlength="14"
                placeholder="输入信封编号"
                :aria-invalid="error ? 'true' : undefined"
                aria-describedby="letter-code-hint"
                @input="error = ''"
              />
              <button type="submit" class="btn btn--primary btn--stamp" aria-label="拆开信封">
                <span>拆</span><span>信</span>
              </button>
            </div>
            <p
              id="letter-code-hint"
              class="read-env__hint"
              :class="{ 'read-env__hint--error': !!error }"
              aria-live="polite"
            >
              {{ error || '不区分大小写，可带连字符输入' }}
            </p>
          </div>
        </div>

        <div class="twin__body">
          <div class="twin__rule" aria-hidden="true"></div>
          <h2 class="twin__title">拆一封信</h2>
          <p class="twin__desc">输入信封编号，拆开写给你的信。</p>
        </div>
      </form>
    </section>

    <!-- 底部极简导航：通往公共信箱 -->
    <nav class="home__foot" aria-label="更多入口">
      <RouterLink to="/public" class="home__public">
        <span class="home__public-line" aria-hidden="true"></span>
        <span class="home__public-text">走进公共信箱</span>
        <ArrowIcon :size="17" />
        <span class="home__public-line" aria-hidden="true"></span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.home {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: var(--content-width);
  margin-inline: auto;
  padding: clamp(2.25rem, 6vw, 4.25rem) var(--page-gutter) var(--space-8);
}

/* ---------- 页首 ---------- */

.home__header {
  margin-bottom: clamp(2rem, 5vw, 3.25rem);
  text-align: center;
}

.home__monogram {
  display: inline-grid;
  place-items: center;
  width: 3.5rem;
  height: 3.5rem;
  margin-bottom: var(--space-4);
  border-radius: 50%;
  color: var(--accent-seal);
  background-color: var(--bg-paper);
  border: 1px solid var(--border-crease);
  box-shadow:
    var(--shadow-paper),
    var(--shadow-emboss);
}

.home__title {
  margin-bottom: var(--space-3);
  font-size: clamp(var(--fs-3xl), 7vw, var(--fs-4xl));
  font-weight: var(--fw-semibold);
  line-height: 1.1;
  letter-spacing: 0.28em;
  margin-right: -0.28em;
}

.home__subtitle {
  color: var(--ink-secondary);
  font-size: var(--fs-md);
  letter-spacing: 0.04em;
}

/* ---------- 双生信封 ---------- */

.twins {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: clamp(1.25rem, 3vw, 2.25rem);
  width: 100%;
  max-width: 58rem;

  @include respond-from('md') {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: stretch;
  }
}

.twin {
  @include paper-surface(12px);

  display: flex;
  flex-direction: column;
  padding: clamp(1rem, 2.4vw, 1.5rem);
  color: inherit;
  text-decoration: none;
}

.twin--write {
  transition:
    transform var(--dur-normal) var(--ease-soft),
    box-shadow var(--dur-normal) var(--ease-soft),
    border-color var(--dur-normal) var(--ease-soft);

  &:hover,
  &:focus-visible {
    transform: translateY(-4px);
    border-color: var(--foil-highlight);
    box-shadow: var(--shadow-lifted);

    .env__flap {
      transform: rotateX(26deg);
    }

    .env__letter {
      transform: translateY(-11%);
    }

    .twin__cta .arrow-icon {
      transform: translateX(4px);
    }
  }
}

.twin__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-1);
  padding-top: var(--space-4);
}

.twin__rule {
  height: 1px;
  margin-bottom: var(--space-3);
  background: var(--foil-rule);
}

.twin__title {
  font-size: var(--fs-xl);
  letter-spacing: 0.1em;
}

.twin__desc {
  color: var(--ink-secondary);
  font-size: var(--fs-sm);
  line-height: 1.7;
}

.twin__cta {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: auto;
  padding-top: var(--space-3);
  color: var(--accent-seal);
  font-size: var(--fs-sm);
  font-weight: var(--fw-medium);
  letter-spacing: 0.1em;
}

/* ---------- 左信封：悬停盖角微启 ---------- */

.env {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 2;
  perspective: 1100px;
}

.env__front,
.env__flap {
  position: absolute;
  left: 0;
  width: 100%;
}

.env__front {
  inset: 0;
  z-index: 2;
}

.env__front svg,
.env__flap svg {
  width: 100%;
  height: 100%;
}

.env__letter {
  position: absolute;
  left: 14%;
  top: 0;
  z-index: 1;
  width: 72%;
  transform: translateY(14%);
  transition: transform 520ms var(--ease-envelope);
  will-change: transform;

  svg {
    width: 100%;
    height: auto;
    filter: drop-shadow(0 6px 8px rgba(51, 78, 104, 0.12));
  }
}

.env__flap {
  top: 0;
  z-index: 3;
  aspect-ratio: 360 / 132;
  transform-origin: 50% 0%;
  transform: rotateX(0deg);
  filter: drop-shadow(0 2px 2px rgba(29, 36, 43, 0.08));
  transition: transform 520ms var(--ease-envelope);
  will-change: transform;
}

.env__seal {
  position: absolute;
  left: 50%;
  top: 92%;
  width: 19%;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  filter: drop-shadow(0 4px 6px rgba(29, 36, 43, 0.24));

  svg {
    width: 100%;
    height: 100%;
  }
}

/* ---------- 右信封：邮戳边框输入框 ---------- */

.read-env {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: 3 / 2;
  padding: 2.5rem 1.1rem 1rem;
  overflow: hidden;
  border: 1px solid var(--border-crease);
  border-radius: 10px;
  background: linear-gradient(180deg, #ffffff 0%, #fafbfc 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.read-env__lines {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.read-env__postmark {
  position: absolute;
  top: 0.65rem;
  right: 0.8rem;
  color: var(--foil-highlight);
  opacity: 0.6;
  transform: rotate(2deg);
  pointer-events: none;
}

.read-env__content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  width: 100%;
  max-width: 19.5rem;
}

.read-env__label {
  font-size: var(--fs-xs);
  letter-spacing: 0.18em;
  color: var(--ink-secondary);
}

.code-frame {
  @include postmark-frame(8px, var(--foil-highlight));

  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.4rem 0.35rem 0.95rem;
  background-color: var(--bg-paper);
  transition:
    border-color var(--dur-fast) var(--ease-soft),
    box-shadow var(--dur-fast) var(--ease-soft);

  &:focus-within {
    border-color: var(--accent-seal);
    box-shadow:
      inset 0 0 0 3px var(--bg-paper),
      inset 0 0 0 4px rgba(51, 78, 104, 0.35),
      0 0 0 3px var(--accent-seal-faint);
  }

  &--error {
    border-color: var(--danger);
  }
}

.code-frame__input {
  flex: 1;
  min-width: 0;
  height: 2.6rem;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ink-primary);
  font-family: var(--font-mono);
  font-size: var(--fs-base);
  letter-spacing: 0.14em;
  text-transform: uppercase;

  &::placeholder {
    font-size: var(--fs-sm);
    letter-spacing: 0.08em;
    text-transform: none;
  }
}

.read-env__hint {
  min-height: 1.4em;
  font-size: var(--fs-xs);
  letter-spacing: 0.03em;
  color: var(--ink-secondary);
  transition: color var(--dur-fast) var(--ease-soft);

  &--error {
    color: var(--danger);
  }
}

/* ---------- 底部极简导航 ---------- */

.home__foot {
  display: flex;
  justify-content: center;
  width: 100%;
  max-width: 58rem;
  margin-top: clamp(2rem, 5vw, 3rem);
}

.home__public {
  display: inline-flex;
  align-items: center;
  gap: var(--space-4);
  color: var(--ink-secondary);
  font-size: var(--fs-sm);
  letter-spacing: 0.16em;
  text-decoration: none;
  transition: color var(--dur-fast) var(--ease-soft);

  &:hover {
    color: var(--accent-seal);

    .arrow-icon {
      transform: translateX(4px);
    }
  }
}

.home__public-line {
  width: clamp(2rem, 8vw, 5rem);
  height: 1px;
  background: var(--foil-rule);
}

.home__public-text {
  color: inherit;
}

@include reduced-motion {
  .twin--write:hover .env__flap,
  .twin--write:hover .env__letter {
    transform: none;
  }
}
</style>
