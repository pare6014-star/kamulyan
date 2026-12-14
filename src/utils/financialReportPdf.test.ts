import test from 'node:test';
import assert from 'node:assert/strict';
import type { CashTransaction, DailyProfitSummary } from '../types/app';
import { buildFinancialReportPdf } from './financialReportPdf';

const summary: DailyProfitSummary = {
  dateKey: '2026-12-03',
  ticketIncome: 60000,
  eventIncome: 25000,
  fishIncome: 45000,
  warungIncome: 25000,
  otherIncome: 0,
  totalIncome: 155000,
  fishExpense: 40000,
  warungExpense: 15000,
  feedExpense: 5000,
  operationalExpense: 10000,
  otherExpense: 2000,
  modalExpense: 55000,
  operatingExpense: 17000,
  totalExpense: 72000,
  operatingProfit: 138000,
  netCashFlow: 83000,
  netProfit: 138000,
  activeCount: 8,
  cancelledCount: 1,
};

const baseTransactions: CashTransaction[] = [
  {
    id: 'tx_1',
    type: 'income',
    category: 'ticket',
    amount: 30000,
    weightKg: null,
    fishCount: null,
    description: 'Tiket Harian Lapak #1 (Pak Budi)',
    spotNumber: 1,
    sessionId: 'ses_1',
    status: 'active',
    createdAt: '2026-12-03T08:00:00.000Z',
    recordedBy: 'Kasir',
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
  },
  {
    id: 'tx_2',
    type: 'income',
    category: 'tiket_event',
    amount: 25000,
    weightKg: null,
    fishCount: null,
    description: 'Tiket Event Lomba Mancing - Pak Budi',
    spotNumber: 1,
    sessionId: 'ses_1',
    status: 'active',
    createdAt: '2026-12-03T09:00:00.000Z',
    recordedBy: 'Kasir',
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
  },
  {
    id: 'tx_3',
    type: 'income',
    category: 'jual_ikan',
    amount: 45000,
    weightKg: 1.5,
    fishCount: null,
    description: 'Jual ikan lele 1,5 kg',
    spotNumber: null,
    sessionId: null,
    status: 'active',
    createdAt: '2026-12-03T10:00:00.000Z',
    recordedBy: 'Kasir',
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
  },
  {
    id: 'tx_4',
    type: 'expense',
    category: 'umpan_pakan',
    amount: 5000,
    weightKg: null,
    fishCount: null,
    description: 'Umpan cacing',
    spotNumber: null,
    sessionId: null,
    status: 'active',
    createdAt: '2026-12-03T08:30:00.000Z',
    recordedBy: 'Kasir',
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
  },
  {
    id: 'tx_5',
    type: 'income',
    category: 'warung',
    amount: 10000,
    weightKg: null,
    fishCount: null,
    description: 'Kopi salah input',
    spotNumber: null,
    sessionId: null,
    status: 'cancelled',
    createdAt: '2026-12-03T11:00:00.000Z',
    recordedBy: 'Kasir',
    cancelledBy: 'Master',
    cancelledAt: '2026-12-03T11:05:00.000Z',
    cancelReason: 'Salah nominal',
  },
];

function assertPdf(doc: ReturnType<typeof buildFinancialReportPdf>) {
  const output = doc.output('arraybuffer');
  const bytes = new Uint8Array(output);
  assert.ok(bytes.byteLength > 1200);
  const header = new TextDecoder().decode(bytes.slice(0, 4));
  assert.equal(header, '%PDF');
  assert.ok(doc.getNumberOfPages() >= 1);
}

test('buildFinancialReportPdf creates a valid daily PDF', () => {
  const doc = buildFinancialReportPdf({
    mode: 'daily',
    periodLabel: '3 Des 2026',
    summary,
    dailyBreakdown: [],
    transactions: baseTransactions,
    printedBy: 'Master',
    printedAt: '03/12/2026 18.00.00',
    modalBalance: 125000,
  });
  assertPdf(doc);
});

test('buildFinancialReportPdf includes monthly recap when provided', () => {
  const doc = buildFinancialReportPdf({
    mode: 'monthly',
    periodLabel: 'Desember 2026',
    summary: { ...summary, monthKey: '2026-12', dailyBreakdown: [summary] },
    dailyBreakdown: [summary],
    transactions: baseTransactions,
    printedBy: 'Kasir',
    printedAt: '31/12/2026 20.00.00',
    modalBalance: -25000,
  });
  assertPdf(doc);
});
