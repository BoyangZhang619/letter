<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useLetterStore } from '@/stores/letterStore'
import { copyText } from '@/utils/clipboard'
import { formatDateTime } from '@/utils/format'
import { isValidLetterCode, normalizeLetterCode } from '@/utils/letterCode'
import ArrowIcon from '@/components/svg/ArrowIcon.vue'
import EnvelopeMark from '@/components/svg/EnvelopeMark.vue'
import LockEmblem from '@/components/svg/LockEmblem.vue'
import PostmarkBadge from '@/components/svg/PostmarkBadge.vue'

const props = defineProps<{ letterCode: string }>()

const store = useLetterStore()
const router = useRouter()

const code = computed(() => normalizeLetterCode(props.letterCode))
const codeValid = computed(() => isValidLetterCode(props.letterCode))
const draft = computed(() => (codeValid.value ? store.getDraft(code.value) : null))
const exists = computed(() => draft.value !== null)

const wordCount = computed(() =>
  draft.value ? store.countCharacters(draft.value.body) : 0,
)
const updatedText = computed(() =>
  draft.value ? formatDateTime(draft.value.updatedAt) : '尚无本地草稿记录',
)
const isPublic = computed(() => draft.value?.isPublic ?? false)
const isEncrypted = computed(() => draft.value?.isEncrypted ?? false)

const copied = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => {
  if (copyTimer) clearTimeout(copyTimer)
})

/** 继续编辑：保留同一个 letterCode，回 /write 续写（不会重新生成编号） */
function continueEditing() {
  if (!codeValid.value) return
  store.openDraft(code.value)
  void router.push({ name: 'write' })
}

async function copyDraftLink() {
  const link = `${window.location.origin}/save/${code.value}`
  const ok = await copyText(link)
  if (!ok) return
  copied.value = true
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    copied.value = false
  }, 1800)
}
</script>

<template>
  <div class="save">
    <div class="save__bar">
      <RouterLink to="/" class="text-link">
        <ArrowIcon direction="left" :size="16" />
        回到首页
      </RouterLink>
    </div>

    <!-- 编号格式不合法 -->
    <section v-if="!codeValid" class="voucher paper-card save__invalid">
      <PostmarkBadge label="INVALID" caption="CHECK LETTER CODE" :width="176" />
      <h1 class="voucher__title">信封编号格式有误</h1>
      <p class="voucher__desc">信封编号应为 10 位字母与数字，请核对链接后再试。</p>
      <div class="voucher__actions">
        <RouterLink to="/write" class="btn btn--primary">去写一封新信</RouterLink>
        <RouterLink to="/" class="btn btn--ghost">回到首页</RouterLink>
      </div>
    </section>

    <!-- 结构 3-A：未封缄信封凭证卡片 -->
    <section v-else class="voucher paper-card" aria-label="未封缄信封凭证">
      <!-- 未封缄 SVG 信封：翻开的封舌为虚线，火漆位置留空 -->
      <div class="voucher__art" aria-hidden="true">
        <svg viewBox="0 0 420 220" fill="none">
          <defs>
            <linearGradient id="save-foil" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="var(--foil-soft)" />
              <stop offset="0.45" stop-color="var(--bg-paper)" />
              <stop offset="1" stop-color="var(--foil-highlight)" />
            </linearGradient>
          </defs>

          <!-- 掀开的封舌（未封缄，虚线勾勒） -->
          <path
            d="M64 94 210 10 356 94"
            stroke="var(--foil-highlight)"
            stroke-width="1.5"
            stroke-linejoin="round"
            stroke-dasharray="4 6"
          />

          <!-- 露出的信纸 -->
          <rect x="120" y="16" width="180" height="132" rx="4" fill="var(--bg-paper)" stroke="var(--border-crease)" stroke-width="1.5" />
          <g stroke="var(--foil-bright)" stroke-width="1.4">
            <path d="M142 46h136M142 64h136M142 82h136M142 100h88" />
          </g>

          <!-- 信封前片 -->
          <path
            d="M64 92h292v104a8 8 0 0 1-8 8H72a8 8 0 0 1-8-8V92Z"
            fill="var(--bg-paper)"
            stroke="var(--border-crease)"
            stroke-width="1.5"
          />
          <rect x="76" y="104" width="268" height="88" rx="4" stroke="url(#save-foil)" stroke-width="1.2" opacity="0.9" />
          <path d="M68 200 210 126 352 200" stroke="var(--border-crease)" stroke-width="1.2" stroke-linejoin="round" opacity="0.75" />

          <!-- 留空的火漆印位置 -->
          <circle cx="210" cy="126" r="20" fill="var(--bg-paper)" stroke="var(--foil-highlight)" stroke-width="1.5" stroke-dasharray="3 4" />
          <path d="M210 118v16M202 126h16" stroke="var(--foil-highlight)" stroke-width="1.5" stroke-linecap="round" />
        </svg>
      </div>

      <header class="voucher__head">
        <div class="voucher__heading">
          <p class="voucher__eyebrow">未封缄信封凭证</p>
          <h1 class="voucher__title">这封信还停在信封里</h1>
        </div>
        <PostmarkBadge
          class="voucher__postmark"
          :label="code"
          caption="UNSEALED DRAFT"
          :width="182"
        />
      </header>

      <dl class="voucher__meta">
        <div class="voucher__meta-item">
          <dt>信封编号</dt>
          <dd><code class="letter-code">{{ code }}</code></dd>
        </div>
        <div class="voucher__meta-item">
          <dt>最后修改时间</dt>
          <dd>{{ updatedText }}</dd>
        </div>
        <div class="voucher__meta-item">
          <dt>字数统计</dt>
          <dd>{{ wordCount }} 字</dd>
        </div>
      </dl>

      <div class="voucher__tags" aria-label="投递与加密状态">
        <span class="tag" :class="isPublic ? 'tag--seal' : 'tag--plain'">
          <EnvelopeMark :size="15" />
          <span>{{ isPublic ? '公开投递' : '私密保存' }}</span>
        </span>
        <span class="tag" :class="isEncrypted ? 'tag--seal' : 'tag--plain'">
          <LockEmblem :size="15" />
          <span>{{ isEncrypted ? '密钥加密' : '未加密' }}</span>
        </span>
        <span v-if="!exists" class="tag tag--warn">本地暂无这份草稿</span>
      </div>

      <p v-if="isEncrypted" class="voucher__note">加密草稿仅在当前会话中保留。刷新或关闭页面后无法恢复。</p>
      <p v-else class="voucher__note">
        为保护隐私，这张凭证只展示信封本身，不渲染信件正文明文。点击「继续编辑」会携带同一个信封编号回到写信页，编号一直保留到这封信封缄为止。
      </p>

      <div class="voucher__actions">
        <button v-if="exists" type="button" class="btn btn--primary" @click="continueEditing">
          继续编辑
          <ArrowIcon :size="16" />
        </button>
        <RouterLink v-if="!exists" class="btn btn--primary" to="/write">去写信</RouterLink>
        <button v-if="exists && !isEncrypted" type="button" class="btn btn--ghost" @click="copyDraftLink">
          <svg v-if="copied" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m4.5 12.5 5 5 10-11" />
          </svg>
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="8.75" y="8.75" width="11.5" height="11.5" rx="1.5" />
            <path d="M5.5 15.25h-.75A1.75 1.75 0 0 1 3 13.5V5.75A1.75 1.75 0 0 1 4.75 4h7.75A1.75 1.75 0 0 1 14.25 5.75v.75" />
          </svg>
          {{ copied ? '已复制草稿链接' : '复制草稿链接' }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.save {
  width: 100%;
  max-width: 60rem;
  margin-inline: auto;
  padding: var(--space-6) var(--page-gutter) var(--space-9);
}

.save__bar {
  margin-bottom: var(--space-5);
}

.voucher {
  width: 100%;
  max-width: 46rem;
  margin-inline: auto;
  padding: clamp(1.25rem, 4vw, 2.5rem);
  background-color: var(--bg-paper);
}

.voucher__art {
  width: 100%;
  max-width: 25rem;
  margin: 0 auto var(--space-5);

  svg {
    width: 100%;
    height: auto;
  }
}

.voucher__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-5);
}

