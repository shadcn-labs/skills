---
name: icon-set-generator
description: >-
  在一套固定的视觉规范之上创建全新的产品专属 SVG 图标体系。适用于用户明确要求一批
  连贯的原创图标、且不存在目标图标集的场景，包括拒绝使用现成图标库的请求。
  已有目标图标集时请使用 icon-set-extend。
compatibility: 任何项目。随附脚本只需标准库 python3。
---

> English: [SKILL.md](SKILL.md)

# 生成一套连贯的图标集

单个图标可以靠即兴发挥过关，一整套不行。描边、光学尺寸、间隙与循环部件里的微小偏差会累积成漂移。先冻结这些决策再动笔，然后整批对照规范校验。

## 工作流程

### 第 1 步：拿到简报

提问之前先检查项目里的品牌规则与使用尺寸。只收集缺失的事实：

- 产品、受众与气质
- 最小渲染尺寸，以及每一个有别的尺寸区间
- 必需的图标清单，以及它们出现的界面
- 图标需要与之并置的既有字体、界面或品牌视觉

12 至 20px 渲染用 16 网格，22px 及以上用 24 网格。当两个区间都重要时，分别绘制小尺寸与大尺寸两套。完整区间需要各自独立的绘制。

此步骤完成于：网格、气质、清单来源与相邻视觉系统均已明确，或被表述为显式假设。

### 第 2 步：确认清单

阅读 `references/icon-inventory.md`。走查范围内的产品界面，然后按用途给拟定图标分组，让缺漏与重复概念一目了然。为语义别名复用同一张绘制。

如果用户给的是完整清单，只确认冲突与可能的缺漏。如果用户让你来选清单，动笔前先把清单摆出来。

此步骤完成于：范围内每个界面都有图标或有明确的排除决定，且每张绘制只有一个文件名外加若干语义别名。

### 第 3 步：冻结规范

阅读 `references/style-presets.md`。用户给出精确值时照用。否则推荐一个预设并给出具体理由，动笔前先确认。

把确认后的预设值复制进 `icons/style-spec.json`。加入集合名称、对角轴线与空的 `icons` 数组。绘制期间视该文件为冻结。若某个形态暴露出坏规则，修订规范一次，并把改动应用到整套集合。

此步骤完成于：`style-spec.json` 包含全部根样式值与选定的对角轴线。

### 第 4 步：建立部件登记表

列出获准清单中所有重复出现的部件。每个部件按最终坐标只画一次，保存到 `icons/elements.md`。记录它的锚点与允许的旋转角度。登记格式参照 `references/svg-patterns.md`。

把登记表里的标记直接粘贴进完整图标，不要重画。平移使用整数单位。除非规范另有规定，旋转只用 90 度的倍数。

此步骤完成于：每个重复部件都有唯一的登记条目，且每处计划用法都指向该条目。

### 第 5 步：先画锚点图标，再分批绘制

画第一个 SVG 之前先阅读 `references/construction.md`。光学包络、几何、间隙规则、圆点、方向、端点与实心变体都以它为准。某个形态难以贴合网格时，阅读 `references/svg-patterns.md` 的相关小节。

为清单中出现的每种光学包络选一个锚点图标。以原生尺寸并排比较这些锚点。其余图标每批画五个左右，每批都先与锚点比较，再继续下一批。

每个图标写成一个小写 kebab-case 的 SVG 文件，放入 `icons/`。此步骤完成于：每个获准图标都已存在，且每批都以原生尺寸对照锚点检查过。

### 第 6 步：对照冻结的规范校验

将 `SKILL_DIR` 设为本文件所在目录的绝对路径。

```bash
python3 "$SKILL_DIR/scripts/validate_icons.py" icons/
```

`icons/style-spec.json` 存在时，校验器会自动加载它。只有规范放在别处时才传 `--spec`。违反规则报为错误，需要目视判断的测量结果报为警告。

修复所有错误后重新运行该命令。用第 7 步的命令构建预览，在其中检查每条警告，要么修复，要么记录保留它的具体理由。

此步骤完成于：校验成功退出、错误为零，且每条警告都有处置记录。

### 第 7 步：构建预览并交付

```bash
python3 "$SKILL_DIR/scripts/build_preview.py" icons/ --out icons/preview.html
```

在浅色与深色背景下，以原生尺寸和两倍原生尺寸检查每个图标。更新 `style-spec.json` 里的 `icons` 数组，重建预览，并确认它列出了每个 SVG。

最终目录包含：

```text
icons/
|-- style-spec.json
|-- elements.md
|-- preview.html
|-- arrow-right.svg
`-- calendar.svg
```

任务完成于：获准清单、规范、登记表、干净校验、警告处置与最终预览全部一致。

## SVG 规则

- 每个可主题化的颜色都用 `currentColor`。轮廓图标用 `fill="none"` 加 `stroke="currentColor"`。实心形态用 `fill="currentColor"`。
- 共享样式属性放在根 `<svg>` 上，且各文件保持一致。
- 只在文档说明存在光学修正时才在子元素上写 `stroke-width`。
- 根元素不带 `id` 与 `class`。根变换直接烘焙进坐标。
- 最多保留两位小数。优先整数与半单位。
- 选最少又能清晰表达形态的 SVG 元素。

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
     fill="none" stroke="currentColor" stroke-width="1.5"
     stroke-linecap="round" stroke-linejoin="round">
  <path d="M3 10.5 12 3l9 7.5"/>
  <path d="M5 9.5v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-10"/>
</svg>
```

## 参考文件

- 第 2 步阅读 `references/icon-inventory.md`。
- 第 3 步阅读 `references/style-presets.md`。
- 第 5 步之前通读 `references/construction.md`。
- 当具体绘制需要时，只阅读 `references/svg-patterns.md` 里的相关形态。
