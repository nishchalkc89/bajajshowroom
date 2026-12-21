import { toast } from 'sonner';
import { date, num, today } from './format';

export type Column<T> = { head: string; get: (r: T) => string | number | null | undefined; kind?: 'money' | 'date' | 'number' };
export type Sheet<T = any> = { title: string; sub?: string; columns: Column<T>[]; rows: T[]; totals?: (string | number | null)[] };

const plain = (s: string) => s.replace(/[–—]/g, '-').replace(/→/g, '->').replace(/[^\x20-\xff]/g, ''); // the built-in PDF font is Latin only
const text = <T,>(c: Column<T>, r: T) => {
  const v = c.get(r);
  if (v === null || v === undefined || v === '') return '';
  return c.kind === 'money' || c.kind === 'number' ? num(Number(v)) : c.kind === 'date' ? date(String(v)) : plain(String(v));
};
const fileName = (t: string) => `MotoLedger-${t.replace(/[^\w]+/g, '-')}-${today()}`;

/** One or more tables in a single PDF. Returned when `open` is false, so reports can be previewed. */
export async function exportPdf(sheets: Sheet[], name = sheets[0].title) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: sheets.some((s) => s.columns.length > 6) ? 'landscape' : 'portrait', unit: 'pt' });
  const w = doc.internal.pageSize.getWidth();
  let y = 0;
  sheets.forEach((s, i) => {
    if (i === 0) {
      doc.setFillColor(6, 40, 54).rect(0, 0, w, 64, 'F');
      doc.setTextColor(255).setFont('helvetica', 'bold').setFontSize(18).text('Moto', 36, 34);
      const x = 36 + doc.getTextWidth('Moto');
      doc.setTextColor(47, 211, 160).text('Ledger', x, 34);
      doc.setTextColor(200, 225, 235).setFont('helvetica', 'normal').setFontSize(9).text('Recondition & Resale System', 36, 49);
      doc.text(`Generated ${date(today())}`, w - 36, 49, { align: 'right' });
      y = 92;
    } else y += 34;
    if (y > doc.internal.pageSize.getHeight() - 110) { doc.addPage(); y = 48; }
    doc.setTextColor(6, 13, 38).setFont('helvetica', 'bold').setFontSize(13).text(plain(s.title), 36, y);
    if (s.sub) doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(63, 84, 117).text(plain(s.sub), 36, y + 14);
    autoTable(doc, {
      startY: y + 22,
      head: [s.columns.map((c) => c.head)],
      body: s.rows.map((r) => s.columns.map((c) => text(c, r))),
      foot: s.totals ? [s.totals.map((t) => (t === null ? '' : typeof t === 'number' ? num(t) : t))] : undefined,
      showFoot: 'lastPage',
      margin: { left: 36, right: 36 },
      styles: { fontSize: 8, cellPadding: 5, textColor: [6, 13, 38], lineColor: [213, 227, 241], lineWidth: 0.5 },
      headStyles: { fillColor: [1, 69, 98], textColor: 255 },
      footStyles: { fillColor: [222, 248, 236], textColor: [6, 13, 38] },
      alternateRowStyles: { fillColor: [244, 249, 254] },
      didParseCell: (d) => { if (d.section !== 'body' && ['money', 'number'].includes(s.columns[d.column.index]?.kind || '')) d.cell.styles.halign = 'right'; },
      columnStyles: Object.fromEntries(s.columns.map((c, n) => [n, { halign: c.kind === 'money' || c.kind === 'number' ? 'right' : 'left' }])),
    });
    y = (doc as any).lastAutoTable.finalY;
  });
  doc.save(`${fileName(name)}.pdf`);
}

export async function exportExcel(sheets: Sheet[], name = sheets[0].title) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const data = sheets.map((s) => {
    const head = s.columns.map((c) => ({ value: c.head, fontWeight: 'bold' as const, backgroundColor: '#014562', textColor: '#FFFFFF' }));
    const body = s.rows.map((r) =>
      s.columns.map((c) => {
        const v = c.get(r);
        if (v === null || v === undefined || v === '') return null;
        if (c.kind === 'money' || c.kind === 'number') return { value: Number(v), type: Number, format: c.kind === 'money' ? '#,##0.00' : '0' };
        if (c.kind === 'date') return { value: new Date(`${String(v).slice(0, 10)}T00:00:00Z`), type: Date, format: 'yyyy-mm-dd' };
        return { value: String(v), type: String };
      }),
    );
    const foot = s.totals ? [s.totals.map((t) => (t === null ? null : { value: t as any, type: (typeof t === 'number' ? Number : String) as any, fontWeight: 'bold' as const, ...(typeof t === 'number' ? { format: '#,##0.00' } : {}) }))] : [];
    return { data: [head, ...body, ...foot], sheet: s.title.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), columns: s.columns.map((c) => ({ width: c.kind ? 15 : 24 })) };
  });
  await (writeXlsxFile as any)(data).toFile(`${fileName(name)}.xlsx`);
}

export async function runExport(kind: 'pdf' | 'excel', sheets: Sheet[], name?: string) {
  if (!sheets.some((s) => s.rows.length)) return void toast.info('There is nothing to export yet.');
  try {
    await (kind === 'pdf' ? exportPdf : exportExcel)(sheets, name);
    toast.success(kind === 'pdf' ? 'PDF downloaded' : 'Excel file downloaded');
  } catch (e) {
    console.error(e);
    toast.error('The export failed. Please try again.');
  }
}

/** Print one element (an invoice or voucher) on its own. Browsers offer "Save as PDF" there too. */
export function printNode(node: HTMLElement | null) {
  if (!node) return;
  document.getElementById('print-root')?.remove();
  const root = Object.assign(document.createElement('div'), { id: 'print-root' });
  root.append(node.cloneNode(true));
  document.body.append(root);
  window.addEventListener('afterprint', () => root.remove(), { once: true });
  setTimeout(() => window.print(), 60);
}
