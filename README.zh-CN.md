<p align="center">
  <img src="./assets/gh.png" alt="Shadcn Labs Skills banner" />
</p>

<h1 align="center">Skills</h1>

<p align="center">
  <a href="https://github.com/shadcn-labs/skills"><img src="https://img.shields.io/github/stars/shadcn-labs/skills?style=flat&amp;label=%E2%98%85&amp;color=08C" alt="GitHub Star 数" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-08C?style=flat" alt="许可证: MIT" /></a>
  <a href="https://discord.gg/N6G36KhYK4"><img src="https://img.shields.io/badge/Discord-5865F2?logo=discord&logoColor=white" alt="加入 Shadcn Labs Discord" /></a>
  <a href="https://x.com/shadcnlabs"><img src="https://img.shields.io/badge/X-000000?logo=x&logoColor=white" alt="在 X 上关注 Shadcn Labs" /></a>
  <a href="https://bsky.app/profile/shadcnlabs.bsky.social"><img src="https://img.shields.io/badge/Bluesky-0285FF?logo=bluesky&logoColor=white" alt="在 Bluesky 上关注 Shadcn Labs" /></a>
  <a href="https://www.reddit.com/r/shadcnlabs/"><img src="https://img.shields.io/badge/Reddit-FF4500?logo=reddit&logoColor=white" alt="加入 Reddit r/shadcnlabs" /></a>
</p>

<p align="center">
  <sub><a href="./README.md">English</a></sub>
</p>

<div align="center">

