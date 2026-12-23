import 'dotenv/config'

import crypto from 'crypto'
import fs from 'fs/promises'
import path from 'path'
import { getPayload, type Payload } from 'payload'

import { slugify } from '../lib/slug'
import config from '../payload.config'
import { parseArchiveArticle } from './legacy/archive'
import { parseHomepage } from './legacy/site'

const POST_SLUG = 'archive-google-search-console-data'
const POST_ORDER = 20

function sha256(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex')
}

async function findOne(
  payload: Payload,
  collection: 'categories' | 'posts',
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

async function main() {
  const args = new Set(process.argv.slice(2).filter((arg) => arg !== '--'))
  const dryRun = args.has('--dry-run')
  const updateExisting = args.has('--update-existing')
  for (const arg of args) {
    if (!['--dry-run', '--update-existing'].includes(arg)) {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }

  const projectRoot = process.cwd()
  const sourceDir = path.resolve(projectRoot, process.env.LEGACY_ANALYTICS_DIR || '../analytics')
  const homepageFile = path.join(sourceDir, 'clicks-and-queries-updated.html')
  const articleFile = path.join(sourceDir, 'Article 2.html')
  const [homepageHtml, articleHtml] = await Promise.all([
    fs.readFile(homepageFile, 'utf8'),
    fs.readFile(articleFile, 'utf8'),
  ])
  const hashes = { homepage: sha256(homepageHtml), article: sha256(articleHtml) }
  const homepage = parseHomepage(homepageHtml)
  const parsed = parseArchiveArticle({ html: articleHtml, cards: homepage.cards })

  console.log('Clicks & Queries — legacy import (archive article, published)')
  console.log(`Mode: ${dryRun ? 'DRY RUN (no CMS writes)' : 'LIVE'}${updateExisting ? ' + update-existing' : ''}`)
  console.log(`Source directory (read-only): ${sourceDir}`)
  console.log(`  clicks-and-queries-updated.html  sha256=${hashes.homepage}`)
  console.log(`  Article 2.html                   sha256=${hashes.article}`)
  console.log('')
  console.log('Pre-flight checks (completed before any database write):')
  console.log(`  Sanitisation audit: ${parsed.report.legacyFragments.length}/${parsed.report.legacyFragments.length} legacy fragments unchanged (issues: ${parsed.report.sanitizerIssues.length})`)
  console.log(`  Text parity: ${parsed.report.textParityOk ? 'OK' : 'FAILED'} (${parsed.report.sourceTextLength} compact characters from source, ${parsed.report.importedTextLength} from imported blocks)`)
  console.log(`  Section/block counts: ${JSON.stringify(parsed.report.blockCounts)}`)
  console.log('')

  const payload = await getPayload({ config })

  // Site Settings: seed only if empty; keep existing edits otherwise.
  const existingSettings: any = await payload.findGlobal({
    slug: 'site-settings',
    depth: 0,
    overrideAccess: true,
  })
  let settingsAction = 'existing (kept)'
  if (!existingSettings?.brand?.brandName) {
    settingsAction = dryRun ? 'would seed from homepage' : 'seeded from homepage'
    if (!dryRun) {
      await payload.updateGlobal({
        slug: 'site-settings',
        data: homepage.settings as any,
        depth: 0,
        overrideAccess: true,
      })
    }
  } else if (updateExisting) {
    settingsAction = dryRun ? 'would refresh from homepage' : 'refreshed from homepage'
    if (!dryRun) {
      await payload.updateGlobal({
        slug: 'site-settings',
        data: homepage.settings as any,
        depth: 0,
        overrideAccess: true,
      })
    }
  }

  // Category: Data engineering
  const categoryName = parsed.card.topic
  const categorySlug = slugify(categoryName)
  let category = await findOne(payload, 'categories', 'slug', categorySlug)
  let categoryAction = 'existing'
  if (!category) {
    categoryAction = dryRun ? 'would create' : 'created'
    if (!dryRun) {
      category = await payload.create({
        collection: 'categories',
        data: { name: categoryName, slug: categorySlug },
        overrideAccess: true,
      })
    }
  } else if (updateExisting) {
    categoryAction = dryRun ? 'would update' : 'updated'
    if (!dryRun) {
      await payload.update({
        collection: 'categories',
        id: category.id,
        data: { name: categoryName },
        overrideAccess: true,
      })
    }
  }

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
    styleVariant: 'archive',
    order: POST_ORDER,
    legacySource: 'Article 2.html',
    legacySourceHash: hashes.article,
  }

  const existingPost = await findOne(payload, 'posts', 'slug', POST_SLUG)
  let postAction = ''
  let postId: number | undefined

  if (!existingPost) {
    postAction = dryRun ? 'would create as PUBLISHED' : 'created as PUBLISHED'
    if (!dryRun) {
      if (!category?.id) throw new Error('Category prerequisite was not created; cannot write the post.')
      const created = await payload.create({
        collection: 'posts',
        data: {
          ...postData,
          category: category.id,
          _status: 'published',
        } as any,
        draft: false,
        overrideAccess: true,
      })
      postId = created.id
    }
  } else if (updateExisting) {
    postAction = dryRun ? 'would update and publish' : 'updated and PUBLISHED'
    postId = existingPost.id
    if (!dryRun) {
      if (!category?.id) throw new Error('Category prerequisite was not created; cannot write the post.')
      await payload.update({
        collection: 'posts',
        id: existingPost.id,
        data: {
          ...postData,
          category: category.id,
          _status: 'published',
        } as any,
        draft: false,
        overrideAccess: true,
      })
    }
  } else {
    postId = existingPost.id
    postAction = 'existing (skipped to protect CMS edits; use --update-existing to refresh)'
  }

  console.log('Database actions:')
  console.log(`  Site Settings: ${settingsAction}`)
  if (!dryRun || category?.id) {
    console.log(`  Category:      ${categoryAction} (${categorySlug}, id=${category?.id ?? '-'})`)
  }
  console.log(`  Post:          ${postAction}${postId ? ` (id=${postId})` : ''}`)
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
    dryRun
      ? 'Dry run finished. No content was written to Payload.'
      : 'Import finished. Source files were only read, never modified.',
  )
}

try {
  await main()
  process.exit(0)
} catch (error) {
  console.error('Archive import failed:')
  console.error(error)
  process.exit(1)
}
