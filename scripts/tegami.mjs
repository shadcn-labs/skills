// Release script. `npm run tegami` writes a changelog file, and the Release workflow runs `tegami ci`.
// The plugin is released as a git tag and a GitHub release. Nothing is published to npm.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { WorkspacePackage, tegami } from "tegami";
import { runCli } from "tegami/cli";
import { simpleGenerator } from "tegami/generators/simple";
import { GitTagPublishTask } from "tegami/plugins/git";
import { github } from "tegami/plugins/github";

const root = fileURLToPath(new URL("..", import.meta.url));

class PluginPackage extends WorkspacePackage {
  manager = "plugin";
  path = root;

  constructor({ name, version }) {
    super();
    this.name = name;
    this.version = version;
  }
}

class PluginPublishTask extends GitTagPublishTask {}

async function setVersion(file, version) {
  const path = join(root, file);
  const source = await readFile(path, "utf8");
  await writeFile(path, source.replace(/("version":\s*")[^"]*/, `$1${version}`));
}

const plugin = {
  name: "agent-plugin",
  async resolve() {
    this.graph.add(new PluginPackage(JSON.parse(await readFile(join(root, "plugin.json"), "utf8"))));
  },
  // Runs after the built-in npm plugin, which writes package.json with the old version.
  // It updates package-lock.json from package.json later.
  async applyDraft(draft) {
    for (const pkg of this.graph.getPackages()) {
      const version = draft.getPackageDraft(pkg.id)?.bumpVersion(pkg);
      if (!version || version === pkg.version) continue;
      pkg.version = version;
      await setVersion("plugin.json", version);
      await setVersion("package.json", version);
    }
  },
  initPublishPlan({ plan }) {
    for (const [id, release] of plan.packages) release.git = { tag: `v${this.graph.get(id).version}` };
  },
  publishPreflight({ pkg }) {
    return { shouldPublish: pkg instanceof PluginPackage };
  },
  publishTasks({ plan }) {
    return plan.getPackagesToPublish().map((pkg) => new PluginPublishTask(pkg));
  },
};

// The usual changelog entry, headed by the version alone: v1.2.3.
const generator = {
  async generate(options) {
    const entry = await simpleGenerator().generate.call(this, options);
    return entry.replace(/^## .*/, `## v${options.pkg.version}`);
  },
};

await runCli(
  tegami({
    cwd: root,
    generator,
    // package.json is private and only holds tooling. The plugin above is what gets released.
    ignore: ["npm:@shadcn-labs/skills"],
    plugins: [
      plugin,
      github({
        repo: "shadcn-labs/skills",
        versionPr: { base: "main" },
        // Releases are named after their tag: v1.2.3.
        release: { create: ({ tag }) => ({ title: tag }) },
      }),
    ],
  }),
);
