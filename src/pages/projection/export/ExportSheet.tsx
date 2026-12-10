import { formatMoney } from '@/lib/format';
import { SERIES } from '@/theme/series';
import type { ExportDocument } from './document';
import { ExportChart } from './ExportChart';

/**
 * The export sheet: one layout for the image and the PDF.
 *
 * Always drawn in the light theme (`light-scope`), whatever the page is in, so
 * an export looks the same wherever it is pasted. It takes only an
 * `ExportDocument`, which cannot exist without the assumptions and the rules
 * date, and it prints both before any figure.
 */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {/* A heading never sits alone at the foot of a page. */}
      <h2 className="border-b border-line pb-1 text-[0.9375rem] font-semibold text-ink break-after-avoid">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Rows({ rows }: { rows: readonly { label: string; value: string }[] }) {
  return (
    <dl className="flex flex-col">
      {rows.map((row, index) => (
        <div
          key={`${row.label}-${index}`}
          className="grid grid-cols-[13rem_1fr] gap-x-4 border-b border-line py-1 text-[0.875rem] break-inside-avoid last:border-0"
        >
          <dt className="text-ink-muted">{row.label}</dt>
          <dd className="text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ExportSheet({ document: doc }: { document: ExportDocument }) {
  return (
    <article
      data-export-sheet
      className="light-scope flex w-[800px] flex-col gap-6 bg-surface p-8 font-sans text-ink print:w-full print:p-0"
    >
      <header className="flex flex-col gap-2">
        <p className="text-[0.75rem] text-ink-muted">
          CPF Projection{doc.scenarioLabel ? ` · ${doc.scenarioLabel}` : ''}
        </p>
        <h1 className="text-[1.625rem] leading-tight font-semibold text-ink">{doc.title}</h1>
        <p className="text-[0.9375rem] text-ink-muted">{doc.framing}</p>
        <p className="text-[0.875rem] font-medium text-ink">{doc.rulesStamp}</p>
        {doc.unverifiedNote ? <p className="text-[0.875rem] text-warning-ink">{doc.unverifiedNote}</p> : null}
      </header>

      <section aria-label="Headline figures" className="flex flex-col gap-3 break-inside-avoid">
        <div className="grid grid-cols-2 gap-3">
          {doc.figures.map((figure, index) => {
            // The lead spans the row, and a lone figure under it does too.
            const spans = index === 0 || doc.figures.length === 2;
            return (
              <div
                key={figure.label}
                className={`flex flex-col gap-1 rounded-lg border border-line p-3 ${spans ? 'col-span-2' : ''}`}
              >
                <span className="text-[0.875rem] text-ink-muted">{figure.label}</span>
                <span
                  data-numeric
                  className={`font-semibold leading-none tracking-tight ${index === 0 ? 'text-[2rem]' : 'text-[1.625rem]'}`}
                >
                  {figure.value}
                </span>
                {figure.note ? <span className="text-[0.75rem] text-ink-muted">{figure.note}</span> : null}
              </div>
            );
          })}
        </div>
        {doc.quietNote ? <p className="text-[0.875rem] text-ink-muted">{doc.quietNote}</p> : null}
      </section>

      <Section title="Account balances by age">
        <div className="break-inside-avoid">
          <ExportChart chart={doc.chart} />
        </div>
        <table className="w-full border-collapse text-[0.75rem]" data-numeric>
          <thead>
            <tr className="border-b border-line text-left text-ink-muted">
              <th className="py-1 pr-2 font-medium">Age</th>
              <th className="py-1 pr-2 text-right font-medium">{SERIES.oa.label}</th>
              <th className="py-1 pr-2 text-right font-medium">{SERIES.sa.label}</th>
              <th className="py-1 pr-2 text-right font-medium">{SERIES.ma.label}</th>
              <th className="py-1 pr-2 text-right font-medium">{SERIES.ra.label}</th>
              <th className="py-1 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {doc.balances.map((row) => (
              <tr key={row.age} className="border-b border-line break-inside-avoid last:border-0">
                <th scope="row" className="py-1 pr-2 text-left font-medium">
                  {row.age}
                </th>
                <td className="py-1 pr-2 text-right">{formatMoney(row.balances.ordinary)}</td>
                <td className="py-1 pr-2 text-right">{formatMoney(row.balances.special)}</td>
                <td className="py-1 pr-2 text-right">{formatMoney(row.balances.medisave)}</td>
                <td className="py-1 pr-2 text-right">{formatMoney(row.balances.retirement)}</td>
                <td className="py-1 text-right font-medium">{formatMoney(row.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Inputs">
        <Rows rows={doc.inputs} />
      </Section>

      <Section title="Assumptions">
        <Rows rows={doc.assumptions} />
      </Section>

      <Section title="Rules used">
        <Rows rows={doc.ruleSets} />
        <p className="text-[0.75rem] text-ink-muted">
          Every parameter is published by the sources below. The full rule tables are on the page this was
          exported from.
        </p>
      </Section>

      <Section title="Sources">
        <ul className="flex flex-col gap-1 text-[0.75rem] text-ink-muted print:block print:columns-2 print:gap-6">
          {doc.sources.map((source) => (
            <li key={source.url} className="break-inside-avoid print:mb-1">
              <span className="text-ink">{source.publisher}: </span>
              {source.title}
              <br />
              <span className="break-all">{source.url}</span>
            </li>
          ))}
        </ul>
      </Section>

      <footer className="border-t border-line pt-3 text-[0.75rem] text-ink-muted">
        Exported {doc.exportedOn} from CPF Projection. A projection, not advice.
      </footer>
    </article>
  );
}
