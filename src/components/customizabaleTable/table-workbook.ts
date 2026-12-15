import * as XLSX from 'xlsx';

export type WorkbookCell = string | number | boolean | Date | null;

export type TableWorkbook = {
  head: string[];
  rows: WorkbookCell[][];
  title: string;
  details: string[];
};

export function writeTableWorkbook({ head, rows, title, details }: TableWorkbook): ArrayBuffer {
  const worksheet = XLSX.utils.aoa_to_sheet([head, ...rows], { cellDates: true });
  worksheet['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: rows.length, c: Math.max(0, head.length - 1) },
    }),
  };
  worksheet['!cols'] = head.map((label) => ({
    wch: Math.min(45, Math.max(16, label.length + 3)),
  }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([[title], ...details.map((line) => [line])]),
    'Details'
  );
  // SheetJS CE does not serialize frozen panes; amend its own OOXML archive.
  const archive = XLSX.CFB.read(
    new Uint8Array(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })),
    { type: 'array' }
  );
  const sheetPath = archive.FullPaths.find((name: string) =>
    name.endsWith('/xl/worksheets/sheet1.xml')
  );
  if (!sheetPath)
    throw new Error('The Excel worksheet could not be prepared. Try exporting again.');
  const entry = XLSX.CFB.find(archive, sheetPath);
  const xml = new TextDecoder().decode(entry.content);
  const frozenColumns = Math.min(2, head.length);
  const view = `<sheetView workbookViewId="0"><pane xSplit="${frozenColumns}" ySplit="1" topLeftCell="${XLSX.utils.encode_cell({ r: 1, c: frozenColumns })}" activePane="bottomRight" state="frozen"/></sheetView>`;
  XLSX.CFB.utils.cfb_add(
    archive,
    sheetPath,
    new TextEncoder().encode(
      xml.replace(/<sheetViews>[\s\S]*?<\/sheetViews>/, `<sheetViews>${view}</sheetViews>`)
    )
  );
  return new Uint8Array(XLSX.CFB.write(archive, { type: 'array', fileType: 'zip' })).buffer;
}
