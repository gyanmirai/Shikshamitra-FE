import type { ReactNode } from 'react';

import _ from 'lodash';

import { saveUnicodeTablePdf } from './pdf-export';
import { parseTableDate, getExportableColumns, extractTextFromReactNode } from './utils';

import type { IData, IColumn } from './types';
import type { WorkbookCell } from './table-workbook';

type TableExportArgs = {
  format: string;
  columns: IColumn[];
  columnVisibility: Record<string, boolean>;
  rows: IData[];
  tableTitle: ReactNode;
  context?: string[];
  beforeDownload?: () => void;
  excelWorkerSignal?: AbortSignal;
};

function yieldToBrowser(): Promise<void> {
  const { scheduler } = globalThis as typeof globalThis & {
    scheduler?: { yield?: () => Promise<void> };
  };
  return scheduler?.yield?.() ?? new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

export function formatExportTimestamp(date = new Date()): string {
  const dateLabel = date.toLocaleDateString('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeLabel = date.toLocaleTimeString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${dateLabel}, ${timeLabel} IST`;
}

export function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) return '-';
  const text = String(value);

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(text)) {
    const date = new Date(text);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    }
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const date = new Date(`${text}T00:00:00`);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
  }

  return text || '-';
}

export function getCellValueForExport(row: IData, column: IColumn): string {
  const rawValue = _.get(row, column.id);
  if (column.exportValue) return formatCellValue(column.exportValue(rawValue, row));
  if (column.render) {
    try {
      const renderedText = extractTextFromReactNode(column.render(rawValue, row));
      if (renderedText !== '') return renderedText;
    } catch (error) {
      console.error('Error rendering cell for export:', column.id, error);
    }
  }
  return formatCellValue(rawValue);
}

export function getTypedCellValueForExport(
  row: IData,
  column: IColumn
): string | number | boolean | Date | null {
  const raw = _.get(row, column.id);
  if (column.exportValue) return column.exportValue(raw, row);
  if (raw == null) return null;
  if (
    column.valueType === 'date' ||
    column.valueType === 'datetime' ||
    column.filterType === 'date' ||
    column.filterType === 'dateTime'
  ) {
    return parseTableDate(raw)?.toDate() ?? getCellValueForExport(row, column);
  }
  if (column.valueType === 'money' || column.valueType === 'number') {
    const value = Number(raw);
    return Number.isFinite(value) ? value : getCellValueForExport(row, column);
  }
  if (
    typeof raw === 'number' &&
    (column.filterType === 'number' || column.filterType === 'formattedNumber')
  ) {
    const displayed = getCellValueForExport(row, column);
    if (/\d/.test(displayed) && /^[\d₹$€£,\s().%+-]+$/.test(displayed)) return raw;
  }
  if (
    !column.render &&
    (typeof raw === 'number' || typeof raw === 'boolean' || raw instanceof Date)
  )
    return raw;
  return getCellValueForExport(row, column);
}

function escapeCsvCell(text: string): string {
  // A quoted CSV field can still be interpreted as a formula by spreadsheet apps.
  const safe = /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function downloadTableFile(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(href), 0);
}

async function prepareWorkbookRows(
  rows: IData[],
  formatRow: (row: IData) => WorkbookCell[],
  signal: AbortSignal,
  assertCurrent?: () => void
) {
  const typedRows: WorkbookCell[][] = [];
  signal.throwIfAborted();
  assertCurrent?.();
  let yieldAt = performance.now() + 8;
  for (let index = 0; index < rows.length; index += 1) {
    typedRows.push(formatRow(rows[index]));
    if (performance.now() >= yieldAt) {
      // Let Cancel and browser input run during cell formatting.
      // eslint-disable-next-line no-await-in-loop
      await yieldToBrowser();
      signal.throwIfAborted();
      assertCurrent?.();
      yieldAt = performance.now() + 8;
    }
  }
  return typedRows;
}

export async function exportTable({
  format,
  columns,
  columnVisibility,
  rows,
  tableTitle,
  context = [],
  beforeDownload,
  excelWorkerSignal,
}: TableExportArgs): Promise<void> {
  beforeDownload?.();
  if (format === 'print') {
    window.print();
    return;
  }

  const exportColumns = getExportableColumns(columns, columnVisibility);
  if (exportColumns.length === 0)
    throw new Error('Show at least one data column before exporting.');
  if (rows.length > 500000) throw new Error('The table exceeds 500,000 rows. Narrow its filters.');
  if (format === 'pdf' && (rows.length > 10000 || rows.length * exportColumns.length > 200000))
    throw new Error(
      'PDF supports up to 10,000 rows and 200,000 cells. Use Excel or narrow the filters.'
    );
  const title = typeof tableTitle === 'string' ? tableTitle : 'Table_Export';
  const head = exportColumns.map((column) =>
    typeof column.label === 'string' ? column.label : column.id
  );
  const formatRowsAsText = () =>
    rows.map((row) => exportColumns.map((column) => getCellValueForExport(row, column)));

  if (format === 'csv') {
    const csv = [head, ...formatRowsAsText()]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');
    beforeDownload?.();
    downloadTableFile(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }), `${title}.csv`);
    return;
  }

  const details = [
    ...context,
    `Generated: ${formatExportTimestamp()}`,
    `${rows.length} ${rows.length === 1 ? 'row' : 'rows'}`,
  ];

  if (format === 'pdf') {
    await saveUnicodeTablePdf(
      { title, head, body: formatRowsAsText(), context: details },
      beforeDownload
    );
    return;
  }

  if (format === 'excel') {
    const workbook = { head, title, details };
    const formatRow = (row: IData) =>
      exportColumns.map((column) => getTypedCellValueForExport(row, column));
    let bytes: ArrayBuffer;
    if (excelWorkerSignal) {
      const { renderTableWorkbook } = await import('./table-workbook-render');
      const typedRows = await prepareWorkbookRows(rows, formatRow, excelWorkerSignal, beforeDownload);
      bytes = await renderTableWorkbook({ ...workbook, rows: typedRows }, excelWorkerSignal);
    } else {
      const { writeTableWorkbook } = await import('./table-workbook');
      bytes = writeTableWorkbook({ ...workbook, rows: rows.map(formatRow) });
    }
    beforeDownload?.();
    downloadTableFile(
      new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      `${title}.xlsx`
    );
  }
}
