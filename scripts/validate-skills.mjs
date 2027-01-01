// Checks every skill against the conventions in AGENTS.md.
// Frontmatter is parsed with `yaml`, the parser the `skills` installer uses,
// so a skill the installer would skip fails here first.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "yaml";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));

const REPO = "https://github.com/shadcn-labs/skills";
const FENCE = /^```[\s\S]*?^```/gm;

const failures = [];
const fail = (file, message) => failures.push(`${file}: ${message}`);
const read = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");

// Tracked and new files, without anything git ignores.
const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
})
  .split("\0")
  .filter((file) => file && existsSync(file));

const skills = readdirSync("skills", { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && files.some((file) => file.startsWith(`skills/${entry.name}/`)))
  .map((entry) => entry.name);

function parseJson(file) {
  try {
    return JSON.parse(read(file));
  } catch (error) {
    fail(file, `invalid JSON: ${error.message}`);
  }
}

function checkFrontmatter(file, skill) {
  const block = read(file).match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!block) return fail(file, "no frontmatter block at the top of the file");

  const doc = parseDocument(block[1], { strict: true, uniqueKeys: true });
  if (doc.errors.length > 0) return fail(file, `frontmatter: ${doc.errors[0].message.split("\n")[0]}`);

  const data = doc.toJS();
  if (data?.name !== skill) fail(file, `frontmatter \`name\` must be "${skill}", the folder name`);
  if (typeof data?.description !== "string" || data.description.trim() === "") {
    fail(file, "frontmatter `description` is missing");
  } else if (data.description.length > 1024) {
    fail(file, `frontmatter \`description\` is ${data.description.length} characters, the limit is 1024`);
  }
}

function checkTranslation(source, translation) {
  const [en, zh] = [read(source), read(translation)];
  if (!en.includes("](SKILL.zh-CN.md)")) fail(source, "missing the link to SKILL.zh-CN.md");
  if (!zh.includes("](SKILL.md)")) fail(translation, "missing the link to SKILL.md");

  const levels = (text) => (text.replace(FENCE, "").match(/^#+(?= )/gm) ?? []).join(" ");
  if (levels(en) !== levels(zh)) fail(translation, "headings do not match the structure of SKILL.md");

  const [enBlocks, zhBlocks] = [en.match(FENCE) ?? [], zh.match(FENCE) ?? []];
  if (enBlocks.length !== zhBlocks.length) {
    fail(translation, `has ${zhBlocks.length} code blocks, SKILL.md has ${enBlocks.length}`);
  } else {
    const index = enBlocks.findIndex((block, i) => block !== zhBlocks[i]);
    if (index !== -1) fail(translation, `code block ${index + 1} differs from SKILL.md`);
  }
}

function checkEvals(file, skill) {
  const data = parseJson(file);
  if (data === undefined) return;
  if (data?.skill_name !== skill) fail(file, `\`skill_name\` must be "${skill}"`);
  if (!Array.isArray(data?.evals) || data.evals.length === 0) return fail(file, "`evals` is empty or missing");

  const ids = new Set();
  for (const item of data.evals) {
    const label = `eval ${item.id}`;
    if (item.id === undefined || ids.has(item.id)) fail(file, `${label}: \`id\` is missing or repeated`);
    ids.add(item.id);
    for (const key of ["prompt", "expected_output"]) {
      if (typeof item[key] !== "string" || item[key].trim() === "") fail(file, `${label}: \`${key}\` is missing`);
    }
    if (!Array.isArray(item.expectations) || item.expectations.length === 0) {
      fail(file, `${label}: \`expectations\` is empty or missing`);
    }
    for (const path of item.files ?? []) {
      if (!existsSync(join("skills", skill, path))) fail(file, `${label}: ${path} does not exist`);
    }
  }
}

function checkLinks(file) {
  const prose = read(file).replace(FENCE, "").replace(/`[^`\n]*`/g, "");
  const targets = [
    ...[...prose.matchAll(/\]\(<?([^)>\s]+)>?(?:\s+"[^"]*")?\)/g)].map((match) => match[1]),
    ...[...prose.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((match) => match[1]),
  ];
  for (const target of targets) {
    if (/^([a-z][a-z\d+.-]*:|#|\/\/)/i.test(target)) continue;
    const path = decodeURIComponent(target.replace(/[?#].*$/, ""));
    if (!existsSync(join(dirname(file), path))) fail(file, `broken link to ${target}`);
  }
}

// Commands name bundled scripts in code, where the link check does not look.
function checkScriptPaths(file, skill) {
  const paths = read(file).matchAll(/(?<![\w./-])(?:\$SKILL_DIR\/)?(scripts\/[\w./-]+\.(?:mjs|cjs|js|ts|py|sh))\b/g);
  for (const path of new Set([...paths].map((match) => match[1]))) {
    if (!existsSync(join("skills", skill, path))) fail(file, `${path} does not exist in this skill`);
  }
}

function checkReadme(file) {
  const sections = new Map();
  for (const section of read(file).split(/^(?=##+ )/m)) {
    const name = section.match(/^### (.+)/)?.[1].trim();
    if (!name) continue;
    if (sections.has(name)) fail(file, `more than one "${name}" section`);
    sections.set(name, section);
  }
  for (const name of sections.keys()) {
    if (!skills.includes(name)) fail(file, `"${name}" section has no matching skill`);
  }
  for (const skill of skills) {
    const section = sections.get(skill);
    if (!section) {
      fail(file, `no "### ${skill}" section`);
      continue;
    }
    if (!section.split("\n").includes(`npx skills add ${REPO} --skill ${skill}`)) {
      fail(file, `"${skill}" section has no install command`);
    }
    if (!section.includes(`](https://skills.sh/shadcn-labs/skills/${skill})`)) {
      fail(file, `"${skill}" section has no skills.sh badge`);
    }
  }
}

