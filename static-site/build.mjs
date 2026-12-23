import { backup, DatabaseSync } from 'node:sqlite'
import { spawnSync } from 'node:child_process'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const dir = path.dirname(fileURLToPath(import.meta.url))
const root = path.dirname(dir)
dotenv.config({ path: path.join(root, '.env') })
const database = process.env.DATABASE_URL || 'file:./clicks-and-queries.db'
if (!database.startsWith('file:') || database.includes('?')) throw new Error('Static export requires a local SQLite file URL without query parameters.')
const source = path.resolve(root, database.slice(5))
const work = path.join(dir, '.build-db')
await rm(work, { recursive: true, force: true })
await mkdir(work, { recursive: true })
const snapshot = path.join(work, 'snapshot.db')
const db = new DatabaseSync(source, { readOnly: true })
try { await backup(db, snapshot) } finally { db.close() }

try {
  await mkdir(path.join(dir, 'public', 'brand'), { recursive: true })
  await cp(path.join(root, 'public', 'brand', 'clicks-and-queries-mark.svg'), path.join(dir, 'public', 'brand', 'clicks-and-queries-mark.svg'))
  const result = spawnSync(process.execPath, [path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next'), 'build', '--webpack'], {
    cwd: dir, stdio: 'inherit', env: { ...process.env, DATABASE_URL: `file:${snapshot.replaceAll('\\', '/')}`, NODE_OPTIONS: '--no-deprecation --max-old-space-size=8000' },
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`Static build failed (${result.status}).`)

  const out = path.join(dir, 'out')
  // GitHub Pages must serve Next's underscore-prefixed asset directory.
  await writeFile(path.join(out, '.nojekyll'), '')
  // Custom domain for GitHub Pages (https://clicksandqueries.com).
  await writeFile(path.join(out, 'CNAME'), 'clicksandqueries.com\n')
  const licenses = path.join(out, 'licenses', 'fonts')
  await mkdir(licenses, { recursive: true })
  for (const name of ['InstrumentSans-OFL.txt', 'IBMPlexMono-OFL.txt', 'BricolageGrotesque-OFL.txt']) {
    await cp(path.join(dir, 'fonts', name), path.join(licenses, name))
  }
  async function htmlFiles(folder) {
    const entries = await readdir(folder, { withFileTypes: true })
    return (await Promise.all(entries.map(e => e.isDirectory() ? htmlFiles(path.join(folder, e.name)) : e.name.endsWith('.html') ? [path.join(folder, e.name)] : []))).flat()
  }
  const references = new Set()
  for (const file of await htmlFiles(out)) {
    const html = await readFile(file, 'utf8')
    for (const match of html.matchAll(/(?:href|src)=["'](?:https?:\/\/[^/"']+)?\/api\/media\/file\/([^"'?#]+)[^"']*["']/g)) {
      const name = decodeURIComponent(match[1]).replace(/\/+$/, '')
      if (!name || name !== path.basename(name) || name.includes('\\')) throw new Error(`Unsafe media filename: ${name}`)
      references.add(name)
    }
  }
  const dest = path.join(out, 'api', 'media', 'file')
  if (references.size) await mkdir(dest, { recursive: true })
  for (const name of references) await cp(path.join(root, 'media', name), path.join(dest, name), { errorOnExist: true })
  console.log(`Static export complete: ${out} (${references.size} referenced media files)`)
} finally {
  await rm(work, { recursive: true, force: true })
}
