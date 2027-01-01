<p align="center">
  <img src="./assets/gh.png" alt="Shadcn Labs Skills banner" />
</p>

<h1 align="center">Skills</h1>

<p align="center">
  <a href="https://github.com/shadcn-labs/skills"><img src="https://img.shields.io/github/stars/shadcn-labs/skills?style=flat&amp;label=%E2%98%85&amp;color=08C" alt="GitHub Stars" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-08C?style=flat" alt="License: MIT" /></a>
  <a href="https://discord.gg/N6G36KhYK4"><img src="https://img.shields.io/badge/Discord-5865F2?logo=discord&logoColor=white" alt="Join Shadcn Labs Discord" /></a>
  <a href="https://x.com/shadcnlabs"><img src="https://img.shields.io/badge/X-000000?logo=x&logoColor=white" alt="Follow Shadcn Labs on X" /></a>
  <a href="https://bsky.app/profile/shadcnlabs.bsky.social"><img src="https://img.shields.io/badge/Bluesky-0285FF?logo=bluesky&logoColor=white" alt="Follow Shadcn Labs on Bluesky" /></a>
  <a href="https://www.reddit.com/r/shadcnlabs/"><img src="https://img.shields.io/badge/Reddit-FF4500?logo=reddit&logoColor=white" alt="Join r/shadcnlabs on Reddit" /></a>
</p>

<p align="center">
  <sub><a href="./README.zh-CN.md">中文</a></sub>
</p>

<div align="center">

Agent skills for [Shadcn Labs](https://shadcnlabs.com). Install with the [skills CLI](https://github.com/vercel-labs/skills).

</div>

## Install

```bash
npx skills add shadcn-labs/skills
```

This works for OpenCode, Cursor, Windsurf and most other agents. Some agents can also install the skills directly. Pick one route per agent, or you get every skill twice.

### Plugins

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

### Other agents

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

Hermes only reads skills installed globally, so keep the `-g`.

```bash
npx skills add shadcn-labs/skills -a hermes-agent -g
```

## Skill overview

### launch-shadcn-registry

Validate and launch a custom shadcn/ui registry through directory pull requests, community listings, and platform-specific post drafts.

```bash
npx skills add https://github.com/shadcn-labs/skills --skill launch-shadcn-registry
```

[![launch-shadcn-registry](https://shieldcn.dev/skills/installs/shadcn-labs/skills/launch-shadcn-registry.svg?variant=branded&size=xs&label=launch-shadcn-registry)](https://skills.sh/shadcn-labs/skills/launch-shadcn-registry)

### component-wall

Give the skill a UI library URL to scroll its components behind a centered logo, zoom into a live chart interaction, or render both videos. It also accepts screenshots and recordings.

```bash
npx skills add https://github.com/shadcn-labs/skills --skill component-wall
```

[![component-wall](https://shieldcn.dev/skills/installs/shadcn-labs/skills/component-wall.svg?variant=branded&size=xs&label=component-wall)](https://skills.sh/shadcn-labs/skills/component-wall)

### launch-film

Make a 34-second launch film from a website or brand codebase. It follows [muse-film](https://github.com/AatmanAJ/muse-film) shot for shot, in the site's own theme and words, with its logo or mascot as real 3D objects, filmed people, and a sound on every cut.

```bash
npx skills add https://github.com/shadcn-labs/skills --skill launch-film
```

[![launch-film](https://shieldcn.dev/skills/installs/shadcn-labs/skills/launch-film.svg?variant=branded&size=xs&label=launch-film)](https://skills.sh/shadcn-labs/skills/launch-film)

### logo-rush

Turn a website or brand mark into a seven-second logo montage. The mark stays centered through rapid UI cuts, phone profiles, textures and a type glitch, then slides into the wordmark.

```bash
npx skills add https://github.com/shadcn-labs/skills --skill logo-rush
```

[![logo-rush](https://shieldcn.dev/skills/installs/shadcn-labs/skills/logo-rush.svg?variant=branded&size=xs&label=logo-rush)](https://skills.sh/shadcn-labs/skills/logo-rush)

### post-jump

Give it a website URL or a brand codebase. It finds the logo, builds a mock post, and animates the sticker jumping through the repost arrows and grabbing the heart. No tweet or source video needed.

```bash
npx skills add https://github.com/shadcn-labs/skills --skill post-jump
```

[![post-jump](https://shieldcn.dev/skills/installs/shadcn-labs/skills/post-jump.svg?variant=branded&size=xs&label=post-jump)](https://skills.sh/shadcn-labs/skills/post-jump)

### mastra-file-agents

Migrate Mastra agents from a `Mastra({ agents })` map to one directory per agent under `src/mastra/agents/`.

```bash
npx skills add https://github.com/shadcn-labs/skills --skill mastra-file-agents
```

[![mastra-file-agents](https://shieldcn.dev/skills/installs/shadcn-labs/skills/mastra-file-agents.svg?variant=branded&size=xs&label=mastra-file-agents)](https://skills.sh/shadcn-labs/skills/mastra-file-agents)

### tailwind-to-stylex

Migrate TailwindCSS utilities to StyleX by resolving each class to CSS, reshaping it with `stylex.create`, and applying it through `stylex.props` or `stylex.attrs`.

```bash
npx skills add https://github.com/shadcn-labs/skills --skill tailwind-to-stylex
```

[![tailwind-to-stylex](https://shieldcn.dev/skills/installs/shadcn-labs/skills/tailwind-to-stylex.svg?variant=branded&size=xs&label=tailwind-to-stylex)](https://skills.sh/shadcn-labs/skills/tailwind-to-stylex)

### icon-set-generator

Draw a custom SVG icon set that actually looks like a set — locked style spec, optical size envelopes, a reusable-parts registry, plus a validator and a preview page.

```bash
npx skills add https://github.com/shadcn-labs/skills --skill icon-set-generator
```

[![icon-set-generator](https://shieldcn.dev/skills/installs/shadcn-labs/skills/icon-set-generator.svg?variant=branded&size=xs&label=icon-set-generator)](https://skills.sh/shadcn-labs/skills/icon-set-generator)

### icon-set-audit

Audit an existing SVG icon set for consistency — spec drift, divergent recurring parts, near-duplicates, optical size outliers — and report what to fix in priority order.

```bash
npx skills add https://github.com/shadcn-labs/skills --skill icon-set-audit
```

[![icon-set-audit](https://shieldcn.dev/skills/installs/shadcn-labs/skills/icon-set-audit.svg?variant=branded&size=xs&label=icon-set-audit)](https://skills.sh/shadcn-labs/skills/icon-set-audit)

### icon-set-extend

Add icons to an existing set so they're indistinguishable from the originals — infers the spec and shared parts from the files, including for Lucide, Heroicons, Phosphor and friends.

```bash
npx skills add https://github.com/shadcn-labs/skills --skill icon-set-extend
```

[![icon-set-extend](https://shieldcn.dev/skills/installs/shadcn-labs/skills/icon-set-extend.svg?variant=branded&size=xs&label=icon-set-extend)](https://skills.sh/shadcn-labs/skills/icon-set-extend)

## License

Published under the [MIT license](LICENSE).

