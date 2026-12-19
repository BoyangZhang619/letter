# TODO · 信笺（方案 B：静谧蓝灰与银箔压印）

> 全局约定：禁止 Emoji；所有图标、折痕、邮戳、锁孔、徽章、分隔线一律使用内联 SVG 或 `src/components/svg` 下的组件。
> 当前阶段：前端脚手架（目录、样式系统、SVG 组件、加解密与 Store 骨架、路由页面结构与本地交互）。
> 本轮不做：完整后端联调、富文本编辑器、附件上传；信件正文保持纯文本。

## 0. 本轮已完成（脚手架基线）

- [x] `package.json` 依赖清单（vue / vue-router / pinia / vite / typescript / sass / vue-tsc / wrangler）
- [x] 方案 B 设计令牌 `src/assets/styles/variables.scss`（七个核心色 + 派生中性色、字体、阴影、动效）
- [x] `mixins.scss` / `reset.scss` / `paper.scss`（纸面材质、银箔压印线、按钮、路由过渡）
- [x] SVG 组件：`EnvelopeMark`、`PostmarkBadge`、`LockEmblem`、`ArrowIcon`
- [x] `src/utils/crypto.ts`：AES-GCM 加解密接口与实现骨架（PBKDF2-SHA256 310,000 次迭代 + 随机盐 / IV）
- [x] `src/api/client.ts`、`src/api/letters.ts`：Cloudflare Workers API 封装预留 + 脚手架演示样张
- [x] `src/stores/letterStore.ts`：草稿 localStorage 持久化、`letterCode` 锁定、状态流转
- [x] 路由：`/`、`/write`、`/save/:letterCode`、`/inbox/:letterCode`、`/public`
- [x] 五个视图按结构 1-A / 2-A / 3-A / 4-A / 5-A 搭建并与本地状态联动（封缄提交为占位）
- [x] 390px 与 1280px 无头浏览器截图与交互冒烟（首页微启、明文 / 密钥拆封、暂存编号锁定、筛选）

## 1. SVG 组件

- [ ] 为 4 个基础组件补一组尺寸 / 状态预览页（16 / 20 / 28 / 40px，浅底 / 深底）
- [ ] 细调 `EnvelopeMark`、`PostmarkBadge`、`LockEmblem` 小尺寸线宽与刻度可读性
- [ ] 抽离首页双生信封与拆阅舞台中的大号信封插画为可复用组件（如 `EnvelopeArt`、`OpenEnvelopeStage`）
- [ ] 为 SVG 内联渐变 ID 统一前缀（如 `foil-*`），避免多个信封同页组合时 id 冲突
- [ ] 复核每个 SVG 的 `aria-hidden` / `role="img"` + `aria-label`；加一个 no-emoji 与无位图装饰的自查脚本

## 2. 页面结构与折封动效

- [ ] 首页左信封：悬停盖角微启细化（银箔反光扫过、封舌延迟、键盘 focus-visible 同等反馈）
- [ ] 首页右信封：编号格式错误时给输入框一次轻微抖动反馈；校验通过后聚焦 / 跳转动效
- [ ] WriteView：正文自动增高与横线背景精确对齐（长文滚动回归）；暂存状态（saving / saved）过渡细化
- [ ] WriteView：`盖章封缄` 占位替换为 `encryptText` 结果提交 `sealLetter`，成功后调用 `store.markSealed` 解除编号锁定并跳转 `/inbox/:letterCode`
- [ ] WriteView：接入 `beforeunload` / 路由离开确认（当前仅在卸载时 flush 本地暂存）
- [ ] SaveDraftView：草稿不存在时与 Worker 404 契约对齐；复制反馈计时器卸载清理（已完成）
- [ ] InboxView：拆封动效时间轴（火漆揭起 → 封舌 3D 翻转 → 信纸抽出 → 信纸铺开淡入）与 `--dur-envelope` 统一
- [ ] InboxView：错误密钥抖动确定性复测；`prefers-reduced-motion` 下直接展开（已实现，补测）
- [ ] InboxView：从 `/public` 进入时保留筛选条件（query 或 store），返回可还原
- [ ] PublicView：骨架屏、服务端分页与筛选参数（全部 / 无密码 / 加密）联调；卡片交错入场动效（克制的单次编排）
- [ ] 全站键盘焦点顺序、读屏朗读顺序与对比度复核（WCAG AA）

## 3. AES-GCM 边界处理

- [ ] 明确密文信封版本 `v` 与迭代次数升级 / 兼容策略（旧密文仍可解密）
- [ ] 严格校验 base64 长度（salt 16B、iv 12B、ciphertext 含 16B 认证标签），与 UI 错误文案一一对应
- [ ] 加密明文统一为 `JSON.stringify(LetterContent)`，解密后做结构校验（`parseLetterContent` 已有雏形，移入公共模块）
- [ ] 密钥强度提示（最小长度 / 可选强度条）与二次确认（可选）
- [ ] 密钥内存生命周期：不写入 localStorage / sessionStorage / URL / 日志，组件卸载即丢弃（已保证，补单测）
- [ ] 本地草稿目前按明文存于 localStorage 仅作脚手架恢复；联调后改为密文或仅会话内存
- [ ] WebCrypto 不可用或非安全上下文（http 非 localhost）时给出明确降级提示
- [ ] 单元测试（Vitest）：往返加解密、错误密钥、篡改密文、空密钥、非法密文信封、64KB 上限

## 4. 数据契约与 API

- [ ] 与 Worker 对齐字段命名：`isEncrypted` 等新契约与 `worker/` 旧实现中 `hasPassword` 的迁移映射
- [ ] 定义公共列表分页、摘要规则（加密信 `preview = null`）与统一错误码（`not_found` / `already_sealed` / `invalid_body`）
- [ ] 草稿编辑凭据（`draftToken`），防止仅凭信封编号被他人改写草稿
- [ ] 客户端请求取消 / 重试策略与离线提示
- [ ] 删除 `src/api/letters.ts` 中 `DEMO_LETTERS` / `DEMO_KEYS`，视图改为调用 `listPublicLetters` / `getLetter` / `saveDraft` / `sealLetter`

## 5. Cloudflare Worker + D1 / KV 联调

- [ ] 存储选型：D1 `letters` 表（`letter_code` / `status` / `is_public` / `is_encrypted` / `recipient` / `sender` / `content` / 时间戳）与 KV（公共列表缓存或草稿热数据），明确唯一事实来源
- [ ] 迁移脚本与本地 `wrangler dev` 绑定；路由：`POST /api/letters`、`GET/PUT /api/letters/:code`、`POST /api/letters/:code/seal`、`GET /api/public`
- [ ] 服务端零知识校验：不解密、不记录密文与密钥；加密信件的标题 / 预览永不出现在列表接口
- [ ] `PUT` 仅允许 `draft` 状态；`seal` 后拒绝修改（409）
- [ ] 内容大小上限（64KB）、速率限制、同源 / CORS 策略、统一 `{ error, message }` 错误格式
- [ ] 部署：Cloudflare Pages 托管 `dist/`，Worker 绑定 `/api` 路由或自定义域
