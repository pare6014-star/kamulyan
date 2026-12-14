import { jsPDF } from 'jspdf';
import autoTable, { type CellDef, type RowInput } from 'jspdf-autotable';
import type { CashTransaction, TransactionCategory } from '../types/app';
import { formatRupiah, toLocalDateKey } from './billing';
import type { FinancialReportInput } from './financialReport';

const PAGE_MARGIN = 12;
const PAGE_WIDTH = 210;

type Rgb = [number, number, number];

const BLUE: Rgb = [37, 78, 160];
const WHITE: Rgb = [255, 255, 255];
const GROUP_BG: Rgb = [238, 243, 250];
const SUBTOTAL_BG: Rgb = [219, 229, 244];
const TOTAL_BG: Rgb = [199, 214, 236];
const RED_BG: Rgb = [250, 214, 210];
const RED_TEXT: Rgb = [150, 26, 26];
const GRID: Rgb = [203, 210, 222];
const DARK_TEXT: Rgb = [40, 45, 55];
const MUTED_TEXT: Rgb = [95, 105, 120];

interface CategoryGroup {
  label: string;
  categories: TransactionCategory[];
}

interface TransactionGroup {
  label: string;
  items: CashTransaction[];
  total: number;
}

const INCOME_GROUPS: CategoryGroup[] = [
  { label: 'Tiket Harian', categories: ['ticket'] },
  { label: 'Tiket Event', categories: ['tiket_event'] },
  { label: 'Jual Ikan', categories: ['jual_ikan'] },
  { label: 'Warung', categories: ['warung'] },
];

const EXPENSE_GROUPS: CategoryGroup[] = [
  { label: 'Modal Ikan', categories: ['modal_ikan'] },
  { label: 'Modal Warung', categories: ['modal_warung'] },
  { label: 'Umpan & Pakan', categories: ['umpan_pakan'] },
  { label: 'Operasional', categories: ['operational'] },
];

function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  return year && month && day ? `${day}/${month}/${year}` : dateKey;
}

function transactionDate(tx: CashTransaction): string {
  return formatDateKey(toLocalDateKey(tx.createdAt));
}

function qtyLabel(tx: CashTransaction): string {
  if (typeof tx.weightKg === 'number' && tx.weightKg > 0) {
    return `${tx.weightKg} kg`;
  }
  if (typeof tx.fishCount === 'number' && tx.fishCount > 0) {
    return `${tx.fishCount} ekor`;
  }
  return '1';
}

function buildGroups(
  transactions: CashTransaction[],
  type: 'income' | 'expense',
  defs: CategoryGroup[]
): TransactionGroup[] {
  const scoped = transactions.filter((tx) => tx.status === 'active' && tx.type === type);
  const knownCategories = new Set<string>(defs.flatMap((def) => def.categories));

  const groups: TransactionGroup[] = defs
    .map((def) => {
      const items = scoped.filter((tx) => def.categories.includes(tx.category));
      return {
        label: def.label,
        items,
        total: items.reduce((sum, tx) => sum + tx.amount, 0),
      };
    })
    .filter((group) => group.items.length > 0);

  const unmatched = scoped.filter((tx) => !knownCategories.has(tx.category));
  if (unmatched.length > 0) {
    groups.push({
      label: type === 'income' ? 'Pemasukan Lainnya' : 'Pengeluaran Lainnya',
      items: unmatched,
      total: unmatched.reduce((sum, tx) => sum + tx.amount, 0),
    });
  }

  return groups;
}

function pushSectionRow(body: RowInput[], label: string) {
  body.push([
    {
      content: label,
      colSpan: 4,
      styles: { fillColor: BLUE, textColor: WHITE, fontStyle: 'bold', fontSize: 9 },
    },
  ]);
}

function pushEmptyRow(body: RowInput[], label: string) {
  body.push([
    {
      content: label,
      colSpan: 4,
      styles: { textColor: MUTED_TEXT, fontStyle: 'italic' },
    },
  ]);
}

function pushGroupRows(body: RowInput[], group: TransactionGroup) {
  body.push([
    {
      content: group.label,
      colSpan: 2,
      styles: { fillColor: GROUP_BG, fontStyle: 'bold' },
    },
    {
      content: `${group.items.length} item`,
      styles: { fillColor: GROUP_BG, halign: 'right', textColor: MUTED_TEXT },
    },
    {
      content: '',
      styles: { fillColor: GROUP_BG },
    },
  ]);

  for (const tx of group.items) {
    body.push([
      { content: transactionDate(tx) },
      { content: tx.description },
      { content: qtyLabel(tx), styles: { halign: 'right' } },
      { content: formatRupiah(tx.amount), styles: { halign: 'right' } },
    ]);
  }

  body.push([
    {
      content: `Total ${group.label}`,
      colSpan: 2,
      styles: { fillColor: SUBTOTAL_BG, fontStyle: 'bold' },
    },
    { content: '', styles: { fillColor: SUBTOTAL_BG } },
    {
      content: formatRupiah(group.total),
      styles: { fillColor: SUBTOTAL_BG, fontStyle: 'bold', halign: 'right' },
    },
  ]);
}

