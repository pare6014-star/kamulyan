import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authenticateUser,
  canCancelRecord,
  canDeletePermanently,
  canEditTariff,
} from './auth';
import {
  calculateChange,
  calculateDailySummary,
  calculateFishSaleAmount,
  calculateModalBalance,
  calculateMonthlySummary,
  calculateTicketCharge,
  DEFAULT_TARIFF,
  formatDuration,
  formatRupiah,
  resolveCashReceived,
} from './billing';
import type { CashTransaction } from '../types/app';

test('authentication validates Master and Kasir credentials accurately', () => {
  const master = authenticateUser('admin1', 'master1');
  assert.ok(master);
  assert.equal(master.displayName, 'Master');
  assert.equal(master.role, 'master');

  const kasir = authenticateUser('Admin2', 'admin2');
  assert.ok(kasir);
  assert.equal(kasir.displayName, 'Kasir');
  assert.equal(kasir.role, 'kasir');

  assert.equal(authenticateUser('admin1', 'wrong'), null);
  assert.equal(authenticateUser('admin2', 'master1'), null);
  assert.equal(authenticateUser('', ''), null);
});

test('role permissions allow Kasir to cancel but only Master to delete permanently or edit tariff', () => {
  const master = authenticateUser('admin1', 'master1');
  const kasir = authenticateUser('admin2', 'admin2');

  assert.equal(canCancelRecord(kasir), true);
  assert.equal(canDeletePermanently(kasir), false);
  assert.equal(canEditTariff(kasir), false);

  assert.equal(canCancelRecord(master), true);
  assert.equal(canDeletePermanently(master), true);
  assert.equal(canEditTariff(master), true);
});

test('duration billing enforces minimum duration and rounding interval', () => {
  const start = '2026-12-03T08:00:00.000Z';

  const shortSession = calculateTicketCharge(start, '2026-12-03T08:25:00.000Z', DEFAULT_TARIFF);
  assert.equal(shortSession.elapsedMinutes, 25);
  assert.equal(shortSession.billedMinutes, 60);
  assert.equal(shortSession.fee, 15000);

  const mediumSession = calculateTicketCharge(start, '2026-12-03T09:15:00.000Z', DEFAULT_TARIFF);
  assert.equal(mediumSession.elapsedMinutes, 75);
  assert.equal(mediumSession.billedMinutes, 90);
  assert.equal(mediumSession.fee, 22500);

  const twoHours = calculateTicketCharge(start, '2026-12-03T10:00:00.000Z', DEFAULT_TARIFF);
  assert.equal(twoHours.billedMinutes, 120);
  assert.equal(twoHours.fee, 30000);
});