.voucher__eyebrow {
  margin-bottom: 0.35rem;
  font-size: var(--fs-xs);
  letter-spacing: 0.2em;
  color: var(--ink-secondary);
}

.voucher__title {
  font-size: clamp(var(--fs-xl), 4vw, var(--fs-2xl));
  letter-spacing: 0.08em;
}

.voucher__desc {
  max-width: 24rem;
  color: var(--ink-secondary);
  font-size: var(--fs-sm);
  line-height: 1.75;
}

.voucher__postmark {
  color: var(--accent-seal);
}

.voucher__meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-bottom: var(--space-5);
  border-top: 1px solid var(--border-crease);
  border-bottom: 1px solid var(--border-crease);

  @include respond-until('sm') {
    grid-template-columns: minmax(0, 1fr);
  }
}

.voucher__meta-item {
  padding: var(--space-4) var(--space-4);
  border-left: 1px solid var(--border-crease);

  &:first-child {
    padding-left: 0;
    border-left: 0;
  }

  &:last-child {
    padding-right: 0;
  }

  dt {
    margin-bottom: 0.3rem;
    font-size: var(--fs-xs);
    letter-spacing: 0.14em;
    color: var(--ink-secondary);
  }

  dd {
    margin: 0;
    font-size: var(--fs-base);
    color: var(--ink-primary);
    overflow-wrap: anywhere;

    .letter-code {
      font-size: var(--fs-base);
    }
  }

  @include respond-until('sm') {
    padding: var(--space-3) 0;
    border-left: 0;
    border-top: 1px solid var(--border-crease);

    &:first-child {
      border-top: 0;
    }
  }
}

.voucher__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.32rem 0.7rem;
  border: 1px solid var(--border-crease);
  border-radius: var(--radius-sm);
  background-color: var(--bg-paper-soft);
  color: var(--ink-secondary);
  font-size: var(--fs-xs);
  letter-spacing: 0.08em;
  line-height: 1.4;

  &--seal {
    color: var(--accent-seal);
    background-color: var(--accent-seal-soft);
    border-color: rgba(51, 78, 104, 0.25);
  }

  &--plain {
    color: var(--ink-secondary);
  }

  &--warn {
    color: var(--danger);
    background-color: var(--danger-soft);
    border-color: rgba(155, 61, 58, 0.25);
  }
}

.voucher__note {
  margin: var(--space-4) 0 var(--space-5);
  padding-left: 0.9rem;
  border-left: 2px solid var(--foil-highlight);
  color: var(--ink-secondary);
  font-size: var(--fs-sm);
  line-height: 1.8;
}

.voucher__actions {
  padding-top: 1.2rem;
  border-top: 1px dashed var(--foil-highlight);
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.save__invalid {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  max-width: 34rem;
  text-align: center;
  color: var(--accent-seal);
}
</style>
