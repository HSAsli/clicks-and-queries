import type { JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'
import { RichText } from '@payloadcms/richtext-lexical/react'
import React from 'react'

import {
  AnchorView,
  ButtonLinkView,
  CalloutView,
  DownloadView,
  EyebrowView,
  FaqView,
  FigureView,
  LeadView,
  LegacyVisualView,
  TableView,
} from '../blocks/ArticleBlocks'
import { CodeBlockView } from '../blocks/CodeBlockView'
import { PromptCard } from '../blocks/PromptCard'

export const articleConverters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  text: (args) => {
    const rendered =
      typeof defaultConverters.text === 'function'
        ? defaultConverters.text(args)
        : (args.node as { text?: string }).text

    const state = (args.node as { $?: Record<string, string> }).$
    if (state?.highlight === 'ink') {
      return <mark className="hl">{rendered}</mark>
    }

    return rendered
  },
  blocks: {
    anchor: ({ node }: { node: any }) => (
      <AnchorView anchor={node.fields.anchor} sectionStart={node.fields.sectionStart} />
    ),
    lead: ({ node }: { node: any }) => <LeadView text={node.fields.text} />,
    eyebrow: ({ node }: { node: any }) => <EyebrowView text={node.fields.text} />,
    callout: ({ node }: { node: any }) => (
      <CalloutView
        variant={node.fields.variant}
        label={node.fields.label}
        body={node.fields.body}
      />
    ),
    code: ({ node }: { node: any }) => (
      <CodeBlockView
        language={node.fields.language}
        filename={node.fields.filename}
        code={node.fields.code}
        lineNumbers={node.fields.lineNumbers}
        copy={node.fields.copy}
        wrap={node.fields.wrap}
        caption={node.fields.caption}
      />
    ),
    prompt: ({ node }: { node: any }) => (
      <PromptCard
        title={node.fields.title}
        badge={node.fields.badge}
        text={node.fields.text}
        collapsible={node.fields.collapsible}
      />
    ),
    table: ({ node }: { node: any }) => (
      <TableView
        columns={node.fields.columns}
        rows={node.fields.rows}
        caption={node.fields.caption}
        ariaLabel={node.fields.ariaLabel}
        variant={node.fields.variant}
        wrap={node.fields.wrap}
      />
    ),
    buttonLink: ({ node }: { node: any }) => (
      <ButtonLinkView
        label={node.fields.label}
        href={node.fields.href}
        note={node.fields.note}
        newTab={node.fields.newTab}
      />
    ),
    download: ({ node }: { node: any }) => (
      <DownloadView file={node.fields.file} label={node.fields.label} note={node.fields.note} />
    ),
    figure: ({ node }: { node: any }) => (
      <FigureView image={node.fields.image} caption={node.fields.caption} width={node.fields.width} />
    ),
    faq: ({ node }: { node: any }) => <FaqView items={node.fields.items} />,
    legacyVisual: ({ node }: { node: any }) => (
      <LegacyVisualView label={node.fields.label} html={node.fields.html} />
    ),
    disclosure: ({ node }: { node: any }) => <DisclosureView fields={node.fields} />,
  },
})

function DisclosureView({ fields }: { fields: any }) {
  const sections = fields.sections || []

  return (
    <details className="setup-details">
      <summary>
        <span className="setup-summary-text">
          <span className="setup-summary-title">{fields.summaryTitle}</span>
          {fields.summarySubtitle ? (
            <span className="setup-summary-sub">{fields.summarySubtitle}</span>
          ) : null}
        </span>
        <span aria-hidden="true" className="setup-summary-icon" />
      </summary>
      <div className="setup-body">
        {sections.map((section: any, index: number) => (
          <section
            key={section.id ?? index}
            aria-labelledby={section.anchor || undefined}
          >
            {section.kicker ? <span className="step-kicker">{section.kicker}</span> : null}
            <h2 id={section.anchor || undefined}>{section.heading}</h2>
            <RichText data={section.body} converters={articleConverters} disableContainer />
          </section>
        ))}
      </div>
    </details>
  )
}

export function ArticleRichText({
  data,
  className,
}: {
  data: any
  className?: string
}) {
  return (
    <div className={className}>
      <RichText data={data} converters={articleConverters} disableContainer />
    </div>
  )
}