test('daily and monthly summaries separate ticket, fish, warung, and modal/expense and ignore cancelled items', () => {
  const transactions: CashTransaction[] = [
    {
      id: '1',
      type: 'income',
      category: 'ticket',
      amount: 30000,
      description: 'Lapak #5',
      spotNumber: 5,
      sessionId: 's1',
      status: 'active',
      createdAt: new Date(2026, 11, 3, 10, 0, 0).toISOString(),
      recordedBy: 'Kasir',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
    {
      id: '2',
      type: 'income',
      category: 'jual_ikan',
      amount: 45000,
      weightKg: 1.5,
      description: 'Jual Ikan 1.5 kg · Lapak #5',
      spotNumber: 5,
      sessionId: null,
      status: 'active',
      createdAt: new Date(2026, 11, 3, 10, 30, 0).toISOString(),
      recordedBy: 'Kasir',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
    {
      id: '3',
      type: 'income',
      category: 'warung',
      amount: 25000,
      description: 'Kopi & mie',
      spotNumber: null,
      sessionId: null,
      status: 'active',
      createdAt: new Date(2026, 11, 3, 11, 0, 0).toISOString(),
      recordedBy: 'Kasir',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
    {
      id: '4',
      type: 'expense',
      category: 'modal_ikan',
      amount: 40000,
      description: 'Beli ikan lele',
      spotNumber: null,
      sessionId: null,
      status: 'active',
      createdAt: new Date(2026, 11, 3, 9, 0, 0).toISOString(),
      recordedBy: 'Master',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
    {
      id: '5',
      type: 'expense',
      category: 'modal_warung',
      amount: 15000,
      description: 'Gas & gula',
      spotNumber: null,
      sessionId: null,
      status: 'active',
      createdAt: new Date(2026, 11, 3, 9, 15, 0).toISOString(),
      recordedBy: 'Kasir',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
    {
      id: '6',
      type: 'income',
      category: 'warung',
      amount: 50000,
      description: 'Salah ketik',
      spotNumber: null,
      sessionId: null,
      status: 'cancelled',
      createdAt: new Date(2026, 11, 3, 12, 0, 0).toISOString(),
      recordedBy: 'Kasir',
      cancelledBy: 'Kasir',
      cancelledAt: new Date(2026, 11, 3, 12, 2, 0).toISOString(),
      cancelReason: 'Salah nominal',
    },
    {
      id: '7',
      type: 'income',
      category: 'ticket',
      amount: 45000,
      description: 'Lapak #12',
      spotNumber: 12,
      sessionId: 's2',
      status: 'active',
      createdAt: new Date(2026, 11, 2, 16, 0, 0).toISOString(),
      recordedBy: 'Master',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
    {
      id: '8',
      type: 'income',
      category: 'tiket_event',
      amount: 20000,
      description: 'Tiket Event Lomba Mancing - Lapak #12',
      spotNumber: 12,
      sessionId: 's2',
      status: 'active',
      createdAt: new Date(2026, 11, 3, 13, 0, 0).toISOString(),
      recordedBy: 'Master',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
    {
      id: '9',
      type: 'expense',
      category: 'umpan_pakan',
      amount: 5000,
      description: 'Umpan cacing',
      spotNumber: null,
      sessionId: null,
      status: 'active',
      createdAt: new Date(2026, 11, 3, 9, 30, 0).toISOString(),
      recordedBy: 'Kasir',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
    {
      id: '10',
      type: 'expense',
      category: 'other',
      amount: 2000,
      description: 'Parkir',
      spotNumber: null,
      sessionId: null,
      status: 'active',
      createdAt: new Date(2026, 11, 3, 9, 45, 0).toISOString(),
      recordedBy: 'Kasir',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
  ];

  const dec3 = calculateDailySummary(transactions, '2026-12-03');
  assert.equal(dec3.ticketIncome, 30000);
  assert.equal(dec3.eventIncome, 20000);
  assert.equal(dec3.fishIncome, 45000);
  assert.equal(dec3.warungIncome, 25000);
  assert.equal(dec3.totalIncome, 120000);
  assert.equal(dec3.fishExpense, 40000);
  assert.equal(dec3.warungExpense, 15000);
  assert.equal(dec3.feedExpense, 5000);
  assert.equal(dec3.otherExpense, 2000);
  assert.equal(dec3.operationalExpense, 0);
  assert.equal(dec3.modalExpense, 55000);
  assert.equal(dec3.operatingExpense, 7000);
  assert.equal(dec3.totalExpense, 62000);
  assert.equal(dec3.operatingProfit, 113000);
  assert.equal(dec3.netCashFlow, 58000);
  assert.equal(dec3.netProfit, 113000);
  assert.equal(dec3.activeCount, 8);
  assert.equal(dec3.cancelledCount, 1);

  const decMonth = calculateMonthlySummary(transactions, '2026-12');
  assert.equal(decMonth.ticketIncome, 75000);
  assert.equal(decMonth.eventIncome, 20000);
  assert.equal(decMonth.fishIncome, 45000);
  assert.equal(decMonth.warungIncome, 25000);
  assert.equal(decMonth.totalIncome, 165000);
  assert.equal(decMonth.feedExpense, 5000);
  assert.equal(decMonth.otherExpense, 2000);
  assert.equal(decMonth.operatingExpense, 7000);
  assert.equal(decMonth.operationalExpense, 0);
  assert.equal(decMonth.modalExpense, 55000);
  assert.equal(decMonth.totalExpense, 62000);
  assert.equal(decMonth.operatingProfit, 158000);
  assert.equal(decMonth.netCashFlow, 103000);
  assert.equal(decMonth.netProfit, 158000);
  assert.equal(decMonth.dailyBreakdown.length, 2);
});

test('fish sale amount and cash change are calculated automatically', () => {
  assert.equal(calculateFishSaleAmount(1.5, 30000), 45000);
  assert.equal(calculateFishSaleAmount(2, 30000), 60000);
  assert.equal(calculateFishSaleAmount(0, 30000), 0);
  assert.equal(calculateFishSaleAmount(1.5, 0), 0);

  assert.equal(calculateChange(45000, 50000), 5000);
  assert.equal(calculateChange(45000, 45000), 0);
  assert.equal(calculateChange(45000, 40000), -5000);

  assert.equal(resolveCashReceived('', 45000), 45000);
  assert.equal(resolveCashReceived('   ', 45000), 45000);
  assert.equal(resolveCashReceived('50000', 45000), 50000);
  assert.equal(resolveCashReceived('40.000', 45000), 40000);
  assert.equal(resolveCashReceived('abc', 45000), 0);
});

test('modal balance keeps running and turns profit into positive, expenses reduce it', () => {
  const base: CashTransaction[] = [
    {
      id: 'm1',
      type: 'expense',
      category: 'modal_ikan',
      amount: 200,
      description: 'Modal awal',
      spotNumber: null,
      sessionId: null,
      status: 'active',
      createdAt: new Date(2026, 11, 1, 8, 0, 0).toISOString(),
      recordedBy: 'Master',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
    {
      id: 'm2',
      type: 'income',
      category: 'jual_ikan',
      amount: 300,
      description: 'Total penjualan beberapa hari',
      spotNumber: null,
      sessionId: null,
      status: 'active',
      createdAt: new Date(2026, 11, 4, 8, 0, 0).toISOString(),
      recordedBy: 'Kasir',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
  ];

  const recovered = calculateModalBalance(base);
  assert.equal(recovered.totalIncome, 300);
  assert.equal(recovered.totalExpense, 200);
  assert.equal(recovered.balance, 100);

  const withExpense = calculateModalBalance([
    ...base,
    {
      id: 'm3',
      type: 'expense',
      category: 'operational',
      amount: 150,
      description: 'Biaya lagi',
      spotNumber: null,
      sessionId: null,
      status: 'active',
      createdAt: new Date(2026, 11, 5, 8, 0, 0).toISOString(),
      recordedBy: 'Master',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
  ]);
  assert.equal(withExpense.balance, -50);
});

test('formatting helpers render Rupiah and duration cleanly', () => {
  assert.equal(formatRupiah(15000), 'Rp 15.000');
  assert.equal(formatRupiah(-5000), '-Rp 5.000');
  assert.equal(formatDuration(45), '45m');
  assert.equal(formatDuration(95), '1j 35m');
});
