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
const PLUGIN_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json";
// The 1.0.0 schema allows no other top-level keys.
const PLUGIN_KEYS = [
  "$schema",
  "name",
  "version",
  "description",
  "author",
  "homepage",
  "repository",
  "license",
  "keywords",
  "extensions",
];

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
  checkCodeBlocks(source, translation);
}

function checkCodeBlocks(source, translation) {
  const [enBlocks, zhBlocks] = [source, translation].map((file) => read(file).match(FENCE) ?? []);
  const name = basename(source);
  if (enBlocks.length !== zhBlocks.length) {
    fail(translation, `has ${zhBlocks.length} code blocks, ${name} has ${enBlocks.length}`);
  } else {
    const index = enBlocks.findIndex((block, i) => block !== zhBlocks[i]);
    if (index !== -1) fail(translation, `code block ${index + 1} differs from ${name}`);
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
  // Skill sections sit under the second `##` heading, after the install guide.
  const overview = read(file).split(/^(?=## )/m)[2] ?? "";
  for (const section of overview.split(/^(?=### )/m)) {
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

function checkPlugin(file, marketplaceFile) {
  const plugin = parseJson(file);
  const marketplace = parseJson(marketplaceFile);
  const version = parseJson("package.json")?.version;
  if (!plugin || !marketplace) return;

  if (plugin.$schema !== PLUGIN_SCHEMA) fail(file, `\`$schema\` must be ${PLUGIN_SCHEMA}`);
  for (const key of Object.keys(plugin)) {
    if (!PLUGIN_KEYS.includes(key)) fail(file, `\`${key}\` is not in the Agent Plugins schema`);
  }
  if (plugin.version !== version) fail(file, `\`version\` is ${plugin.version}, package.json has ${version}`);

  const entry = marketplace.plugins?.find((item) => item.name === plugin.name);
  if (!entry) return fail(marketplaceFile, `no entry for the "${plugin.name}" plugin`);
  if (entry.source !== "./") fail(marketplaceFile, `"${plugin.name}" \`source\` must be "./"`);
  if (entry.version !== undefined) fail(marketplaceFile, `"${plugin.name}" must not set \`version\``);
}

// tegami ignores a changelog file it cannot match to the plugin, so a typo would lose the release note.
function checkChangelogs(plugin) {
  for (const file of files) {
    if (!/^\.tegami\/[^/]+\.md$/.test(file)) continue;
    const block = read(file).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)/);
    const packages = block && parseDocument(block[1]).toJS()?.packages;
    const names = Array.isArray(packages) ? packages : Object.keys(packages ?? {});
    if (names.length !== 1 || names[0] !== plugin) fail(file, `\`packages\` must list only "${plugin}"`);
    else if (!/^#{1,3} \S/m.test(block[2])) fail(file, "needs a `###` heading");
    else if (!Array.isArray(packages) && !["major", "minor", "patch"].includes(packages[plugin])) {
      fail(file, `"${plugin}" must be major, minor or patch`);
    }
  }
}

// The skills CLI also looks in .agents/skills. It skips vendored skills listed in skills-lock.json.
function checkInternalSkills() {
  const vendored = parseJson("skills-lock.json")?.skills ?? {};
  for (const file of files) {
    const name = file.match(/^\.agents\/skills\/([^/]+)\/SKILL\.md$/)?.[1];
    if (!name || Object.hasOwn(vendored, name)) continue;
    const block = read(file).match(/^---\n([\s\S]*?)\n---(?:\n|$)/)?.[1] ?? "";
    if (parseDocument(block).toJS()?.metadata?.internal !== true) {
      fail(file, "needs `metadata.internal: true`, or the skills CLI installs it for users");
    }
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
    !["skills.sh.json", "skills-lock.json", "plugin.json", "package.json"].includes(file)
  ) {
    parseJson(file);
  }
}

checkReadme("README.md");
checkReadme("README.zh-CN.md");
checkCodeBlocks("README.md", "README.zh-CN.md");
checkPlugin("plugin.json", ".claude-plugin/marketplace.json");
checkInternalSkills();
checkChangelogs("shadcn-labs-skills");
checkGroups("skills.sh.json");

if (failures.length > 0) {
  console.error(failures.join("\n"));
  console.error(`\n${failures.length} problem(s) found. AGENTS.md describes the conventions.`);
  process.exit(1);
}
console.log(`${skills.length} skills are valid`);