function pushTotalRow(body: RowInput[], label: string, itemCount: number, total: number) {
  body.push([
    {
      content: label,
      colSpan: 2,
      styles: { fillColor: TOTAL_BG, fontStyle: 'bold' },
    },
    {
      content: `${itemCount} item`,
      styles: { fillColor: TOTAL_BG, fontStyle: 'bold', halign: 'right' },
    },
    {
      content: formatRupiah(total),
      styles: { fillColor: TOTAL_BG, fontStyle: 'bold', halign: 'right' },
    },
  ]);
}

function lastTableY(doc: jsPDF): number {
  const withTable = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  return withTable.lastAutoTable?.finalY ?? 40;
}

function addSectionTitle(doc: jsPDF, title: string, y: number): number {
  if (y > 262) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 45, 70);
  doc.text(title, PAGE_MARGIN, y);
  return y + 3;
}

function drawFooter(doc: jsPDF, printedBy: string, printedAt: string) {
  const pageCount = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(110, 118, 130);
    doc.text(`Dicetak: ${printedAt} - ${printedBy}`, PAGE_MARGIN, pageHeight - 8);
    doc.text(
      `Halaman ${page} dari ${pageCount}`,
      PAGE_WIDTH - PAGE_MARGIN,
      pageHeight - 8,
      { align: 'right' }
    );
  }
}

