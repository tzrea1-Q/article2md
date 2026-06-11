# article2md

[English](README.md) | [简体中文](README.zh-CN.md)

将公开文章归档为语义化 Markdown，并把文章中的图片下载到本地。

## 它能做什么

- 保留文章结构：标题、段落、引用、列表、表格、代码块、链接和图片
- 将图片下载到本地 `assets/` 目录，并使用稳定命名
- 写入 `index.md`、`manifest.json`、`diagnostics.json` 和 `original.html`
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

```text
articles/
  batch-report.json
  building-effective-agents/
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

本项目不会绕过登录、付费墙或访问控制。
如果发现安全问题，请优先通过 GitHub Security Advisories 私下报告。

## 许可证

MIT
