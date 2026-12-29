# Xiang's Blog

用 Astro 6 构建的技术博客。生产地址为 [liuxiang400.github.io](https://liuxiang400.github.io/)，部署到 GitHub Pages。

## 开发和检查

使用 Node.js 22.12 或更高版本，在项目根目录运行以下命令。

```sh
npm ci
npm run dev
```

发布前重新生成 `dist/`，再检查页面、站内链接、锚点、站点地图、草稿、搜索索引、RSS 和 KaTeX 渲染错误。

```sh
npm run build
npm run check:build
npm run preview
```

## 写文章

在 `src/content/blog/` 新建 Markdown 或 MDX 文件。文件名会影响文章地址，建议使用稳定的英文短名。文章标题由布局显示，正文从二级标题开始。

```yaml
---
title: '文章标题'
description: '用一两句话说明文章内容。'
pubDate: '2026-04-12'
tags: ['SGLang', 'LLM 推理']
series: 'Mini SGLang 源码阅读'
draft: true
---
```

- `title`、`description` 和 `pubDate` 必填。还可以设置 `updatedDate` 和相对路径形式的 `heroImage`。
- 准备好发布后删除 `draft: true` 或将其改为 `false`。草稿不生成独立页面，也不参与搜索、标签、系列、翻页或 RSS。
- 相同的 `series` 自动归入同一专栏，按发布时间从早到晚显示。上一篇指向较早的文章，下一篇指向较新的文章。
- 阅读统计把汉字和英文单词分别计数，包含代码和公式里的文字。按每分钟 350 个汉字、200 个英文单词估算，向上取整。

## 代码、公式和图表

代码围栏写明语言后，Shiki 会在构建时生成亮色和深色高亮（`vitesse-light` / `vitesse-dark`），并支持以下增强语法：

- 文件名与源码版本：`title="path/to/file.py" version="repo@commit" url="https://..."`
- 关键行高亮：`{1,3-5}` 或行尾注释 `[!code highlight]`
- Diff 标记：使用 `diff` 语言，或在任意语言中用行尾注释 `[!code ++]` / `[!code --]`（复制时自动跳过删除行）
- 折行与复制：代码块工具栏自带「折行」与「复制」按钮，或围栏加 `wrap` 默认折行

使用 `$...$` 写行内公式，块级公式前后的 `$$` 各占一行。KaTeX 在构建时渲染，字体和样式随站点发布。

Mermaid 图表直接写在代码围栏中。仅当已发布文章包含图表时才生成本地 Mermaid 模块，解析失败时保留源码。

```mermaid
flowchart LR
    A[请求] --> B[分词] --> C[调度] --> D[推理]
```

需要精确对齐时间刻度、展示数据结构或添加手绘批注时，在 MDX 中使用 [论文风插图模板](src/components/figures/)。[插图修改计划](docs/figure-plan.md) 包含可直接复制的示例、两篇 Mini SGLang 笔记的迁移步骤与验收清单。

## 配置

- 在 `src/consts.ts` 中维护站点信息和 GitHub 链接。站点根地址位于 `astro.config.mjs`。
- [Giscus 配置页](https://giscus.app/zh-CN) 可生成对应的仓库和讨论分类信息。将 `repo`、`repoId`、`category`、`categoryId` 填入 `GISCUS` 后重新构建。任一 ID 留空时不加载评论脚本。
- 搜索索引为 `/search-index.json`，仅包含发布文章的 ID、标题、简介、标签和纯文本。搜索框首次聚焦或输入时加载，页面内复用同一请求。
- 订阅地址为 [RSS](https://liuxiang400.github.io/rss.xml)。

样式基于 [Bear Blog](https://github.com/HermanMartinus/bearblog/) 的 MIT 许可模板。
