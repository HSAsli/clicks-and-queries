import React, { type ReactNode } from 'react'

const SQL_KEYWORDS = new Set([
  'ALL',
  'AND',
  'AS',
  'ASC',
  'BY',
  'CASE',
  'CAST',
  'CREATE',
  'CROSS',
  'CURRENT',
  'DELETE',
  'DESC',
  'DISTINCT',
  'ELSE',
  'END',
  'FALSE',
  'FOLLOWING',
  'FROM',
  'FULL',
  'GROUP',
  'HAVING',
  'IN',
  'INNER',
  'INSERT',
  'INTERVAL',
  'INTO',
  'IS',
  'JOIN',
  'LEFT',
  'LIMIT',
  'NOT',
  'NULL',
  'OFFSET',
  'ON',
  'OR',
  'ORDER',
  'OUTER',
  'OVER',
  'PARTITION',
  'PRECEDING',
  'RANGE',
  'RIGHT',
  'ROW',
  'ROWS',
  'SELECT',
  'TABLE',
  'THEN',
  'TRUE',
  'UNION',
  'UPDATE',
  'USING',
  'VIEW',
  'WHEN',
  'WHERE',
  'WITH',
])

const PYTHON_KEYWORDS = new Set([
  'False',
  'None',
  'True',
  'and',
  'as',
  'assert',
  'async',
  'await',
  'break',
  'class',
  'continue',
  'def',
  'del',
  'elif',
  'else',
  'except',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'nonlocal',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'try',
  'while',
  'with',
  'yield',
])

type Token = { cls?: 'c' | 's' | 'n' | 'f' | 'k'; value: string }

function normalizeLanguage(language: string): 'sql' | 'python' | 'plain' {
  const value = language.trim().toLowerCase()
  if (value === 'sql' || value === 'bigquery') return 'sql'
  if (value === 'python' || value === 'py') return 'python'
  return 'plain'
}

function tokenizeSqlLine(line: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  let plain = ''

  const flush = () => {
    if (plain) {
      tokens.push({ value: plain })
      plain = ''
    }
  }

  while (i < line.length) {
    const rest = line.slice(i)

    if (rest.startsWith('--')) {
      flush()
      tokens.push({ cls: 'c', value: rest })
      break
    }

    const ch = line[i]

    if (ch === "'") {
      flush()
      let j = i + 1
      while (j < line.length) {
        if (line[j] === "'" && line[j + 1] === "'") {
          j += 2
          continue
        }
        if (line[j] === "'") {
          j += 1
          break
        }
        j += 1
      }
      tokens.push({ cls: 's', value: line.slice(i, j) })
      i = j
      continue
    }

    if (/[0-9]/.test(ch)) {
      const match = rest.match(/^[0-9]+(?:\.[0-9]+)?/)
      if (match) {
        flush()
        tokens.push({ cls: 'n', value: match[0] })
        i += match[0].length
        continue
      }
    }

    if (/[A-Za-z_]/.test(ch)) {
      const match = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/)
      if (match) {
        const word = match[0]
        const after = line.slice(i + word.length)
        const isCall = /^\s*\(/.test(after)
        flush()
        if (isCall) {
          tokens.push({ cls: 'f', value: word })
        } else if (SQL_KEYWORDS.has(word.toUpperCase())) {
          tokens.push({ cls: 'k', value: word })
        } else {
          tokens.push({ value: word })
        }
        i += word.length
        continue
      }
    }

    plain += ch
    i += 1
  }

  flush()
  return tokens
}

function tokenizePythonLine(line: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  let plain = ''

  const flush = () => {
    if (plain) {
      tokens.push({ value: plain })
      plain = ''
    }
  }

  while (i < line.length) {
    const rest = line.slice(i)
    const ch = line[i]

    if (ch === '#') {
      flush()
      tokens.push({ cls: 'c', value: rest })
      break
    }

    if (ch === "'" || ch === '"') {
      const quote = ch
      flush()
      let j = i + 1
      while (j < line.length) {
        if (line[j] === '\\') {
          j += 2
          continue
        }
        if (line[j] === quote) {
          j += 1
          break
        }
        j += 1
      }
      tokens.push({ cls: 's', value: line.slice(i, j) })
      i = j
      continue
    }

    if (/[0-9]/.test(ch)) {
      const match = rest.match(/^[0-9]+(?:\.[0-9]+)?/)
      if (match) {
        flush()
        tokens.push({ cls: 'n', value: match[0] })
        i += match[0].length
        continue
      }
    }

    if (/[A-Za-z_]/.test(ch)) {
      const match = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/)
      if (match) {
        const word = match[0]
        const after = line.slice(i + word.length)
        const isCall = /^\s*\(/.test(after)
        flush()
        if (PYTHON_KEYWORDS.has(word)) {
          tokens.push({ cls: 'k', value: word })
        } else if (isCall) {
          tokens.push({ cls: 'f', value: word })
        } else {
          tokens.push({ value: word })
        }
        i += word.length
        continue
      }
    }

    plain += ch
    i += 1
  }

  flush()
  return tokens
}

function renderLine(line: string, language: 'sql' | 'python' | 'plain', keyPrefix: string): ReactNode {
  if (language === 'plain') return line

  const tokens = language === 'sql' ? tokenizeSqlLine(line) : tokenizePythonLine(line)

  return tokens.map((token, index) =>
    token.cls ? (
      <span key={`${keyPrefix}-${index}`} className={token.cls}>
        {token.value}
      </span>
    ) : (
      <React.Fragment key={`${keyPrefix}-${index}`}>{token.value}</React.Fragment>
    ),
  )
}

export function highlightCodeLines(code: string, languageLabel: string): ReactNode[] {
  const language = normalizeLanguage(languageLabel)
  const lines = code.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')
  return lines.map((line, index) => renderLine(line, language, `l${index}`))
}
