import test from 'node:test';
import assert from 'node:assert/strict';
import type { CashTransaction, DailyProfitSummary } from '../types/app';
import { buildFinancialReportCsv, buildTransactionDetailCsv } from './financialReport';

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
  activeCount: 5,
  cancelledCount: 1,
};

const activeTx: CashTransaction = {
  id: 'tx_1',
  type: 'income',
  category: 'tiket_event',
  amount: 25000,
  description: 'Tiket Event Lomba - Pak Budi',
  spotNumber: 3,
  sessionId: 'ses_1',
  status: 'active',
  createdAt: '2026-12-03T08:15:00.000Z',
  recordedBy: 'Kasir',
  cancelledBy: null,
  cancelledAt: null,
  cancelReason: null,
};

const cancelledTx: CashTransaction = {
  ...activeTx,
  id: 'tx_2',
  description: 'Kopi salah input',
  status: 'cancelled',
  cancelledBy: 'Master',
  cancelledAt: '2026-12-03T09:00:00.000Z',
  cancelReason: 'Salah nominal',
};

test('financial report CSV contains separate income, expense, profit, and detail sections', () => {
  const csv = buildFinancialReportCsv({
    mode: 'daily',
    periodLabel: '3 Des 2026',
    summary,
    dailyBreakdown: [],
    transactions: [activeTx, cancelledTx],
    printedBy: 'Master',
    printedAt: '03/12/2026 18.00.00',
    modalBalance: 125000,
  });

  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.match(csv, /PEMASUKAN/);
  assert.match(csv, /Tiket Harian,60000/);
  assert.match(csv, /Tiket Event,25000/);
  assert.match(csv, /TOTAL PEMASUKAN,155000/);
  assert.match(csv, /PENGELUARAN/);
  assert.match(csv, /Umpan & Pakan,5000/);
  assert.match(csv, /TOTAL PENGELUARAN,72000/);
  assert.match(csv, /Laba Operasional,138000/);
  assert.match(csv, /Arus Kas Bersih,83000/);
  assert.match(csv, /RINCIAN TRANSAKSI AKTIF/);
  assert.match(csv, /Tiket Event Lomba - Pak Budi/);
  assert.match(csv, /TRANSAKSI DIBATALKAN/);
  assert.match(csv, /Kopi salah input/);
  assert.match(csv, /Salah nominal/);
  assert.doesNotMatch(csv, /Tiket Event Lomba - Pak Budi,25000,Master/);
});

test('transaction detail CSV keeps status and cancellation columns', () => {
  const csv = buildTransactionDetailCsv([activeTx, cancelledTx]);
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.match(csv, /Status/);
  assert.match(csv, /Tiket Event/);
  assert.match(csv, /Aktif/);
  assert.match(csv, /Dibatalkan/);
  assert.match(csv, /Salah nominal/);
});
