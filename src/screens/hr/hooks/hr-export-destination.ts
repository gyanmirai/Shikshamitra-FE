import type { OpenExportFile } from 'src/redux/hr/hr-export-download';

import { getAuthSessionCacheRevision } from 'src/redux/session-cache';

type SavePicker = (options: {
  suggestedName: string;
  types: { description: string; accept: Record<string, string[]> }[];
}) => Promise<{ createWritable: OpenExportFile }>;

// Select the destination while the original click still has user activation.
// Open it for writing only after the completed response passes the access and type checks.
export async function chooseWorkbook(name: string): Promise<OpenExportFile | null | undefined> {
  const browser = window as Window & { showSaveFilePicker?: SavePicker };
  if (!browser.showSaveFilePicker || !navigator.userActivation?.isActive) return undefined;
  try {
    const revision = getAuthSessionCacheRevision();
    const file = await browser.showSaveFilePicker({
      suggestedName: `${name}.xlsx`,
      types: [{
        description: 'Excel workbook',
        accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
      }],
    });
    if (revision !== getAuthSessionCacheRevision()) return null;
    return () => file.createWritable();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return null;
    if (error instanceof DOMException && error.name === 'SecurityError') return undefined;
    throw error;
  }
}
