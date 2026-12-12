import PDFDocument from 'pdfkit'
import type { reportView } from '../db/views.js'

type Report = ReturnType<typeof reportView>
type Section = { heading: string; rows: string[] }
const clean = (value: string) => value.replace(/[\p{Cc}\p{Cf}]/gu, ' ')
const number = (n: number) => Number(n.toFixed(2))
function sections(report: Report): Section[] {
  const { result: r } = report
  const byPath = new Map(r.impact.map((v) => [v.path, v.next]))
  // Keep even long chains bounded. The saved JSON carries every predecessor.
  function chain(path: string) {
    const out = [path]
    while (byPath.get(path) && out.length < 6) {
      path = byPath.get(path)!
      out.push(path)
    }
    if (byPath.get(path)) out.push('...')
    return out.join(' -> ')
  }
  return [
    {
      heading: 'Review priority',
      rows: [
        r.risk.band +
          (r.risk.score === null ? '' : ' · ' + r.risk.score + '/100') +
          ' · ' +
          r.riskVersion,
        ...r.risk.factors.map(
          (f) => f.label + '   ' + number(f.contribution) + ' / ' + f.weight + '   ·   ' + f.detail,
        ),
      ],
    },
    {
      heading: 'Changed files',
      rows: r.changes.map((c) => c.type + '   +' + c.added + ' / -' + c.removed + '   ' + c.path),
    },
    {
      heading: 'Impact paths',
      rows: r.impact.map(
        (v) =>
          (v.isTest ? 'Test' : 'Production') + ' · distance ' + v.distance + '   ' + chain(v.path),
      ),
    },
    {
      heading: 'Recommended tests',
      rows: r.tests.map((t) => t.path + '   ·   ' + t.reason + '   ·   ' + t.related),
    },
    {
      heading: 'Scope and limitations',
      rows: [
        ...r.warnings,
        'File-level JS/TS analysis · ' +
          r.engineVersion +
          '. Import paths can combine revisions. Long paths show the first six files.',
        'Review priority is a heuristic. Suggestions do not represent executed tests or measured coverage.',
        ...(r.aliases && r.aliases.baseline != null && r.aliases.target != null
          ? [
              'Resolved alias references   ' +
                r.aliases.baseline +
                ' baseline / ' +
                r.aliases.target +
                ' target',
            ]
          : []),
      ],
    },
  ]
}
function metadata(r: Report) {
  return [
    r.repository + '  ·  ' + new Date(r.createdAt).toISOString(),
    'Base   ' + r.baseRef + '   ' + (r.baseRevision ?? ''),
    'Head   ' + r.targetRef + '   ' + (r.targetRevision ?? ''),
  ]
}
function metrics(r: Report) {
  const m = r.result.metrics
  return [
    [m.changed, 'Changed files'],
    [m.direct, 'Direct dependents'],
    [m.indirect, 'Indirect dependents'],
    [m.tests, 'Suggested tests'],
  ] as const
}
// Untrusted paths and titles stay inside code spans. A longer delimiter prevents breakout.
function literal(raw: string) {
  const value = clean(raw),
    fence = String.fromCharCode(96).repeat(
      1 + Math.max(0, ...(value.match(/\x60+/g) ?? []).map((s) => s.length)),
    )
  return fence + ' ' + value + ' ' + fence
}
export function markdown(r: Report) {
  return [
    '# TracePilot · ' + literal(r.title),
    '',
    ...metadata(r).map((s) => '- ' + literal(s)),
    '',
    metrics(r)
      .map(([n, label]) => '**' + label + '** ' + n)
      .join(' · '),
    '',
    ...sections(r).flatMap(({ heading, rows }) => [
      '## ' + heading,
      '',
      ...(rows.length ? rows.map((s) => '- ' + literal(s)) : ['None.']),
      '',
    ]),
  ].join('\n')
}
// PDF standard fonts support Latin-1. Preserve other codepoints as readable escapes.
function printable(s: string) {
  return clean(s).replace(
    /[^\x20-\x7e\xa0-\xff]/gu,
    (c) => '\\u{' + c.codePointAt(0)!.toString(16) + '}',
  )
}
export async function pdf(r: Report) {
  const doc = new PDFDocument({
    size: 'A4',
    autoFirstPage: false,
    margins: { top: 62, right: 42, left: 42, bottom: 48 },
    info: { Title: 'TracePilot review', Author: 'TracePilot' },
  })
  const chunks: Buffer[] = []
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (b) => chunks.push(b))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
  let page = 0
  doc.on('pageAdded', () => {
    doc.rect(0, 0, 596, 42).fill('#0c2130')
    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .fillColor('#6af0d0')
      .text('TracePilot', 42, 14, { lineBreak: false })
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#e8f1f4')
      .text('CHANGE REVIEW     /     ' + ++page, 436, 17, { lineBreak: false })
    doc.x = 42
    doc.y = 62
  })
  doc.addPage()
  doc
    .font('Helvetica-Bold')
    .fontSize(21)
    .fillColor('#112d3e')
    .text(printable(r.title), { width: 510 })
  doc.moveDown(0.35)
  for (const line of metadata(r))
    doc.font('Helvetica').fontSize(9).fillColor('#465b6c').text(printable(line), { lineGap: 2 })
  const y = doc.y + 12
  doc.roundedRect(42, y, 510, 52, 6).fill('#e5f6f2')
  metrics(r).forEach(([value, label], i) => {
    const x = 53 + 126 * i
    doc
      .fillColor('#096759')
      .font('Helvetica-Bold')
      .fontSize(17)
      .text(String(value), x, y + 8, { lineBreak: false })
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#184440')
      .text(label, x, y + 31, { lineBreak: false })
  })
  doc.x = 42
  doc.y = y + 55
  for (const section of sections(r)) {
    if (doc.y > 725) doc.addPage()
    doc.x = 42
    doc.y += 12
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#08685c').text(section.heading)
    doc.y += 4
    for (const row of section.rows.length ? section.rows : ['None.']) {
      // Pre-wrap bounded blocks so page headers cannot interrupt a flowing PDFKit text call.
      const lines = printable(row).match(/.{1,90}(?:\s|$)|.{1,90}/g) ?? []
      for (const line of lines) {
        if (doc.y > 773) doc.addPage()
        doc
          .font('Courier')
          .fontSize(9)
          .fillColor('#21374b')
          .text(line, 42, doc.y, { lineBreak: false })
        doc.y += 12
      }
      doc.y += 3
    }
  }
  doc.end()
  return finished
}
