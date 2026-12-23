import 'dotenv/config'

import crypto from 'crypto'
import fs from 'fs/promises'
import path from 'path'
import { getPayload, type Payload } from 'payload'

import { slugify } from '../lib/slug'
import config from '../payload.config'
import { parseMeasurementArticle, type ParsedMeasurement } from './legacy/measurement'
import { parseHomepage, type ParsedHomepage } from './legacy/site'
import { replaceBlockField } from './legacy/shared'

type CliOptions = {
  dryRun: boolean
  updateExisting: boolean
  article: 'measurement'
}

const POST_SLUG = 'analytics-measurement-plan'
const POST_ORDER = 10

function parseArgs(argv: string[]): CliOptions {
  const args = argv.filter((arg) => arg !== '--')
  let dryRun = false
  let updateExisting = false
  let article = 'measurement'

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    if (arg === '--dry-run') dryRun = true
    else if (arg === '--update-existing') updateExisting = true
    else if (arg === '--article') {
      article = args[i + 1] || ''
      i += 1
    } else if (arg.startsWith('--article=')) {
      article = arg.slice('--article='.length)
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }

  if (article !== 'measurement') {
    throw new Error(
      `Stage 1 imports only the measurement-plan article. Received --article=${article}. Articles 2 and 3 will be added after review.`,
    )
  }

  return { dryRun, updateExisting, article }
}

function sha256(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex')
}

