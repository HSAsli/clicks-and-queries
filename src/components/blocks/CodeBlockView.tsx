import React, { Fragment } from 'react'

import { CopyButton } from './CopyButton'
import { highlightCodeLines } from './highlight'

type Props = {
  language: string
  filename?: string | null
  code: string
  lineNumbers?: boolean | null
  copy?: boolean | null
  wrap?: boolean | null
  caption?: string | null
}

export function CodeBlockView({
  language,
  filename,
  code,
  lineNumbers = false,
  copy = false,
  wrap = false,
  caption,
}: Props) {
  const lines = highlightCodeLines(code, language)

  return (
    <>
      <div className={wrap ? 'codeblock is-wrap' : 'codeblock'}>
        <div className="codeblock-head">
          <span className="lang">{language}</span>
          {filename ? <span className="file">{filename}</span> : null}
          {copy ? <CopyButton text={code} label="Copy" className="oi-copy-btn" /> : null}
        </div>
        <pre>
          <code>
            {lineNumbers
              ? lines.map((line, index) => (
                  <Fragment key={index}>
                    <span className="line">{line}</span>
                    {index < lines.length - 1 ? '\n' : null}
                  </Fragment>
                ))
              : lines.map((line, index) => (
                  <Fragment key={index}>
                    {line}
                    {index < lines.length - 1 ? '\n' : null}
                  </Fragment>
                ))}
          </code>
        </pre>
      </div>
      {caption ? <p className="caption">{caption}</p> : null}
    </>
  )
}
