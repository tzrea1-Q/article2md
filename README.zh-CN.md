# article2md

[English](README.md) | [简体中文](README.zh-CN.md)

将公开文章归档为语义化 Markdown，并把文章中的图片下载到本地。

## 它能做什么

- 保留文章结构：标题、段落、引用、列表、表格、代码块、链接和图片
- 将图片下载到本地 `assets/` 目录，并使用稳定命名
- 写入 `index.md`、`manifest.json`、`diagnostics.json`、`original.html` 和 `preview.html`
- 优先支持固定 AI 文章来源，其他公开网页会走通用文章提取流程

它会有意忽略页面导航、广告、页脚、推荐内容、弹窗和评论等页面外壳。

## 固定来源

项目会优先识别这些公开 AI 文章来源：

- Anthropic
- OpenAI
- Google DeepMind
- Google Research
- Hugging Face
- Microsoft Research
- Berkeley AI Research
- Lilian Weng
- Chip Huyen
- Simon Willison
- 机器之心
- QbitAI
- 知乎（`zhihu.com`、`zhuanlan.zhihu.com`）— 专栏/文章适配器
- 微信公众号（`mp.weixin.qq.com`）— 文章适配器
- 小红书（`xiaohongshu.com`、`xhslink.com`）— 笔记/长文适配器；视频笔记暂不支持

## 安装

```powershell
npm install
npx playwright install chromium
```

## 使用

启动本地前端界面：

```powershell
npm start
```

也可以直接运行：

```powershell
node .\src\index.js ui
```

保存单篇文章：

```powershell
node .\src\index.js save "https://www.anthropic.com/research/building-effective-agents" --out "E:\LLMwiki\articles"
```

批量保存文章：

```powershell
node .\src\index.js batch .\urls.txt --out "E:\LLMwiki\articles" --skip-existing
```

常用选项：

```powershell
node .\src\index.js save "https://example.com/article" --out "E:\LLMwiki\articles" --skip-existing
node .\src\index.js save "https://example.com/article" --out "E:\LLMwiki\articles" --force
node .\src\index.js save "https://example.com/article" --out "E:\LLMwiki\articles" --dry-run
node .\src\index.js save "https://example.com/article" --image-retries 2 --image-timeout-ms 10000
node .\src\index.js ui --port 4500
```

URL 列表格式：

```text
# 空行和整行注释会被忽略。
https://www.anthropic.com/research/building-effective-agents
https://openai.com/research/
https://example.com/article#section
```

输出结构：

含中文的标题会保留汉字作为目录名；空格和容易导致 Markdown 预览断图的标点会归一成 `-`。纯英文标题仍使用 ASCII slug。

```text
articles/
  batch-report.json
  building-effective-agents/
    index.md
    ...
  从概念到工程实践/
    index.md
    manifest.json
    diagnostics.json
    original.html
    assets/
      001-diagram-a1b2c3.png
```

只有当归档结果需要人工检查时，才会写入 `diagnostics.json`。

`batch-report.json` 会记录每个 URL 的行号和状态：

- `success`：文章文件已写入
- `skipped`：目录已存在，并且使用了 `--skip-existing`
- `dry-run`：只计算计划输出路径，没有写入文章文件
- `failed`：当前 URL 失败，但批量任务会继续处理后续 URL

## 会话登录（知乎、微信与小红书）

部分知乎、微信和小红书页面需要已登录的浏览器会话。在带界面的 Chromium 中登录一次后，归档命令会复用保存的 Playwright `storageState`。短链（`xhslink.com`）会在同一浏览器上下文中跟随重定向后再提取。

```powershell
node .\src\index.js auth login zhihu
node .\src\index.js auth login weixin
node .\src\index.js auth login xiaohongshu
node .\src\index.js auth status
node .\src\index.js auth logout zhihu
node .\src\index.js auth logout all
```

会话文件按 profile 保存在：

```text
~/.article2md/sessions/
  zhihu/storageState.json
  weixin/storageState.json
  xiaohongshu/storageState.json
```

可通过环境变量 `ARTICLE2MD_SESSIONS_DIR` 覆盖目录。会话文件含 cookie，请勿提交到版本库。

### 本地冒烟检查

带界面登录不在 CI 中运行。安装 Chromium 后：

```text
1. node .\src\index.js auth login zhihu
2. node .\src\index.js auth login weixin
3. node .\src\index.js auth login xiaohongshu
4. node .\src\index.js auth status
5. node .\src\index.js save "https://zhuanlan.zhihu.com/p/..." --out ./articles
6. node .\src\index.js save "https://mp.weixin.qq.com/s/..." --out ./articles
7. node .\src\index.js save "https://www.xiaohongshu.com/explore/..." --out ./articles
8. node .\src\index.js save "https://xhslink.com/m/..." --out ./articles
9. node .\src\index.js auth logout all
```

## 配置

复制 `article2md.config.example.json` 为 `article2md.config.json`，即可设置本地默认值：

```json
{
  "out": "articles",
  "skipExisting": false,
  "force": false,
  "dryRun": false,
  "imageRetries": 1,
  "imageTimeoutMs": 15000
}
```

## 项目结构

```text
src/          CLI、前端、提取和归档逻辑
test/         Node 测试套件和测试夹具
docs/         设计说明和实施计划
```

## 质量等级

- `exact-ish`：匹配到固定来源，并通过语义检查
- `good`：通用提取结果通过语义检查
- `needs-review`：提取成功，但警告提示需要人工检查
- `failed`：预留给未来的可恢复失败报告

## 贡献

- 提交 PR 前运行 `npm test`
- 行为变更需要新增或更新测试
- 保持修改聚焦，便于 review
- 如果本地缺少 Chromium，运行 `npx playwright install chromium`

## 安全边界

本工具归档你在浏览器中已能打开的页面。知乎、微信公众号与小红书支持在手动登录后保存本地 Playwright `storageState`。

| 允许 | 禁止 |
|------|------|
| 用户手动登录；工具持久化并复用 `storageState` | 保存密码或自动填写凭据 |
| 归档已登录用户有权查看的页面 | 破解验证码、付费墙或反爬挑战 |
| 会话文件保存在用户本地目录，按 profile 隔离 | 共享/提交会话文件；跨站点 cookie 混用 |

默认路径为 `~/.article2md/sessions/`，可通过 `ARTICLE2MD_SESSIONS_DIR` 覆盖。请勿提交会话文件。

如果发现安全问题，请优先通过 GitHub Security Advisories 私下报告。

## 许可证

MIT
