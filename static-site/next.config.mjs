import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const adapter = require.resolve('@payloadcms/db-sqlite')
const client = require.resolve('@libsql/client', { paths: [path.dirname(adapter)] })
const libsql = require.resolve('libsql', { paths: [path.dirname(client)] })

export default {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: { root: process.cwd() + '/..' },
  webpack(config) {
    config.resolve.extensionAlias = { '.cjs': ['.cts', '.cjs'], '.js': ['.ts', '.tsx', '.js', '.jsx'], '.mjs': ['.mts', '.mjs'] }
    // Match Payload's webpack integration for native SQLite and its server-only dependencies.
    config.externals.push({ libsql: `commonjs ${libsql}` }, 'drizzle-kit', 'drizzle-kit/api', 'sharp', 'require-in-the-middle', 'json-schema-to-typescript')
    return config
  },
}