function checkGroups(file) {
  const data = parseJson(file);
  if (data === undefined) return;
  const grouped = (data.groupings ?? []).flatMap((group) => group.skills);
  for (const skill of skills) {
    const count = grouped.filter((name) => name === skill).length;
    if (count !== 1) fail(file, `"${skill}" must be in exactly one group, found in ${count}`);
  }
  for (const name of new Set(grouped)) {
    if (!skills.includes(name)) fail(file, `"${name}" has no matching skill`);
  }
}

for (const skill of skills) {
  const source = `skills/${skill}/SKILL.md`;
  const translation = `skills/${skill}/SKILL.zh-CN.md`;
  const evals = `skills/${skill}/evals/evals.json`;

  if (!existsSync(source)) {
    fail(source, "missing");
    continue;
  }
  checkFrontmatter(source, skill);
  if (existsSync(translation)) {
    checkFrontmatter(translation, skill);
    checkTranslation(source, translation);
  } else {
    fail(translation, "missing");
  }
  if (existsSync(evals)) checkEvals(evals, skill);
}

for (const file of files) {
  const [root, skill, ...rest] = file.split("/");
  const inSkill = root === "skills" && rest.length > 0;
  // Eval fixtures are sample projects and can be broken on purpose.
  if (inSkill && rest[0] === "evals" && rest[1] === "files") continue;

  if (file.endsWith(".md") && (inSkill || !file.includes("/"))) checkLinks(file);
  if (inSkill && /^(SKILL(\.zh-CN)?\.md|references\/.+\.md)$/.test(rest.join("/"))) checkScriptPaths(file, skill);
  // tsconfig files allow comments. evals.json and skills.sh.json are parsed by their own checks.
  if (
    file.endsWith(".json") &&
    (inSkill || !file.includes("/")) &&
    !/^tsconfig.*\.json$/.test(basename(file)) &&
    rest.join("/") !== "evals/evals.json" &&
    file !== "skills.sh.json"
  ) {
    parseJson(file);
  }
}

checkReadme("README.md");
checkReadme("README.zh-CN.md");
checkGroups("skills.sh.json");

if (failures.length > 0) {
  console.error(failures.join("\n"));
  console.error(`\n${failures.length} problem(s) found. AGENTS.md describes the conventions.`);
  process.exit(1);
}
console.log(`${skills.length} skills are valid`);
