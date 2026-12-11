import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [milestone, destination] = process.argv.slice(2)
if (!/^[MCS](0|[1-9]\d*)$/.test(milestone ?? '') || !destination) {
  throw Error('Uso: node scripts/commit-preview.mjs C1 /percorso/worktree-gh-pages')
}
const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const source = git(process.cwd(), 'rev-parse', '--show-toplevel')
const pages = git(resolve(destination), 'rev-parse', '--show-toplevel')
if (source === pages || git(pages, 'branch', '--show-current') !== 'gh-pages') {
  throw Error('La destinazione deve essere un worktree separato del branch gh-pages.')
}
if (git(source, 'status', '--porcelain') || git(pages, 'status', '--porcelain')) {
  throw Error('Sono presenti modifiche locali. Usa worktree puliti per identificare la revisione pubblicata.')
}

const revision = git(source, 'rev-parse', 'HEAD')
execFileSync('npm', ['run', 'build'], { cwd: source, stdio: 'inherit' })
const archive = join(pages, 'milestones')
const folder = milestone.toLowerCase()
if (milestone.startsWith('S') && existsSync(join(archive, folder))) throw Error('Questa anteprima sandbox esiste già.')
mkdirSync(archive, { recursive: true })
cpSync(join(source, 'dist'), join(archive, folder), { recursive: true })

// Serve the latest game at the project URL. Its assets live with its snapshot.
if (!milestone.startsWith('S')) {
  const latest = readdirSync(archive, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && /^[mc](0|[1-9]\d*)$/.test(entry.name))
    .map(entry => entry.name)
    .sort((a, b) => Number(b.startsWith('c')) - Number(a.startsWith('c')) || Number(b.slice(1)) - Number(a.slice(1)))[0]
  const index = readFileSync(join(archive, latest, 'index.html'), 'utf8')
  if (!index.includes('<head>')) throw Error('La build non contiene il documento HTML previsto.')
  writeFileSync(join(pages, 'index.html'), index.replace('<head>', `<head>\n  <base href="./milestones/${latest}/">`))
}
if (!existsSync(join(pages, '.nojekyll'))) writeFileSync(join(pages, '.nojekyll'), '')
git(pages, 'add', '--', '.nojekyll', 'index.html', `milestones/${folder}`)
if (git(pages, 'diff', '--cached', '--name-only')) {
  console.log(git(pages, 'commit', '-m', `Preview ${milestone} (${revision.slice(0, 7)})`, '-m', `Source: ${revision}`))
} else {
  console.log(`Anteprima ${milestone} già aggiornata.`)
}