面向 [Shadcn Labs](https://shadcnlabs.com) 的 Agent skills，可通过 [skills CLI](https://github.com/vercel-labs/skills) 安装。

</div>

## 安装

```bash
npx skills add shadcn-labs/skills
```

此方式适用于 OpenCode、Cursor、Windsurf 及大多数其他 agent。部分 agent 也可以直接安装。每个 agent 只选一种方式，否则每个 skill 都会出现两次。

### 插件

Claude Code

```bash
claude plugin install shadcn-labs-skills --marketplace shadcn-labs/skills
```

Codex

```bash
codex plugin marketplace add shadcn-labs/skills
codex plugin add shadcn-labs-skills@shadcn-labs
```

GitHub Copilot CLI

```bash
copilot plugin marketplace add shadcn-labs/skills
copilot plugin install shadcn-labs-skills@shadcn-labs
```

Antigravity CLI

```bash
agy plugin install https://github.com/shadcn-labs/skills
```

### 其他 agent

Gemini CLI

```bash
gemini skills install https://github.com/shadcn-labs/skills.git --path skills
```

Pi

```bash
pi install git:github.com/shadcn-labs/skills
```

Cline

```bash
cline skill install shadcn-labs/skills
```

Hermes 只读取全局安装的 skills，因此请保留 `-g`。

```bash
npx skills add shadcn-labs/skills -a hermes-agent -g
```

## Skills 概览

### launch-shadcn-registry

校验并发布自定义 shadcn/ui registry——通过目录级 pull request、社区收录以及针对各平台的发帖草稿完成上线。

```bash
npx skills add https://github.com/shadcn-labs/skills --skill launch-shadcn-registry
```

[![launch-shadcn-registry](https://shieldcn.dev/skills/installs/shadcn-labs/skills/launch-shadcn-registry.svg?variant=branded&size=xs&label=launch-shadcn-registry)](https://skills.sh/shadcn-labs/skills/launch-shadcn-registry)

### component-wall

提供 UI 组件库网址，即可让组件墙在居中的标志后方垂直滚动，或推近镜头演示图表交互，也可以一次生成两种视频。还支持截图和录屏。

```bash
npx skills add https://github.com/shadcn-labs/skills --skill component-wall
```

[![component-wall](https://shieldcn.dev/skills/installs/shadcn-labs/skills/component-wall.svg?variant=branded&size=xs&label=component-wall)](https://skills.sh/shadcn-labs/skills/component-wall)

### launch-film

用网站链接或品牌代码库制作 34 秒的发布短片。逐镜头重现 [muse-film](https://github.com/AatmanAJ/muse-film)，换上网站自己的主题配色和文字，把标志或吉祥物做成真实的 3D 物件，配上实拍素材，每次切换都有音效。

```bash
npx skills add https://github.com/shadcn-labs/skills --skill launch-film
```

[![launch-film](https://shieldcn.dev/skills/installs/shadcn-labs/skills/launch-film.svg?variant=branded&size=xs&label=launch-film)](https://skills.sh/shadcn-labs/skills/launch-film)

### logo-rush

把网站或品牌标志制作成七秒快切短片。界面、手机主页、纹理与故障文字在标志背后快速切换，标志始终居中，最后滑向一侧，与品牌名组合定格。

```bash
npx skills add https://github.com/shadcn-labs/skills --skill logo-rush
```

[![logo-rush](https://shieldcn.dev/skills/installs/shadcn-labs/skills/logo-rush.svg?variant=branded&size=xs&label=logo-rush)](https://skills.sh/shadcn-labs/skills/logo-rush)

### post-jump

只需提供网站链接或品牌代码库。技能会提取标志、生成模拟帖子，让贴纸跳进转发箭头、旋转并抓住爱心。无需提供推文或视频。

```bash
npx skills add https://github.com/shadcn-labs/skills --skill post-jump
```

[![post-jump](https://shieldcn.dev/skills/installs/shadcn-labs/skills/post-jump.svg?variant=branded&size=xs&label=post-jump)](https://skills.sh/shadcn-labs/skills/post-jump)

### mastra-file-agents

将 Mastra agents 从 `Mastra({ agents })` 映射结构迁移为 `src/mastra/agents/` 下「每个 agent 一个目录」的组织方式。

```bash
npx skills add https://github.com/shadcn-labs/skills --skill mastra-file-agents
```

[!astra-file-agents](https://shieldcn.dev/skills/installs/shadcn-labs/skills/mastra-file-agents.svg?variant=branded&size=xs&label=mastra-file-agents)](https://skills.sh/shadcn-labs/skills/mastra-file-agents)

### tailwind-to-stylex

将 TailwindCSS 工具类迁移至 StyleX：把每个 class 解析为 CSS，用 `stylex.create` 重塑样式，再通过 `stylex.props` 或 `stylex.attrs` 应用。

```bash
npx skills add https://github.com/shadcn-labs/skills --skill tailwind-to-stylex
```

[![tailwind-to-stylex](https://shieldcn.dev/skills/installs/shadcn-labs/skills/tailwind-to-stylex.svg?variant=branded&size=xs&label=tailwind-to-stylex)](https://skills.sh/shadcn-labs/skills/tailwind-to-stylex)

### icon-set-generator

绘制一套真正「成套」的自定义 SVG 图标——锁定样式规范、光学尺寸包络、可复用部件库，并附带校验器与预览页。

```bash
npx skills add https://github.com/shadcn-labs/skills --skill icon-set-generator
```

[![icon-set-generator](https://shieldcn.dev/skills/installs/shadcn-labs/skills/icon-set-generator.svg?variant=branded&size=xs&label=icon-set-generator)](https://skills.sh/shadcn-labs/skills/icon-set-generator)

### icon-set-audit

审计现有 SVG 图标集的一致性——规范漂移、复用部件发散、近似重复、光学尺寸离群项——并按优先级给出修复清单。

```bash
npx skills add https://github.com/shadcn-labs/skills --skill icon-set-audit
```

[![icon-set-audit](https://shieldcn.dev/skills/installs/shadcn-labs/skills/icon-set-audit.svg?variant=branded&size=xs&label=icon-set-audit)](https://skills.sh/shadcn-labs/skills/icon-set-audit)

### icon-set-extend

向现有图标集新增图标，做到与原作难以区分——从文件自动推断样式规范与共享部件，支持 Lucide、Heroicons、Phosphor 等。

```bash
npx skills add https://github.com/shadcn-labs/skills --skill icon-set-extend
```

[![icon-set-extend](https://shieldcn.dev/skills/installs/shadcn-labs/skills/icon-set-extend.svg?variant=branded&size=xs&label=icon-set-extend)](https://skills.sh/shadcn-labs/skills/icon-set-extend)

## 许可证

基于 [MIT 许可证](LICENSE) 发布。
