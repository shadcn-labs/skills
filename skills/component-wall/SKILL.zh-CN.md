---
name: component-wall
description: >-
  使用 UI 组件库、网站或截图渲染组件墙视频。适用于在固定标志后方垂直滚动的卡片墙，以及将镜头推近一张卡片来演示交互的 ExpoKit 风格短片。
compatibility: Node.js 22+, npm, FFmpeg with libx264, ffprobe. Optional Playwright Chromium for browser capture.
---

> English: [SKILL.md](SKILL.md)

# 渲染组件墙视频

每个视频选择一种模式。用户指定了交互时用 `focus`。展示标志或未指定模式时用 `wall`。

- `wall` 让整面组件墙向上滚动 8 秒。标志在中央淡入，背后带有柔和的径向渐变。镜头保持固定，全程使用没有指针的静态截图。
- `focus` 从全景开始，标志淡出，镜头推近一张卡片。第 3 秒镜头停稳，开始演示交互。短暂停留以展示结果，然后拉回标志。总时长为交互时长加 6 秒。

## 1. 准备素材

使用用户提供的文件，或从网站页眉或项目资源中找到标志。裁去多余留白，将标志导出为透明背景的 `logo.png`。检查它在暖白色背景上的对比度。若标志为白色，选用深色版本。

新建项目目录。将 `SKILL_DIR` 设为本文件所在目录的绝对路径。将素材、渲染器和输出保存在同一个项目中。

```bash
mkdir component-wall
cp -R "$SKILL_DIR/scripts" component-wall/renderer
cd component-wall
npm ci --prefix renderer --ignore-scripts --no-audit --no-fund
```

将标志放在这里，将每个组件的 PNG、JPEG 或 WebP 截图放入 `cards/`。尽量准备至少 30 张不同的截图，每张宽度至少为 440 像素。高卡片与矮控件交错排列。保持界面比例一致，去掉浏览器边框、指针和页面标题。渲染器会添加圆角边框，必要时重复使用卡片。在 `focus` 模式下，将演示的组件从 `cards/` 中移除。渲染器会用交互的第一帧作为该卡片。

如果用户提供了代码库，启动预览页面或用实际组件搭建本地页面。如果提供了网址，查看在线示例。通过下一步补齐缺少的截图或交互。只有在无法确定要展示的界面时，才向用户索取网站、项目或素材。

## 2. 采集缺少的素材

素材齐全时跳过这一步。`focus` 也可使用现有的 1 至 12 秒短片。采用固定取景范围，裁出单个组件，并包含展开的菜单或工具提示。确保指针和交互结果都在画面内。

使用浏览器采集时，在项目中编写 `capture.json`。替换示例网址和选择器。每个选择器必须匹配一个元素。滚动墙模式下省略 `focus`，已有截图时省略 `cards`。

```json
{
  "url": "http://localhost:3000/examples",
  "cards": ["#calendar", "#wallet", "#chart"],
  "focus": {
    "selector": "#reminder-panel",
    "points": [
      [0, 0.9, 0.86],
      [40, 0.52, 0.62, "down"],
      [105, 0.29, 0.62, "up"],
      [140, 0.8, 0.8],
      [179, 0.8, 0.8]
    ]
  }
}
```

每个点依次指定帧号、距左侧的宽度比例、距顶部的高度比例，以及可选的鼠标操作（`click`、`down` 或 `up`）。按每秒 60 帧计算，从第 0 帧开始，在第 59 到 719 帧之间结束。重复最后一个位置，让观众有时间看清结果。选择能完整放入 1440 × 1000 视口的固定容器，为所有状态留足空间。涉及状态变化的操作请在使用示例数据的演示环境中执行。

```bash
./renderer/node_modules/.bin/playwright install chromium --only-shell
node renderer/capture.mjs capture.json
```

采集脚本会按需新建 `cards/` 和 `demo/` 目录。重新采集前先移走已有的同名目录。检查首帧、操作帧和末帧。确认指针命中目标控件、界面做出响应且取景范围固定。Playwright 分步推进 JavaScript 时间。如果 CSS 或媒体动画的速度有偏差，使用实时录屏。

## 3. 渲染与检查

运行所选模式对应的命令。使用录屏时，将 `demo` 替换为短片路径。

```bash
node renderer/render.mjs wall
node renderer/render.mjs focus demo
```

渲染器会先验证尺寸、帧率和帧数，再替换 `component-wall.mp4` 或 `component-focus.mp4`。两种模式均输出 1920 × 1080、每秒 60 帧的 H.264 无声视频。

- 在 `wall` 模式下，对比开头、中间和结尾。检查卡片边缘是否只沿垂直方向移动、标志淡入后是否固定在中央，以及组件墙是否铺满画面。
- 在 `focus` 模式下，从全景开始跟踪目标卡片。检查镜头推近后是否自然衔接演示、状态变化是否清晰、拉回是否平滑。修复未命中的操作或裁切问题后重新渲染。

交付 MP4 和可编辑项目的位置。说明 `focus` 模式中演示的组件及交互，并标明重建的素材。