function escapeCsv(value: unknown): string {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * Recreate the CSV template from the literal row array inside the source
 * article. This parses the array as JSON; it never executes the source script.
 */
function buildTemplateCsv(html: string) {
  const match = html.match(/var rows = (\[[\s\S]*?\]);\s*function esc\b/)
  if (!match) throw new Error('Could not find the literal CSV rows array in article 1.html')

  const rows = JSON.parse(match[1]) as string[][]
  if (!Array.isArray(rows) || rows.length !== 7) {
    throw new Error(`Unexpected CSV template row count: ${rows.length}`)
  }
  if (!rows.every((row) => Array.isArray(row) && row.length === 12)) {
    throw new Error('CSV template rows are not all 12 columns wide')
  }
  const exampleRows = rows.slice(1).filter((row) => row.some((cell) => cell !== '')).length
  const blankRows = rows.slice(1).filter((row) => row.every((cell) => cell === '')).length
  if (exampleRows !== 3 || blankRows !== 3) {
    throw new Error(`Unexpected CSV template layout: ${exampleRows} example rows, ${blankRows} blank rows`)
  }

  const csv = '\uFEFF' + rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n')
  const bytes = Buffer.from(csv, 'utf8')
  return {
    filename: 'analytics-measurement-plan-template.csv',
    rows,
    columns: rows[0].length,
    exampleRows,
    blankRows,
    bytes,
    sha256: sha256(bytes),
  }
}

async function findOne(
  payload: Payload,
  collection: 'categories' | 'authors' | 'posts' | 'media',
  field: string,
  value: string,
) {
  const result = await payload.find({
    collection,
    where: { [field]: { equals: value } },
    limit: 1,
    pagination: false,
    depth: 0,
    draft: collection === 'posts',
    overrideAccess: true,
  })
  return result.docs[0] || null
}

type ImportSummary = {
  siteSettings: string
  category: string
  author: string
  media: string
  post: string
  categoryId?: number
  authorId?: number
  mediaId?: number
  postId?: number
}

async function upsertSiteSettings(
  payload: Payload,
  settings: ParsedHomepage['settings'],
  options: CliOptions,
): Promise<string> {
  const existing: any = await payload.findGlobal({
    slug: 'site-settings',
    depth: 0,
    overrideAccess: true,
  })
  const hasSaved = Boolean(existing?.brand?.brandName)

  if (!hasSaved) {
    if (options.dryRun) return 'would seed from homepage'
    await payload.updateGlobal({
      slug: 'site-settings',
      data: settings as any,
      depth: 0,
      overrideAccess: true,
    })
    return 'seeded from homepage'
  }

  if (options.updateExisting) {
    if (options.dryRun) return 'would refresh from homepage (--update-existing)'
    await payload.updateGlobal({
      slug: 'site-settings',
      data: settings as any,
      depth: 0,
      overrideAccess: true,
    })
    return 'refreshed from homepage (--update-existing)'
  }

  return 'existing (kept; use --update-existing to refresh)'
}

async function upsertCategory(
  payload: Payload,
  parsed: ParsedMeasurement,
  options: CliOptions,
): Promise<{ id?: number; action: string; slug: string }> {
  const name = parsed.card.topic
  const slug = slugify(name)
  const existing = await findOne(payload, 'categories', 'slug', slug)

  if (!existing) {
    if (options.dryRun) return { action: 'would create', slug }
    const created = await payload.create({
      collection: 'categories',
      data: { name, slug },
      overrideAccess: true,
    })
    return { id: created.id, action: 'created', slug }
  }

  if (options.updateExisting) {
    if (options.dryRun) return { id: existing.id, action: 'would update', slug }
    await payload.update({
      collection: 'categories',
      id: existing.id,
      data: { name },
      overrideAccess: true,
    })
    return { id: existing.id, action: 'updated', slug }
  }

  return { id: existing.id, action: 'existing', slug }
}

async function upsertPlaceholderAuthor(
  payload: Payload,
  parsed: ParsedMeasurement,
  options: CliOptions,
): Promise<{ id?: number; action: string }> {
  const sourceKey = 'legacy:article-1:author-placeholder'
  const existing = await findOne(payload, 'authors', 'sourceKey', sourceKey)
  const data = {
    name: parsed.meta.authorName,
    role: parsed.meta.authorRole,
    sourceKey,
  }

  if (!existing) {
    if (options.dryRun) return { action: 'would create placeholder from source' }
    const created = await payload.create({
      collection: 'authors',
      data,
      overrideAccess: true,
    })
    return { id: created.id, action: 'created placeholder from source' }
  }

  if (options.updateExisting) {
    if (options.dryRun) return { id: existing.id, action: 'would refresh placeholder' }
    await payload.update({
      collection: 'authors',
      id: existing.id,
      data,
      overrideAccess: true,
    })
    return { id: existing.id, action: 'refreshed placeholder (--update-existing)' }
  }

  return { id: existing.id, action: 'existing placeholder (kept)' }
}

async function upsertCsvMedia(
  payload: Payload,
  csv: ReturnType<typeof buildTemplateCsv>,
  options: CliOptions,
): Promise<{ id?: number; action: string }> {
  const sourceKey = `legacy:article-1:${csv.filename}`
  const existing = await findOne(payload, 'media', 'sourceKey', sourceKey)
  const alt = 'Analytics measurement plan CSV template'
  // Local API's filePath helper only infers MIME for formats file-type can
  // detect (CSV is not one), so pass the buffer and explicit MIME type.
  const file = {
    name: csv.filename,
    data: csv.bytes,
    mimetype: 'text/csv',
    size: csv.bytes.length,
  } as any

  if (existing && !options.updateExisting) {
    return { id: existing.id, action: 'existing (reused)' }
  }

  if (options.dryRun) {
    return {
      id: existing?.id,
      action: existing ? 'would replace file (--update-existing)' : 'would upload CSV',
    }
  }

  if (existing) {
    await payload.update({
      collection: 'media',
      id: existing.id,
      data: { alt, sourceKey },
      file,
      overrideAccess: true,
    })
    return { id: existing.id, action: 'file replaced (--update-existing)' }
  }

  const created = await payload.create({
    collection: 'media',
    data: { alt, sourceKey },
    file,
    overrideAccess: true,
  })
  return { id: created.id, action: 'uploaded CSV' }
}

async function upsertPost(
  payload: Payload,
  parsed: ParsedMeasurement,
  ids: { categoryId: number; authorId: number; mediaId: number },
  sourceHash: string,
  options: CliOptions,
): Promise<{ id?: number; action: string }> {
  replaceBlockField(parsed.content, 'download', 'file', ids.mediaId)

  const postData: Record<string, any> = {
    title: parsed.meta.h1,
    slug: POST_SLUG,
    eyebrow: parsed.meta.eyebrow,
    excerpt: parsed.meta.excerpt,
    content: parsed.content,
    card: {
      title: parsed.card.title,
      description: parsed.card.description,
      ariaLabel: parsed.card.ariaLabel,
    },
    seo: {
      title: parsed.meta.seoTitle,
      description: parsed.meta.seoDescription,
    },
    category: ids.categoryId,
    author: ids.authorId,
    styleVariant: 'measurement',
    contentUpdatedAt: new Date(`${parsed.meta.updatedDate}T00:00:00.000Z`).toISOString(),
    order: POST_ORDER,
    legacySource: 'article 1.html',
    legacySourceHash: sourceHash,
  }

  const existing = await findOne(payload, 'posts', 'slug', POST_SLUG)

  if (!existing) {
    if (options.dryRun) return { action: 'would create as DRAFT' }
    const created = await payload.create({
      collection: 'posts',
      data: { ...postData, _status: 'draft' },
      draft: true,
      overrideAccess: true,
    })
    return { id: created.id, action: 'created as DRAFT' }
  }

  if (options.updateExisting) {
    if (options.dryRun) return { id: existing.id, action: 'would refresh content as draft' }
    // Updating with draft: true refreshes the draft (or adds a new draft on top
    // of a published post) without deleting the existing published version.
    await payload.update({
      collection: 'posts',
      id: existing.id,
      data: postData,
      draft: true,
      overrideAccess: true,
    })
    return { id: existing.id, action: 'refreshed as draft (--update-existing)' }
  }

  return {
    id: existing.id,
    action: 'existing (skipped to protect CMS edits; use --update-existing to refresh)',
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const projectRoot = process.cwd()
  const sourceDir = path.resolve(projectRoot, process.env.LEGACY_ANALYTICS_DIR || '../analytics')
  const homepageFile = path.join(sourceDir, 'clicks-and-queries-updated.html')
  const articleFile = path.join(sourceDir, 'article 1.html')

  const [homepageHtml, articleHtml] = await Promise.all([
    fs.readFile(homepageFile, 'utf8'),
    fs.readFile(articleFile, 'utf8'),
  ])

  const hashes = {
    homepage: sha256(homepageHtml),
    article: sha256(articleHtml),
  }

  const homepage = parseHomepage(homepageHtml)
  const parsed = parseMeasurementArticle({ html: articleHtml, cards: homepage.cards })
  const csv = buildTemplateCsv(articleHtml)

  console.log('Clicks & Queries — legacy import (stage 1: measurement article)')
  console.log(`Mode: ${options.dryRun ? 'DRY RUN (no CMS writes)' : 'LIVE'}${options.updateExisting ? ' + update-existing' : ''}`)
  console.log(`Source directory (read-only): ${sourceDir}`)
  console.log(`  clicks-and-queries-updated.html  sha256=${hashes.homepage}`)
  console.log(`  article 1.html                   sha256=${hashes.article}`)
  console.log('')
  console.log('Pre-flight checks (completed before any database write):')
  console.log(`  Sanitisation audit: ${parsed.report.legacyFragments.length}/${parsed.report.legacyFragments.length} legacy fragments unchanged (issues: ${parsed.report.sanitizerIssues.length})`)
  console.log(`  Text parity: ${parsed.report.textParityOk ? 'OK' : 'FAILED'} (${parsed.report.sourceTextLength} compact characters from source, ${parsed.report.importedTextLength} from imported blocks)`)
  console.log(`  CSV template: ${csv.filename}, ${csv.columns} columns, ${csv.exampleRows} example rows, ${csv.blankRows} blank rows, ${csv.bytes.length} bytes, sha256=${csv.sha256}`)
  console.log(`  Section/block counts: ${JSON.stringify(parsed.report.blockCounts)}`)
  console.log('')

  const payload = await getPayload({ config })

  {
    const settingsAction = await upsertSiteSettings(payload, homepage.settings, options)
    const category = await upsertCategory(payload, parsed, options)
    const author = await upsertPlaceholderAuthor(payload, parsed, options)
    const media = await upsertCsvMedia(payload, csv, options)

    const summary: ImportSummary = {
      siteSettings: settingsAction,
      category: `${category.action} (${category.slug})`,
      author: author.action,
      media: media.action,
      post: 'not written (dry run)' ,
      categoryId: category.id,
      authorId: author.id,
      mediaId: media.id,
    }

    if (options.dryRun) {
      // Avoid mutating the parsed content with a fake media ID during a dry run.
      const existingPost = await findOne(payload, 'posts', 'slug', POST_SLUG)
      summary.post = existingPost
        ? options.updateExisting
          ? 'would refresh as draft (--update-existing)'
          : 'existing (would be skipped; use --update-existing to refresh)'
        : 'would create as DRAFT'
      summary.postId = existingPost?.id
    } else {
      if (!category.id || !author.id || !media.id) {
        throw new Error('Import prerequisites were not created; cannot write the post.')
      }
      const post = await upsertPost(
        payload,
        parsed,
        { categoryId: category.id, authorId: author.id, mediaId: media.id },
        hashes.article,
        options,
      )
      summary.post = post.action
      summary.postId = post.id
    }

    console.log('Database actions:')
    console.log(`  Site Settings: ${summary.siteSettings}`)
    console.log(`  Category:      ${summary.category}`)
    console.log(`  Author:        ${summary.author}`)
    console.log(`  Media (CSV):   ${summary.media}`)
    console.log(`  Post:          ${summary.post}`)
    console.log(`  IDs:           category=${summary.categoryId ?? '-'} author=${summary.authorId ?? '-'} media=${summary.mediaId ?? '-'} post=${summary.postId ?? '-'}`)
    console.log('')
    console.log('Legacy visual fragments (HTML-editable, sanitised before saving):')
    for (const fragment of parsed.report.legacyFragments) {
      console.log(
        `  - [${fragment.section}] ${fragment.label}: ${fragment.stats.tags} tags, ${fragment.stats.classes} class refs, ${fragment.stats.attrs} attrs, ${fragment.stats.textLength} text chars, issues=${fragment.issues.length}`,
      )
    }
    console.log('')
    console.log('Review flags:')
    for (const flag of parsed.report.reviewFlags) console.log(`  - ${flag}`)
    console.log('')
    console.log(
      options.dryRun
        ? 'Dry run finished. No content was written to Payload.'
        : 'Import finished. Source files were only read, never modified.',
    )
  }
}

try {
  await main()
  process.exit(0)
} catch (error) {
  console.error('Legacy import failed:')
  console.error(error)
  process.exit(1)
}
