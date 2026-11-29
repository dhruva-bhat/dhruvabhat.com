// Builds the Agents New Tab extension into tools/agents-new-tab/dist (load it as an unpacked extension).
// The page is plain HTML, CSS and ES modules, so building is just copying them next to the manifest.
import { cpSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repo = resolve(here, '../..')
const dist = join(here, 'dist')

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })
for (const asset of ['manifest.json', 'newtab.html', 'newtab.css', 'src', 'icons']) cpSync(join(here, asset), join(dist, asset), { recursive: true })
console.log(`Built ${relative(repo, dist)}`)

// `--dia` also copies the page to where DiaTweaks' Agents Background tweak loads it from.
if (process.argv.includes('--dia')) {
  const target = join(homedir(), 'Library/Application Support/DiaPatches/NewTabAgents')
  rmSync(target, { recursive: true, force: true })
  cpSync(dist, target, { recursive: true })
  console.log(`Copied to ${target}`)
}
