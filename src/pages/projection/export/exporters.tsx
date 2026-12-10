import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { ExportDocument } from './document';
import { ExportSheet } from './ExportSheet';
import { SHEET_WIDTH } from './layout';

/**
 * Turns an `ExportDocument` into a file: an image, or a PDF through the
 * browser's own print window.
 *
 * The PDF is printed, not drawn: the sheet is the only thing the print layout
 * shows, so the text stays real text, searchable and selectable, and the
 * browser handles the page breaks. The image is a capture of the same sheet,
 * so the two cannot drift apart. Both take only an `ExportDocument`.
 */

export const PRINT_ROOT_ID = 'export-print-root';

/** A phone browser's canvas limit is around 16 million pixels; stay well inside it. */
const MAX_PIXELS = 12_000_000;

function mountSheet(doc: ExportDocument, host: HTMLElement) {
  const root = createRoot(host);
  flushSync(() => root.render(<ExportSheet document={doc} />));
  return root;
}

function download(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** Saves the sheet as a PNG, drawn twice as sharp as the screen, within the canvas limit. */
export async function exportImage(doc: ExportDocument): Promise<void> {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  // Off screen but laid out, so it has real dimensions to capture.
  Object.assign(host.style, { position: 'fixed', left: '-10000px', top: '0', pointerEvents: 'none' });
  document.body.appendChild(host);
  const root = mountSheet(doc, host);
  try {
    await document.fonts?.ready;
    const sheet = host.firstElementChild as HTMLElement;
    const pixelRatio = Math.min(2, Math.sqrt(MAX_PIXELS / (SHEET_WIDTH * sheet.offsetHeight)));
    const { toPng } = await import('html-to-image');
    const url = await toPng(sheet, { pixelRatio, cacheBust: true });
    download(url, `${doc.filename}.png`);
  } finally {
    root.unmount();
    host.remove();
  }
}

/** Opens the print window on the sheet alone. The member chooses "Save as PDF" there. */
export function exportPdf(doc: ExportDocument): void {
  document.getElementById(PRINT_ROOT_ID)?.remove();
  const host = document.createElement('div');
  host.id = PRINT_ROOT_ID;
  document.body.appendChild(host);
  const root = mountSheet(doc, host);

  // The file name a browser proposes for a PDF comes from the page title.
  const previousTitle = document.title;
  document.title = doc.filename;
  document.documentElement.dataset.printing = '';

  const cleanup = () => {
    root.unmount();
    host.remove();
    delete document.documentElement.dataset.printing;
    document.title = previousTitle;
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  try {
    window.print();
  } catch (error) {
    window.removeEventListener('afterprint', cleanup);
    cleanup();
    throw error;
  }
}
