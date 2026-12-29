# 博客插图模板与修改计划

用规整的布局呈现数据，用手写标签、曲线和批注突出关键差异。以 Mini SGLang 的两张图为例，读者应当能看出哪段缓存还能回收，以及第二批计算提前了多久。

## 当前进度

- [x] 在 [figures](../src/components/figures/) 下提供通用图框、可选批注和两张可直接使用的静态插图。保留原有 Mermaid 渲染与交互演示。
- [x] 用临时 MDX 文章验证构建。按 640px 正文和 320px、264px 窄栏检查布局，覆盖浅色与深色。
- [x] 在《Mini SGLang（三）》接入共享前缀图。
- [x] 在《Mini SGLang（二）》保留六步流程说明，接入调度时间线。
- [x] 在实际文章中核对图号、上下文、搜索和发布产物。

## 在 MDX 中插图

从 `src/content/blog/` 导入需要的组件。导入语句放在文章元数据之后，插图单独占一段。图号按文章内的出现顺序手动指定，包括已有交互图。

```mdx
import RadixCacheFigure from '../../components/figures/RadixCacheFigure.astro';
import GpuTimelineFigure from '../../components/figures/GpuTimelineFigure.astro';

<RadixCacheFigure number={1} />

<GpuTimelineFigure number={2} />
```

### 新图起点

在 `src/components/figures/` 新建主题明确的 `.astro` 文件。下面的最小示例可以直接编译。默认插槽接收静态 HTML 或内联 SVG，图注和屏幕阅读器描述由 [PaperFigure](../src/components/figures/PaperFigure.astro) 统一输出。

```astro
---
import PaperFigure from './PaperFigure.astro';
import InkNote from './InkNote.astro';

interface Props { number: number }
---

<PaperFigure
  number={Astro.props.number}
  title="同一字节的两种读法"
  context="8 位整数"
  description="二进制 10000001 作为无符号数是 129，作为补码是负 127。"
  caption="比特保持不变，最高位的权重从 128 变为负 128。"
>
  <div class="byte">10000001</div>
  <div>无符号 129　·　补码 −127</div>
  <InkNote>只换读法</InkNote>
</PaperFigure>

<style>
  .byte { font: 1.25rem/2 var(--mono); letter-spacing: 0.15em; }
</style>
```

### 论文排版与手绘笔触

- **结构**　每张图只回答一个问题。正文保持 640px 阅读宽度。图题与节点使用 `--hand`，刻度、代码和区间使用 `--mono`，图注使用 `--sans`。
- **配色**　图框将站点主题映射为 `--pen`（强调色）、`--wash`（浅填充）和 `--rule`（连接线）。搭配文字、虚线或斜纹，灰度下仍能识别状态。
- **线条**　用 [SketchOutline](../src/components/figures/SketchOutline.astro) 绘制略有起伏的边框。父元素设置 `position: relative; isolation: isolate;`，用 `--box-fill` 和 `--box-ink` 定义底色与线色。用 `dashed` 标出空闲分支，`flip` 可以翻转笔触。节点位置和时间刻度仍由网格对齐。
- **批注**　用 [InkNote](../src/components/figures/InkNote.astro) 给关键差异加手绘下划线。中英文优先使用本机楷体和 Segoe Print，缺字时由浏览器回退。Mermaid 流程图使用同一字体栈和固定种子的 `handDrawn` 模式。
- **宽图**　交互演示和 Mermaid 复用 `figure.breakout`。桌面目录展开时右侧只扩展 1rem，组件内不要重设左右外边距或手动加宽。长流程图仅在图内横向滚动。
- **窄屏**　用容器查询按正文实际宽度重排。先换方向或缩短标签，保留时间刻度、单位和关键值。批注不能遮挡节点。
- **可访问性**　图内只放静态内容。`description` 描述关系和数值，`context` 可省略。需要播放、切换或点击的内容放到 [interactive](../src/components/interactive/)，避免把按钮放在 `role="img"` 内。

## 文章迁移顺序

### 1. 先换共享前缀图

在 [笔记（三）](../src/content/blog/Note-of-mini-sglang-3.mdx) 的「为什么用 Radix Tree 管理 KV Cache」中，用 [RadixCacheFigure](../src/components/figures/RadixCacheFigure.astro) 替换 `graph TD`，作为图 1。

1. 将图前文字限定为 A 运行中、B 已结束、没有其他请求持有前缀的快照。共享区间为 `[0, 768)`，之后两条分支使用各自的 KV。
2. 本例没有第三条活跃引用，因此移除原图中系统提示词的 `ref_count = 2`。模板只标注叶节点的计数。根节点的常驻规则保留在正文的加锁章节。
3. 核对 B 解锁后仍可复用、内存不足时才参与驱逐。读者应能仅凭文字和虚线识别 B。

### 2. 再改调度图

在 [笔记（二）](../src/content/blog/Note-of-mini-sglang-2.mdx) 的调度章节保留 [交互演示](../src/components/interactive/OverlapSchedulerDemo.astro) 为图 1。原文末尾的 `flowchart LR` 同时承担流程索引和重叠解释，迁移时拆开处理。

1. 将六步保留为正文中的短列表，依次说明 `receive_msg`、`_process_one_msg`、`_schedule_next_batch`、`_prepare_batch`、`_forward` 和 `_process_last_data`。说明当前批次的返回值会成为下一轮的 `last_data`，CPU 处理的是上一批结果。
2. 在列表后引出问题「第二批最早什么时候可以开始？」并插入 [GpuTimelineFigure](../src/components/figures/GpuTimelineFigure.astro) 作为图 2。只展示前两批，省略共同的冷启动阶段。
3. 按交互演示核对 B1 为 `[1, 4)`，串行 B2 为 `[6, 9)`，重叠 B2 为 `[4, 7)`。提前 2t 指 B2 开始时刻的差值。不要据此推断硬件加速比。

### 3. 发布前验收

- [x] 实际文章覆盖明暗主题和目录开合。桌面正文宽 640px，390px 视口下正文宽 339px，两图均无横向溢出。
- [x] 检查构建后的搜索索引，确认六个调度函数、`last_data`、`Radix Cache`、`ref_count` 和 `LRU` 均可检索。
- [x] `npm run build` 和 `npm run check:build` 通过。用 `npm run preview` 检查了图注、交互演示步进和重置。去除脚本后的 HTML 仍包含两图、图注与无障碍描述。
- [x] 保留 Mermaid 渲染能力。当前没有已发布的 Mermaid 代码块，新构建没有生成 `dist/vendor/mermaid/`。

按篇独立迁移。需要回退某篇时，只撤回该篇的插图导入和相邻正文调整，恢复该处的 Mermaid 代码块。
