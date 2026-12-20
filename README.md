# 信笺

浏览器写信应用，支持纯文本和 Markdown 实时预览、本地草稿、加密投递、公共信箱与二维码明信片。前端使用 Vue、Pinia 和 Vite，Worker 通过 D1 保存已封缄信件。

## 在本机启动

使用 Node.js 24 和 npm，在项目根目录安装锁文件中的依赖并初始化本地数据库。

```sh
npm ci
npm run db:migrate:local
```

在第一个终端启动本地 Worker。

```sh
npm run worker:dev
```

在第二个终端启动前端。

```sh
npm run dev
```

打开 Vite 输出的地址，默认是 `http://localhost:5173`。前端将 `/api` 转发至 `127.0.0.1:8989`。数据库保存在 Wrangler 的本地状态目录，重新启动后可以继续按编号拆信。

## 写信与取信

写信页先设置信封，点击「编辑正文」进入全屏专注模式。桌面 Markdown 编辑与预览并排；手机上轻点浮钮切换，拖动浮钮可以调整位置。六款纸色可分别搭配双线压印、鎏金角花或青铜蕾丝，普通信使用麦穗蜡印，加密信使用盘蛇蜡印。

- 普通草稿在本浏览器自动保存，可从暂存凭证继续编辑。Markdown 模式的原文、格式和署名一并保存。
- 开启加密会移除这份草稿已经保存的本地明文。加密草稿在当前标签页内存中保留，站内切换后可以续写，刷新或关闭页面会丢失未投递内容。旧版加密草稿首次打开新版时迁入内存。
- 点击「盖章封缄」后，在浮窗选择六款封套之一并确认寄出。款式随信封保存，公共信箱、单独拆信页及明信片配色同步。旧信使用「朱印素笺」。信封外观是可见的元数据。
- 封缄后凭编号或二维码拆信。开启加密时，浏览器先加密信内字段，收信人需要另行取得密钥。二维码编码当前站点的拆信网址，因此本机环回地址生成的二维码仅适合本机验收。
- 若投递响应中断，回到同一标签页的写信页点击「重试并确认封缄」。浏览器在该标签页的会话存储保留首次投递的请求，加密信保存密文，成功后清除。
- 公开投递的信列在公共信箱。加密信隐藏内容和署名，演示用的样信在独立的「样信阅览」中。

## 本地验收

```sh
npm run build
npm run worker:type-check
```

浏览器回归脚本使用 Python 3、Playwright、OpenCV 和 psutil。在项目根目录运行以下命令。

```sh
python -m pip install playwright opencv-python-headless psutil
python -m playwright install chromium
python tests/local_flow.py
```

可以用环境变量 `LETTER_TEST_BROWSER` 指定 Chromium 系浏览器的可执行文件。脚本自动创建临时 D1、执行迁移并启动本地 Worker 和 Vite，使用独立浏览器会话验证草稿、响应丢失后的重试、公共列表、二维码解码和拆信。测试结束时关闭服务并清理临时数据库。

## 信封款式迁移

已有数据库更新本版本时，执行 `npm run db:migrate:local`。远端 D1 使用 `npm run db:migrate:remote`。迁移 `0002_envelope_design.sql` 会为已有信件补上默认封套，迁移 `0003_envelope_finish.sql` 会补上默认的双线压印工艺。部署新版 Worker 前应先应用迁移。
