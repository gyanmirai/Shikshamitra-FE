import { it, vi, expect, describe } from 'vitest';

import { arrayBufferToBase64 } from './pdf-export';
import {
  exportTable,
  formatCellValue,
  formatExportTimestamp,
  getCellValueForExport,
  getTypedCellValueForExport,
} from './table-export';

import type { IData, IColumn } from './types';

describe('table export', () => {
  it('rechecks the session before saving after asynchronous Excel preparation', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const beforeDownload = vi.fn().mockImplementationOnce(() => {}).mockImplementation(() => { throw new Error('Session changed'); });
    try {
      await expect(exportTable({ format: 'excel', tableTitle: 'History', columns: [{ id: 'name', label: 'Name' }], columnVisibility: { name: true }, rows: [{ name: 'School A' }], beforeDownload })).rejects.toThrow('Session changed');
      expect(click).not.toHaveBeenCalled();
    } finally { click.mockRestore(); }
  });

  it('terminates a pending Excel worker on cancellation without saving', async () => {
    const postMessage = vi.fn();
    const terminate = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.stubGlobal(
      'Worker',
      class {
        postMessage = postMessage;

        terminate = terminate;
      }
    );
    const controller = new AbortController();
    try {
      const pending = exportTable({
        format: 'excel',
        tableTitle: 'History',
        columns: [{ id: 'name', label: 'Name' }],
        columnVisibility: { name: true },
        rows: [{ name: 'School A' }],
        excelWorkerSignal: controller.signal,
      });
      await vi.waitFor(() => expect(postMessage).toHaveBeenCalledOnce());
      controller.abort();
      await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
      expect(terminate).toHaveBeenCalledOnce();
      expect(click).not.toHaveBeenCalled();
    } finally {
      click.mockRestore();
      vi.unstubAllGlobals();
    }
  });
  it('labels generated timestamps in IST with a consistent date and minute precision', () => {
    expect(formatExportTimestamp(new Date('2026-10-21T09:16:37Z'))).toBe(
      '21 Oct 2026, 2:46 PM IST'
    );
    expect(formatExportTimestamp(new Date('2026-10-21T20:45:00Z'))).toBe(
      '22 Oct 2026, 2:15 AM IST'
    );
  });
  it('downloads safely quoted CSV using the visible data columns in table order', async () => {
    let output: Blob | undefined;
    const create = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      output = blob as Blob;
      return 'blob:table-test';
    });
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    try {
      await exportTable({
        format: 'csv',
        tableTitle: 'Fee categories',
        columns: [
          { id: 'name', label: 'Category name' },
          { id: 'totalFeeHeads', label: 'Mapped fee heads' },
          { id: 'description', label: 'Description' },
          { id: 'status', label: 'Status' },
          { id: 'action', label: 'Actions' },
        ],
        columnVisibility: {
          name: true,
          description: true,
          status: false,
          action: true,
          totalFeeHeads: true,
        },
        rows: [
          { name: 'Tuition, "Primary"', totalFeeHeads: 2, description: '=1+1', status: 'Active' },
        ],
      });

      expect(output?.type).toBe('text/csv;charset=utf-8');
      expect((await output?.text())?.replace(/^\uFEFF/, '')).toBe(
        '"Category name","Mapped fee heads","Description"\r\n"Tuition, ""Primary""","2","\'=1+1"'
      );
      expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('Fee categories.csv');
    } finally {
      create.mockRestore();
      revoke.mockRestore();
      click.mockRestore();
    }
  });
  it('writes complete typed Excel rows with frozen identifiers and filters, excluding hidden controls', async () => {
    const XLSX = await import('xlsx');
    const renderDate = vi.fn(() => 'Display-only date');
    let output: Blob | undefined;
    const create = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      output = blob as Blob;
      return 'blob:table-test';
    });
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      await exportTable({
        format: 'excel',
        tableTitle: 'Staff balances',
        columns: [
          { id: 'name', label: 'Staff' },
          { id: 'amount', label: 'Amount', valueType: 'money' },
          { id: 'date', label: 'Date', valueType: 'date', render: renderDate },
          { id: 'actions', label: 'Actions' },
          { id: 'bank', label: 'Bank' },
        ],
        columnVisibility: { name: true, amount: true, date: true, actions: true, bank: false },
        rows: [
          { name: 'Staff A', amount: 1234.56, date: '2026-09-01' },
          { name: 'Staff B', amount: 0, date: '2026-09-02' },
        ],
        context: ['Synthetic school', 'September 2026'],
      });
      const bytes = await output!.arrayBuffer();
      const book = XLSX.read(bytes, { type: 'array', cellDates: true });
      expect(book.Sheets.Data.B2.v).toBe(1234.56);
      expect(book.Sheets.Data.B3.v).toBe(0);
      expect(book.Sheets.Data.C2.t).toBe('d');
      expect(renderDate).not.toHaveBeenCalled();
      expect(book.Sheets.Data.D1).toBeUndefined();
      expect(book.Sheets.Data['!autofilter']?.ref).toBe('A1:C3');
      const archive = XLSX.CFB.read(new Uint8Array(bytes), { type: 'array' });
      const sheetPath = archive.FullPaths.find((name: string) =>
        name.endsWith('/xl/worksheets/sheet1.xml')
      );
      expect(new TextDecoder().decode(XLSX.CFB.find(archive, sheetPath).content)).toContain(
        'state="frozen"'
      );
    } finally {
      create.mockRestore();
      revoke.mockRestore();
      click.mockRestore();
    }
  });
  it('retains numeric precision and dates while keeping masked display values protected', () => {
    expect(
      getTypedCellValueForExport(
        { amount: 1234.56 },
        { id: 'amount', label: 'Amount', filterType: 'number', render: () => '₹1,235' }
      )
    ).toBe(1234.56);
    expect(
      getTypedCellValueForExport(
        { amount: 0 },
        { id: 'amount', label: 'Amount', valueType: 'money' }
      )
    ).toBe(0);
    expect(
      getTypedCellValueForExport(
        { bank: '123456789012' },
        { id: 'bank', label: 'Bank', render: () => '****9012' }
      )
    ).toBe('****9012');
    expect(
      getTypedCellValueForExport(
        { date: '2026-09-01' },
        { id: 'date', label: 'Date', valueType: 'date' }
      )
    ).toBeInstanceOf(Date);
    expect(
      getTypedCellValueForExport(
        { amount: null },
        { id: 'amount', label: 'Amount', valueType: 'money' }
      )
    ).toBeNull();
  });
  it('preserves Gujarati text without encoding it through a Latin code page', () => {
    const question = 'પહેલો સબક કોને કહેવાય છે ?';

    expect(formatCellValue(question)).toBe(question);
  });

  it('preserves Gujarati text extracted from a rendered cell', () => {
    const row: IData = { question: 'પહેલો સબક કોને કહેવાય છે ?' };
    const column = {
      id: 'question',
      label: 'Question',
      render: (value: unknown) => <span>{String(value)}</span>,
    } as IColumn;

    expect(getCellValueForExport(row, column)).toBe(row.question);
  });

  it('converts arbitrary font bytes to base64 without data loss', () => {
    const bytes = new Uint8Array([0, 1, 127, 128, 255]);

    expect(arrayBufferToBase64(bytes.buffer)).toBe('AAF/gP8=');
  });
});
