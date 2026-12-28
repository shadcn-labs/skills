import {execFileSync, execSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {copyFile, mkdir, mkdtemp, readdir} from 'node:fs/promises'
import {join, resolve} from 'node:path'
import {readOptions} from './options.mjs'

const {columns, logo, theme, positionals} = readOptions({website: true})
const [input, mode = 'wall'] = positionals
if (positionals.length > 2 || !URL.canParse(input) || !/^https?:$/.test(new URL(input).protocol) ||
    !['wall', 'focus', 'both'].includes(mode)) {
  throw Error('Usage: node website.mjs <website URL> [wall|focus|both] [--columns N] [--logo mark|full] [--theme light|dark]')
}

// Keep the installed skill read-only and isolate assets across runs.
const project = await mkdtemp(resolve('component-wall-'))
console.log('Project:', project)
const renderer = join(project, 'renderer')
await mkdir(renderer)
for (const file of await readdir(import.meta.dirname)) {
  if (file.endsWith('.mjs') || file === 'package.json' || file === 'package-lock.json') {
    await copyFile(join(import.meta.dirname, file), join(renderer, file))
  }
}
const options = {cwd: project, stdio: 'inherit'}
// Windows installs npm as a .cmd shim. Only this fixed command needs a shell.
execSync('npm ci --include=dev --ignore-scripts --no-audit --no-fund', {
  ...options, cwd: renderer,
})
function run(...args) {
  execFileSync(process.execPath, args, options)
}
run('renderer/node_modules/playwright/cli.js', 'install', 'chromium', '--only-shell')
run('renderer/discover.mjs', input, mode, logo, theme)
const renderOptions = ['--columns', String(columns), '--theme', theme]
if (mode !== 'focus') run('renderer/render.mjs', 'wall', ...renderOptions)
if (mode !== 'wall') {
  if (!existsSync(join(project, 'demo', '0.png'))) {
    throw Error('Wall video saved. Focus skipped because no chart responded to hover.')
  }
  run('renderer/render.mjs', 'focus', 'demo', ...renderOptions)
}
