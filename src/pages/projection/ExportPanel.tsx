import { useState } from 'react';
import { Button, Card, CardBody, CardHeader, LiveRegion, SegmentedControl } from '@/components/ui';
import type { ProjectionResult } from '@/engine/types';
import type { RuleSet } from '@/rules';
import { ExportDocument } from './export/document';

/**
 * Export this projection as an image or a PDF.
 *
 * The member chooses the format; both come from the same sheet, which carries
 * the inputs, the assumptions and the rules date (see `export/document.ts`).
 * The file-making code loads only when asked for, so it costs the page nothing.
 */

export type ExportFormat = 'image' | 'pdf';
type Status = 'idle' | 'working' | 'saved' | 'printing' | 'failed';

const MESSAGES: Record<Status, string> = {
  idle: '',
  working: 'Preparing the export.',
  saved: 'Image saved to your downloads.',
  printing: 'The print window is open. Choose Save as PDF there.',
  failed: 'The export could not be made. Try the other format.',
};

const today = () => new Date().toISOString().slice(0, 10);

export function ExportPanel({
  result,
  ruleSet,
  scenarioLabel,
}: {
  result: ProjectionResult;
  ruleSet: RuleSet;
  scenarioLabel?: string | undefined;
}) {
  const [format, setFormat] = useState<ExportFormat>('image');
  const [status, setStatus] = useState<Status>('idle');

  async function onExport() {
    setStatus('working');
    try {
      const document = ExportDocument.build({ result, ruleSet, scenarioLabel, exportedOn: today() });
      const exporters = await import('./export/exporters');
      if (format === 'image') {
        await exporters.exportImage(document);
        setStatus('saved');
      } else {
        exporters.exportPdf(document);
        setStatus('printing');
      }
    } catch {
      setStatus('failed');
    }
  }

  return (
    <Card>
      <CardHeader
        as="h3"
        title="Export this projection"
        description="A copy to keep or share, with the inputs, assumptions and rules date written on it."
      />
      <CardBody className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <SegmentedControl<ExportFormat>
            label="Format"
            labelHidden={false}
            value={format}
            onValueChange={(next) => {
              setFormat(next);
              setStatus('idle');
            }}
            options={[
              { value: 'image', label: 'Image (PNG)' },
              { value: 'pdf', label: 'PDF' },
            ]}
          />
          <Button onClick={onExport} disabled={status === 'working'}>
            Export
          </Button>
        </div>
        <p className="text-[0.75rem] text-ink-muted">
          {format === 'image'
            ? 'One tall picture, easy to paste into a chat or a post.'
            : "Opens your browser's print window; choose Save as PDF as the destination."}
        </p>
        {status === 'failed' ? (
          <p role="alert" className="text-[0.875rem] text-critical-ink">
            {MESSAGES.failed}
          </p>
        ) : null}
        <LiveRegion>{status === 'failed' ? '' : MESSAGES[status]}</LiveRegion>
      </CardBody>
    </Card>
  );
}
