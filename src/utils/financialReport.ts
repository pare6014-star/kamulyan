import type {
  CashTransaction,
  DailyProfitSummary,
  MonthlyProfitSummary,
} from '../types/app';
import {
  formatClockTime,
  getCategoryLabel,
  toLocalDateKey,
} from './billing';

export interface FinancialReportInput {
  mode: 'daily' | 'monthly';
  periodLabel: string;
  summary: DailyProfitSummary | MonthlyProfitSummary;
  dailyBreakdown: DailyProfitSummary[];
  transactions: CashTransaction[];
  printedBy: string;
  printedAt: string;
  modalBalance: number;
}

const BOM = '\uFEFF';

function csvEscape(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function csvRow(values: Array<string | number | null | undefined>): string {
  return values.map(csvEscape).join(',');
}

function appendSection(
  lines: string[],
  title: string,
  rows: Array<Array<string | number | null | undefined>>
) {
  lines.push('');
  lines.push(title);
  for (const row of rows) {
    lines.push(csvRow(row));
  }
}

function sortChronologically(transactions: CashTransaction[]): CashTransaction[] {
  return [...transactions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function buildFinancialReportCsv(input: FinancialReportInput): string {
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

  const active = sortChronologically(
    transactions.filter((tx) => tx.status === 'active')
  );
  const cancelled = sortChronologically(
    transactions.filter((tx) => tx.status === 'cancelled')
  );

  const lines: string[] = [
    csvRow(['LAPORAN KEUANGAN TIRTA KAMULYAN']),
    csvRow(['Jenis Laporan', mode === 'daily' ? 'Harian' : 'Bulanan']),
    csvRow(['Periode', periodLabel]),
    csvRow(['Dicetak Oleh', printedBy]),
    csvRow(['Waktu Cetak', printedAt]),
    csvRow(['Catatan', 'Transaksi dibatalkan tidak dihitung ke total laporan']),
  ];

  appendSection(lines, 'PEMASUKAN', [
    ['Kategori', 'Jumlah (Rp)'],
    ['Tiket Harian', summary.ticketIncome],
    ['Tiket Event', summary.eventIncome],
    ['Jual Ikan', summary.fishIncome],
    ['Warung', summary.warungIncome],
    ['Lainnya', summary.otherIncome],
    ['TOTAL PEMASUKAN', summary.totalIncome],
  ]);

  appendSection(lines, 'PENGELUARAN', [
    ['Kategori', 'Jumlah (Rp)'],
    ['Modal Ikan', summary.fishExpense],
    ['Modal Warung', summary.warungExpense],
    ['Umpan & Pakan', summary.feedExpense],
    ['Operasional', summary.operationalExpense],
    ['Lainnya', summary.otherExpense],
    ['TOTAL PENGELUARAN', summary.totalExpense],
  ]);

  appendSection(lines, 'RINGKASAN LABA', [
    ['Komponen', 'Jumlah (Rp)'],
    ['Total Pemasukan', summary.totalIncome],
    ['Pengeluaran Operasional', summary.operatingExpense],
    ['Laba Operasional', summary.operatingProfit],
    ['Total Pengeluaran Termasuk Modal', summary.totalExpense],
    ['Arus Kas Bersih', summary.netCashFlow],
    ['Saldo Modal (akumulasi seluruh data)', modalBalance],
  ]);

  if (mode === 'monthly' && dailyBreakdown.length > 0) {
    const days = [...dailyBreakdown].sort((a, b) => a.dateKey.localeCompare(b.dateKey));

    appendSection(
      lines,
      'REKAP PEMASUKAN HARIAN',
      [
        [
          'Tanggal',
          'Tiket Harian',
          'Tiket Event',
          'Jual Ikan',
          'Warung',
          'Lainnya',
          'Total Pemasukan',
        ],
        ...days.map((day) => [
          day.dateKey,
          day.ticketIncome,
          day.eventIncome,
          day.fishIncome,
          day.warungIncome,
          day.otherIncome,
          day.totalIncome,
        ]),
      ]
    );

    appendSection(
      lines,
      'REKAP PENGELUARAN HARIAN',
      [
        [
          'Tanggal',
          'Modal Ikan',
          'Modal Warung',
          'Umpan & Pakan',
          'Operasional',
          'Lainnya',
          'Total Pengeluaran',
        ],
        ...days.map((day) => [
          day.dateKey,
          day.fishExpense,
          day.warungExpense,
          day.feedExpense,
          day.operationalExpense,
          day.otherExpense,
          day.totalExpense,
        ]),
      ]
    );

    appendSection(
      lines,
      'REKAP LABA HARIAN',
      [
        ['Tanggal', 'Laba Operasional', 'Arus Kas Bersih'],
        ...days.map((day) => [day.dateKey, day.operatingProfit, day.netCashFlow]),
      ]
    );
  }

  appendSection(
    lines,
    'RINCIAN TRANSAKSI AKTIF',
    [
      ['Tanggal', 'Waktu', 'Jenis', 'Kategori', 'Keterangan', 'Nominal (Rp)', 'Operator'],
      ...active.map((tx) => [
        toLocalDateKey(tx.createdAt),
        formatClockTime(tx.createdAt),
        tx.type === 'income' ? 'Uang Masuk' : 'Uang Keluar',
        getCategoryLabel(tx.category),
        tx.description,
        tx.amount,
        tx.recordedBy,
      ]),
    ]
  );

  if (cancelled.length > 0) {
    appendSection(
      lines,
      'TRANSAKSI DIBATALKAN (TIDAK MASUK TOTAL)',
      [
        [
          'Tanggal',
          'Waktu',
          'Jenis',
          'Kategori',
          'Keterangan',
          'Nominal (Rp)',
          'Dibatalkan Oleh',
          'Alasan',
        ],
        ...cancelled.map((tx) => [
          toLocalDateKey(tx.createdAt),
          formatClockTime(tx.createdAt),
          tx.type === 'income' ? 'Uang Masuk' : 'Uang Keluar',
          getCategoryLabel(tx.category),
          tx.description,
          tx.amount,
          tx.cancelledBy ?? '',
          tx.cancelReason ?? '',
        ]),
      ]
    );
  }

  return BOM + lines.join('\r\n');
}

export function buildTransactionDetailCsv(transactions: CashTransaction[]): string {
  const header = [
    'Tanggal',
    'Waktu',
    'Jenis',
    'Kategori',
    'Keterangan',
    'Berat (kg)',
    'Jumlah (ekor)',
    'Lapak',
    'Nominal (Rp)',
    'Status',
    'Dicatat Oleh',
    'Dibatalkan Oleh',
    'Alasan Batal',
  ];

  const rows = sortChronologically(transactions).map((tx) => [
    toLocalDateKey(tx.createdAt),
    formatClockTime(tx.createdAt),
    tx.type === 'income' ? 'Uang Masuk' : 'Uang Keluar / Modal',
    getCategoryLabel(tx.category),
    tx.description,
    tx.weightKg ?? '',
    tx.fishCount ?? '',
    tx.spotNumber ? `Lapak ${tx.spotNumber}` : '',
    tx.amount,
    tx.status === 'active' ? 'Aktif' : 'Dibatalkan',
    tx.recordedBy,
    tx.cancelledBy ?? '',
    tx.cancelReason ?? '',
  ]);

  return BOM + [header, ...rows].map(csvRow).join('\r\n');
}
