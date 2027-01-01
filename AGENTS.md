# AGENTS.md

This repo ships a collection of agent skills. This file is the single repo guide for agents and human contributors — there is no `CLAUDE.md`; agents that look for one fall back to `AGENTS.md` natively. Inspired by [mattpocock/skills](https://github.com/mattpocock/skills/blob/main/CLAUDE.md), simplified for this repo.

## Repo layout

Each skill lives in its own folder under `skills/`:

```
skills/<skill-name>/
  SKILL.md          # required — the skill itself
  SKILL.zh-CN.md    # required — Simplified Chinese translation, same structure
  references/       # optional — long-form detail the SKILL.md links out to
  scripts/          # optional — runnable helper scripts
  templates/        # optional — JSON templates and schemas
  evals/            # optional — eval cases
```

Outside `skills/`, the repo root holds the READMEs, the manifests (`plugin.json`, `.claude-plugin/marketplace.json`, `skills-lock.json`, `skills.sh.json`), and `scripts/` for repo tooling.

`.agents/skills/` holds internal skills for working on this repo. Never list them in the READMEs or `skills.sh.json`. Set `metadata.internal: true` on the ones we write, or the skills CLI installs them for users.

## Plugin

The repo root is one plugin that ships every skill in `skills/`, so new skills need no manifest change.

- `plugin.json` follows the [Agent Plugins](https://agent-plugins.org) 1.0.0 schema. Codex, Copilot, Antigravity and Devin read it. The release script keeps its `version` equal to the one in `package.json`.
- `.claude-plugin/marketplace.json` lets people install the plugin by repo name. Claude Code needs it because it does not read the root `plugin.json`. Leave `version` out of it, so Claude Code treats each commit as a new version.

## Releases

[tegami](https://tegami.fuma-nama.dev) manages versions. Codex and Copilot users only get updates when the version changes, so any change users should receive needs a changelog file in the same pull request. It needs Node 24.

Run `npm run tegami`, or add `.tegami/<short-name>.md` by hand:

```md
---
packages:
  shadcn-labs-skills: minor
---

### Add the example skill

One or two sentences for users.
```

- Use `minor` for a new skill and `patch` for a fix. Use `major` for a removed or renamed skill.
- On `main`, the Release workflow collects these files into a "Version Packages" pull request. Merging it creates the `v<version>` tag and the GitHub release.
- Never edit `CHANGELOG.md`, `.tegami/publish-lock.yaml`, or the versions in `plugin.json` and `package.json` by hand.

## Skill conventions

- `SKILL.md` starts with frontmatter: `name` and `description`. The description states what the skill is for and when to reach for it — it is what agents match on, so keep it specific.
- Keep `SKILL.md` focused: instructions, not background. Detail goes in `references/`, linked from the skill.

## README sync

Every skill has a matching `### <skill-name>` section in the root `README.md` containing:

1. a one-line description,
2. the install command — `npx skills add https://github.com/shadcn-labs/skills --skill <skill-name>`,
3. the skills.sh install badge, linked to `https://skills.sh/shadcn-labs/skills/<skill-name>`.

Use an existing section as the template. `README.zh-CN.md` mirrors the same sections.

Add every new skill to a group in `skills.sh.json`.

## Translations

English is the source of truth. When `SKILL.md` or `README.md` changes, update its `zh-CN` counterpart by following `.agents/skills/docs-i18n-zh/SKILL.md`. In skill files, the language cross-link goes directly after the frontmatter, never before it.

## Validation

Run `npm ci` once, then `npm run validate` before committing. CI runs the same command on every pull request. It checks frontmatter, translations, evals, JSON, relative links, bundled script paths, the README sections, the `skills.sh.json` groups, the plugin manifests, and pending changelog files.

- `skills/icon-set-generator/scripts/validate_icons.py` is the source of truth for the copy in `skills/icon-set-extend/scripts/`. After editing it, run `python3 scripts/sync_icon_validator.py --write`; run without flags to check for drift.
- Code blocks in `SKILL.zh-CN.md` must match `SKILL.md` exactly, including example values.
- Relative links resolve from the file that contains them.
- The validator cannot tell whether a translation still says the same thing. Re-read it when the English changes.
