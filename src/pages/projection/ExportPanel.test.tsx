// @vitest-environment jsdom
import { render, screen, userEvent, waitFor } from '@/test/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { projectDraft } from '@/engine/project';
import { CURRENT_RULE_SET } from '@/rules';
import { ExportDocument } from './export/document';
import { exportImage, exportPdf } from './export/exporters';
import { ExportPanel } from './ExportPanel';
import { DEFAULT_FORM, toDraft } from './form';

vi.mock('./export/exporters', () => ({ exportImage: vi.fn(), exportPdf: vi.fn() }));

const outcome = projectDraft(toDraft(DEFAULT_FORM, '2026-10'));
if (!outcome.ok) throw new Error('should project');
const panel = () => <ExportPanel result={outcome.result} ruleSet={CURRENT_RULE_SET} />;

describe('ExportPanel', () => {
  beforeEach(() => vi.resetAllMocks());

  it('saves an image unless the member chooses otherwise', async () => {
    const user = userEvent.setup();
    render(panel());
    await user.click(screen.getByRole('button', { name: 'Export' }));
    await waitFor(() => expect(exportImage).toHaveBeenCalledOnce());
    expect(vi.mocked(exportImage).mock.calls[0]![0]).toBeInstanceOf(ExportDocument);
    expect(exportPdf).not.toHaveBeenCalled();
  });

  it('makes a PDF when PDF is chosen, and says what to do next', async () => {
    const user = userEvent.setup();
    render(panel());
    await user.click(screen.getByRole('radio', { name: 'PDF' }));
    await user.click(screen.getByRole('button', { name: 'Export' }));
    await waitFor(() => expect(exportPdf).toHaveBeenCalledOnce());
    expect(exportImage).not.toHaveBeenCalled();
    expect(screen.getByText(/Choose Save as PDF there/)).toBeInTheDocument();
  });

  it('says so when the export fails', async () => {
    vi.mocked(exportImage).mockRejectedValue(new Error('canvas'));
    const user = userEvent.setup();
    render(panel());
    await user.click(screen.getByRole('button', { name: 'Export' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be made');
  });
});
