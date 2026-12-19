# 信笺 · Letter（方案 B：静谧蓝灰与银箔压印）

一个安静的写信 Web 应用前端脚手架。视觉隐喻为**美术馆邀请函、莫兰迪蓝灰卡纸与冷调金属压印线框**；站内所有特殊形状均使用内联 SVG，不使用 Emoji。

- **技术栈**：Vue 3（`<script setup lang="ts">`）+ TypeScript + SCSS（`@use`）+ Pinia + Vue Router（Vite）
- **当前阶段**：目录初始化、SCSS 样式系统、SVG 组件、AES-GCM 加解密与 Store 骨架、五个路由页面的结构与本地交互
- **尚未进行**：完整 Worker 后端联调、富文本、附件；信件正文保持纯文本
- **任务清单**：[`TODO.md`](./TODO.md)

## 页面与路由

| 路由 | 结构 | 说明 |
| --- | --- | --- |
| `/` | 1-A 双生信封对称式 | 左侧写信信封（悬停盖角微启）跳转 `/write`；右侧拆信信封内嵌邮戳边框编号输入框与「拆信」印章按钮；底部极简导航通往 `/public` |
| `/write` | 2-A 沉浸式单页信纸 + 悬浮印章栏 | 顶部状态栏（编号 + 复制、本地暂存状态、暂存离开）；680px 信纸区（称呼 / 正文 / 署名与日期）；底部封缄控制坞（公开投递、密钥加密展开本地密钥输入、盖章封缄占位提交） |
| `/save/:letterCode` | 3-A 未封缄信封凭证卡片 | 未封缄信封 SVG 凭证：固定编号、最后修改时间、字数、公开 / 加密状态标签（不渲染正文明文）；继续编辑携带原编号回 `/write`、复制草稿链接 |
| `/inbox/:letterCode` | 4-A 两段式拟物拆封流程 | 第一段：闭合信封（收信人 / 寄信人 / 邮戳）；加密信先本地解密，失败给出明确错误；成功后火漆揭起、封舌翻转、信纸抽出。第二段：展开的信纸展示正文与署名，底部「我也写一封」 |
| `/public` | 5-A 邮局分拣格栅流 | 筛选器：全部公开信 / 仅无密码公开信 / 仅加密公开信；桌面 3 列信封卡片网格，加密信仅显示锁徽章，明文信显示前两行预览 |

### 信件的两个开关

- **公开投递（`isPublic`）**：只控制是否出现在 `/public`，不影响 `/inbox/:letterCode` 凭编号访问。
- **密钥加密（`isEncrypted`）**：开启后在浏览器端用 Web Crypto（PBKDF2-SHA256 310,000 次迭代派生 AES-GCM 256 密钥，随机 16B 盐与 12B IV）加密正文；密钥只存在于组件内存，不上传、不写入 localStorage；拆阅时在本地解密。