export function buildFinancialReportPdf(input: FinancialReportInput): jsPDF {
  const {
    mode,
    periodLabel,
    summary,
    dailyBreakdown,
    transactions,
    printedBy,
    printedAt,
    modalBalance,
  } = input;

  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(25, 35, 55);
  doc.text('LAPORAN KEUANGAN TIRTA KAMULYAN', PAGE_MARGIN, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(70, 78, 92);
  doc.text(
    `Jenis Laporan: ${mode === 'daily' ? 'Harian' : 'Bulanan'}   |   Periode: ${periodLabel}`,
    PAGE_MARGIN,
    23
  );
  doc.text(`Dicetak: ${printedAt} oleh ${printedBy}`, PAGE_MARGIN, 28);
  doc.setFontSize(8);
  doc.text(
    'Catatan: transaksi berstatus Dibatalkan tidak dihitung ke total laporan.',
    PAGE_MARGIN,
    33
  );

  doc.setDrawColor(180, 190, 205);
  doc.setLineWidth(0.2);
  doc.line(PAGE_MARGIN, 35, PAGE_WIDTH - PAGE_MARGIN, 35);

  const body: RowInput[] = [];

  const incomeGroups = buildGroups(transactions, 'income', INCOME_GROUPS);
  const expenseGroups = buildGroups(transactions, 'expense', EXPENSE_GROUPS);

  pushSectionRow(body, 'PEMASUKAN');
  if (incomeGroups.length === 0) {
    pushEmptyRow(body, 'Belum ada pemasukan pada periode ini.');
  } else {
    for (const group of incomeGroups) {
      pushGroupRows(body, group);
    }
  }
  pushTotalRow(
    body,
    'TOTAL PEMASUKAN',
    incomeGroups.reduce((sum, group) => sum + group.items.length, 0),
    summary.totalIncome
  );

  pushSectionRow(body, 'PENGELUARAN');
  if (expenseGroups.length === 0) {
    pushEmptyRow(body, 'Belum ada pengeluaran pada periode ini.');
  } else {
    for (const group of expenseGroups) {
      pushGroupRows(body, group);
    }
  }
  pushTotalRow(
    body,
    'TOTAL PENGELUARAN',
    expenseGroups.reduce((sum, group) => sum + group.items.length, 0),
    summary.totalExpense
  );

  const grandTotalCell: CellDef = {
    content: 'ARUS KAS BERSIH (GRAND TOTAL)',
    colSpan: 3,
    styles: { fillColor: RED_BG, textColor: RED_TEXT, fontStyle: 'bold', fontSize: 9 },
  };
  body.push([
    grandTotalCell,
    {
      content: formatRupiah(summary.netCashFlow),
      styles: {
        fillColor: RED_BG,
        textColor: RED_TEXT,
        fontStyle: 'bold',
        halign: 'right',
        fontSize: 9,
      },
    },
  ]);

  autoTable(doc, {
    startY: 40,
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN, top: 18, bottom: 16 },
    head: [['Tanggal', 'Keterangan', 'Qty', 'Nominal']],
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 1.6,
      lineColor: GRID,
      lineWidth: 0.1,
      textColor: DARK_TEXT,
      valign: 'middle',
    },
    headStyles: {
      fillColor: BLUE,
      textColor: WHITE,
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 18, halign: 'right' },
      3: { cellWidth: 34, halign: 'right' },
    },
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
  });

  let cursor = lastTableY(doc) + 9;
  cursor = addSectionTitle(doc, 'RINGKASAN LABA', cursor);
  autoTable(doc, {
    startY: cursor,
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN, top: 18, bottom: 16 },
    head: [['Komponen', 'Jumlah']],
    body: [
      ['Total Pemasukan', formatRupiah(summary.totalIncome)],
      ['Total Pengeluaran (termasuk modal)', formatRupiah(summary.totalExpense)],
      ['Laba Operasional', formatRupiah(summary.operatingProfit)],
      [
        {
          content: 'Arus Kas Bersih',
          styles: { fontStyle: 'bold', fillColor: RED_BG, textColor: RED_TEXT },
        },
        {
          content: formatRupiah(summary.netCashFlow),
          styles: { fontStyle: 'bold', fillColor: RED_BG, textColor: RED_TEXT, halign: 'right' },
        },
      ],
      ['Saldo Modal (akumulasi seluruh data)', formatRupiah(modalBalance)],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 1.8,
      lineColor: GRID,
      lineWidth: 0.1,
      textColor: DARK_TEXT,
    },
    headStyles: {
      fillColor: BLUE,
      textColor: WHITE,
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 42, halign: 'right' },
    },
  });

  if (mode === 'monthly' && dailyBreakdown.length > 0) {
    const days = [...dailyBreakdown].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    cursor = lastTableY(doc) + 9;
    cursor = addSectionTitle(doc, 'REKAP HARIAN', cursor);
    autoTable(doc, {
      startY: cursor,
      margin: { left: PAGE_MARGIN, right: PAGE_MARGIN, top: 18, bottom: 16 },
      head: [['Tanggal', 'Pemasukan', 'Pengeluaran', 'Laba Operasional', 'Arus Kas Bersih']],
      body: days.map((day) => [
        formatDateKey(day.dateKey),
        formatRupiah(day.totalIncome),
        formatRupiah(day.totalExpense),
        formatRupiah(day.operatingProfit),
        formatRupiah(day.netCashFlow),
      ]),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 1.6,
        lineColor: GRID,
        lineWidth: 0.1,
        textColor: DARK_TEXT,
      },
      headStyles: {
        fillColor: BLUE,
        textColor: WHITE,
        fontStyle: 'bold',
        fontSize: 8,
      },
      columnStyles: {
        0: { cellWidth: 26 },
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
    });
  }

  const cancelled = transactions
    .filter((tx) => tx.status === 'cancelled')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  if (cancelled.length > 0) {
    cursor = lastTableY(doc) + 9;
    cursor = addSectionTitle(doc, 'TRANSAKSI DIBATALKAN (TIDAK MASUK TOTAL)', cursor);
    autoTable(doc, {
      startY: cursor,
      margin: { left: PAGE_MARGIN, right: PAGE_MARGIN, top: 18, bottom: 16 },
      head: [['Tanggal', 'Keterangan', 'Kategori', 'Nominal', 'Dibatalkan Oleh', 'Alasan']],
      body: cancelled.map((tx) => [
        transactionDate(tx),
        tx.description,
        tx.type === 'income' ? `Masuk - ${tx.category}` : `Keluar - ${tx.category}`,
        formatRupiah(tx.amount),
        tx.cancelledBy ?? '-',
        tx.cancelReason ?? '-',
      ]),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.5,
        cellPadding: 1.4,
        lineColor: GRID,
        lineWidth: 0.1,
        textColor: MUTED_TEXT,
      },
      headStyles: {
        fillColor: [120, 128, 142],
        textColor: WHITE,
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      columnStyles: {
        0: { cellWidth: 20 },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 30 },
        3: { cellWidth: 26, halign: 'right' },
        4: { cellWidth: 22 },
        5: { cellWidth: 'auto' },
      },
    });
  }

  drawFooter(doc, printedBy, printedAt);

  return doc;
}