## 快速开始

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # vue-tsc --noEmit && vite build
npm run type-check
```

## 脚手架演示样张

Worker 未联调前，`/inbox/:letterCode` 与 `/public` 读取 `src/api/letters.ts` 中的本地演示样张（`DEMO_LETTERS` / `DEMO_KEYS`），联调后整体删除。

| 信封编号 | 公开 | 加密 | 演示密钥 | 收信人 / 寄信人 |
| --- | --- | --- | --- | --- |
| `K7M2QX9A4F` | 是 | 否 | — | 阿澈 / 林晚 |
| `R3V8HN5T2B` | 是 | 是 | `gallery-2026` | 予你 / 佚名 |
| `B9F4WR2J6D` | 是 | 否 | — | 小满 / 周予 |
| `T6N3ZC8P5H` | 是 | 是 | `silver-foil-7` | 旧友 / 鹿鸣 |
| `H2X9DM4K8C` | 是 | 否 | — | 远方的你 / 苏木 |
| `M5Q7YV3E9N` | 是 | 否 | — | 自己 / 晚舟 |
| `P8L4SK6U2W` | 否 | 否 | — | 某位读者 / 顾青（仅凭编号进入 `/inbox` 可见） |

## 目录结构

```text
letter/
├── index.html
├── package.json
├── vite.config.ts                       # @ 别名、/api 代理
├── public/favicon.svg
├── src/
│   ├── main.ts                          # 引入样式基建、Pinia、路由
│   ├── App.vue                          # 路由过渡外壳
│   ├── assets/styles/
│   │   ├── variables.scss               # 方案 B 设计令牌（CSS 自定义属性）
│   │   ├── mixins.scss                  # 断点、焦点环、纸面、银箔线、信纸横线等混入
│   │   ├── reset.scss                   # 重置与基础排版
│   │   └── paper.scss                   # 画布材质、.paper-card、.foil-rule、.letter-code、.btn
│   ├── components/svg/
│   │   ├── EnvelopeMark.vue             # 1.5px 几何信封线框
│   │   ├── PostmarkBadge.vue            # 圆角矩形邮戳（精密刻度线 + 等宽文字）
│   │   ├── LockEmblem.vue               # 抽象锁孔纹章
│   │   └── ArrowIcon.vue                # 四向线性箭头
│   ├── types/letter.ts                  # 领域类型（草稿、密文信封、记录、列表项）
│   ├── utils/
│   │   ├── crypto.ts                    # AES-GCM 加解密接口与骨架
│   │   ├── letterCode.ts                # 10 位 Crockford Base32 编号生成 / 校验
│   │   ├── format.ts                    # 日期与中文错误文案
│   │   └── clipboard.ts                 # 剪贴板复制（含降级）
│   ├── api/
│   │   ├── client.ts                    # fetch 封装与 ApiError（预留 Worker 基座）
│   │   └── letters.ts                   # Worker API 预留封装 + 演示样张（待联调删除）
│   ├── stores/letterStore.ts            # Pinia：草稿持久化、letterCode 锁定、状态流转
│   ├── router/index.ts                  # /、/write、/save/:code、/inbox/:code、/public
│   └── views/
│       ├── HomeView.vue
│       ├── WriteView.vue
│       ├── SaveDraftView.vue
│       ├── InboxView.vue
│       └── PublicView.vue
├── worker/                              # 上一轮遗留的 Worker 骨架，字段契约待按 TODO 对齐
└── TODO.md
```

## 样式与 SVG 约定

- `variables.scss` 定义方案 B 核心色：`--bg-canvas #E8ECEF`、`--bg-paper #FFFFFF`、`--ink-primary #1D242B`、`--ink-secondary #64748B`、`--accent-seal #334E68`、`--border-crease #CBD5E1`、`--foil-highlight #94A3B8`；组件里一律 `var(--token)` 引用。
- 组件 `<style scoped lang="scss">` 顶部按需 `@use '@/assets/styles/mixins' as *;`。
- 银箔压印：`--foil-rule`（渐隐细线）与 SVG 线性渐变；信封插画以 1.5px 几何线框 + 银箔内框 + 普鲁士蓝火漆 / 锁孔纹章为共同语言。
- 动效统一走 `--dur-*` / `--ease-*`；开封信封总时长 `--dur-envelope`（1150ms）与 `InboxView` 的 `OPEN_DURATION` 保持一致，`prefers-reduced-motion` 下跳过翻盖动效。

## 已知边界

- `盖章封缄` 目前只做本地校验（含真实 AES-GCM 加密校验）并展示占位提示，不发送网络请求，不改变 `letterCode` 锁定状态。
- 草稿正文按明文存于 localStorage 仅用于脚手架阶段刷新恢复；密钥不落盘；Worker 联调后应按 TODO 收紧。
- `/api` 封装与 `worker/` 目录尚未按新契约（`isEncrypted`、`recipient` / `sender` 等）联调。
