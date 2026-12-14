import { useMemo, useState } from 'react';
import { Ban, Download, FileText, Trash2 } from 'lucide-react';
import type { CashTransaction, UserAccount } from '../types/app';
import { canCancelRecord, canDeletePermanently } from '../utils/auth';
import {
  buildFinancialReportCsv,
  buildTransactionDetailCsv,
} from '../utils/financialReport';
import {
  calculateDailySummary,
  calculateModalBalance,
  calculateMonthlySummary,
  formatClockTime,
  formatDateShort,
  formatMonthLabel,
  formatRupiah,
  getCategoryLabel,
  toLocalDateKey,
  toLocalMonthKey,
} from '../utils/billing';
import { BottomSheet } from './BottomSheet';
import { PageBanner } from './PageBanner';

type ReportPeriodMode = 'daily' | 'monthly';
type StatusFilter = 'all' | 'active' | 'cancelled';
type CategoryGroupFilter =
  | 'all'
  | 'ticket'
  | 'tiket_event'
  | 'jual_ikan'
  | 'modal_ikan'
  | 'warung'
  | 'modal_warung'
  | 'umpan_pakan'
  | 'operational'
  | 'other';
type OperatorFilter = 'all' | 'Master' | 'Kasir';

interface ProfitViewProps {
  currentUser: UserAccount;
  transactions: CashTransaction[];
  nowMs: number;
  onCancelTransaction: (transactionId: string, reason: string) => void;
  onDeleteTransactionPermanently: (transactionId: string) => void;
}

interface ReportRowsProps {
  title: string;
  accent: 'income' | 'expense';
  rows: { label: string; value: number }[];
  totalLabel: string;
  total: number;
}

function ReportRows({ title, accent, rows, totalLabel, total }: ReportRowsProps) {
  const valueClass = accent === 'income' ? 'text-teal-700' : 'text-rose-700';
  return (
    <div className="rounded-2xl border border-slate-200 overflow-hidden">
      <div
        className={`px-4 py-2.5 text-sm font-bold ${
          accent === 'income'
            ? 'bg-teal-50 text-teal-900 border-b border-teal-100'
            : 'bg-rose-50 text-rose-900 border-b border-rose-100'
        }`}
      >
        {title}
      </div>
      <div className="divide-y divide-slate-100">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-3 px-4 py-2 text-sm"
          >
            <span className="text-slate-600">{row.label}</span>
            <span className={`font-mono tabular-nums font-semibold ${valueClass}`}>
              {formatRupiah(row.value)}
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-slate-50">
          <span className="text-sm font-bold text-slate-900">{totalLabel}</span>
          <span className={`font-mono tabular-nums font-bold ${valueClass}`}>
            {formatRupiah(total)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function ProfitView({
  currentUser,
  transactions,
  nowMs,
  onCancelTransaction,
  onDeleteTransactionPermanently,
}: ProfitViewProps) {
  const todayKey = toLocalDateKey(new Date(nowMs));
  const currentMonthKey = toLocalMonthKey(new Date(nowMs));

  const [periodMode, setPeriodMode] = useState<ReportPeriodMode>('daily');
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryGroupFilter>('all');
  const [operatorFilter, setOperatorFilter] = useState<OperatorFilter>('all');

  const [cancelTarget, setCancelTarget] = useState<CashTransaction | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CashTransaction | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const dailySummary = useMemo(
    () => calculateDailySummary(transactions, selectedDate),
    [transactions, selectedDate]
  );

  const monthlySummary = useMemo(
    () => calculateMonthlySummary(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const activeSummary = periodMode === 'daily' ? dailySummary : monthlySummary;
  const modalBalance = useMemo(() => calculateModalBalance(transactions), [transactions]);

  const periodTransactionsAll = useMemo(() => {
    return transactions.filter((tx) =>
      periodMode === 'daily'
        ? toLocalDateKey(tx.createdAt) === selectedDate
        : toLocalMonthKey(tx.createdAt) === selectedMonth
    );
  }, [transactions, periodMode, selectedDate, selectedMonth]);

  const periodTransactions = useMemo(() => {
    return periodTransactionsAll
      .filter((tx) => {
        if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
        if (operatorFilter !== 'all' && tx.recordedBy !== operatorFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [periodTransactionsAll, statusFilter, categoryFilter, operatorFilter]);

  const periodLabel =
    periodMode === 'daily' ? formatDateShort(selectedDate) : formatMonthLabel(selectedMonth);

  const downloadCsv = (csv: string, filename: string) => {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportReport = () => {
    const csv = buildFinancialReportCsv({
      mode: periodMode,
      periodLabel,
      summary: activeSummary,
      dailyBreakdown: periodMode === 'monthly' ? monthlySummary.dailyBreakdown : [],
      transactions: periodTransactionsAll,
      printedBy: currentUser.displayName,
      printedAt: new Date(nowMs).toLocaleString('id-ID'),
      modalBalance: modalBalance.balance,
    });
    downloadCsv(
      csv,
      periodMode === 'daily'
        ? `laporan-harian-tirta-kamulyan-${selectedDate}.csv`
        : `laporan-bulanan-tirta-kamulyan-${selectedMonth}.csv`
    );
  };

  const handleExportDetail = () => {
    const csv = buildTransactionDetailCsv(periodTransactions);
    downloadCsv(
      csv,
      periodMode === 'daily'
        ? `detail-transaksi-tirta-kamulyan-${selectedDate}.csv`
        : `detail-transaksi-tirta-kamulyan-${selectedMonth}.csv`
    );
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      const { buildFinancialReportPdf } = await import('../utils/financialReportPdf');
      const doc = buildFinancialReportPdf({
        mode: periodMode,
        periodLabel,
        summary: activeSummary,
        dailyBreakdown: periodMode === 'monthly' ? monthlySummary.dailyBreakdown : [],
        transactions: periodTransactionsAll,
        printedBy: currentUser.displayName,
        printedAt: new Date(nowMs).toLocaleString('id-ID'),
        modalBalance: modalBalance.balance,
      });
      doc.save(
        periodMode === 'daily'
          ? `laporan-harian-tirta-kamulyan-${selectedDate}.pdf`
          : `laporan-bulanan-tirta-kamulyan-${selectedMonth}.pdf`
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageBanner variant="profit" operatorName={currentUser.displayName} nowMs={nowMs} />

      {/* Period Switcher & Date/Month Picker */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl sm:w-72"
            role="group"
            aria-label="Pilih periode laporan profit"
          >
            <button
              type="button"
              onClick={() => setPeriodMode('daily')}
              className={`min-h-[44px] px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                periodMode === 'daily'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Laporan Harian
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('monthly')}
              className={`min-h-[44px] px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                periodMode === 'monthly'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Laporan Bulanan
            </button>
          </div>

          <div className="flex items-center gap-2">
            {periodMode === 'daily' ? (
              <>
                <input
                  type="date"
                  aria-label="Pilih tanggal laporan harian"
                  value={selectedDate}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-700 flex-1 sm:flex-none"
                />
                {selectedDate !== todayKey ? (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(todayKey)}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    Hari Ini
                  </button>
                ) : null}
              </>
            ) : (
              <>
                <input
                  type="month"
                  aria-label="Pilih bulan laporan bulanan"
                  value={selectedMonth}
                  onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-700 flex-1 sm:flex-none"
                />
                {selectedMonth !== currentMonthKey ? (
                  <button
                    type="button"
                    onClick={() => setSelectedMonth(currentMonthKey)}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    Bulan Ini
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-500">
          {periodMode === 'daily'
            ? `Laporan Harian: ${formatDateShort(selectedDate)}`
            : `Laporan Bulanan: ${formatMonthLabel(selectedMonth)}`}
          <span aria-hidden="true"> · </span>
          Hanya transaksi berstatus Aktif yang dihitung ke laporan
        </p>
      </section>

      {/* Income & Expense Statements */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <ReportRows
          title="Pemasukan"
          accent="income"
          rows={[
            { label: 'Tiket Harian', value: activeSummary.ticketIncome },
            { label: 'Tiket Event', value: activeSummary.eventIncome },
            { label: 'Jual Ikan', value: activeSummary.fishIncome },
            { label: 'Warung', value: activeSummary.warungIncome },
            { label: 'Lainnya', value: activeSummary.otherIncome },
          ]}
          totalLabel="Total Pemasukan"
          total={activeSummary.totalIncome}
        />
        <ReportRows
          title="Pengeluaran"
          accent="expense"
          rows={[
            { label: 'Modal Ikan', value: activeSummary.fishExpense },
            { label: 'Modal Warung', value: activeSummary.warungExpense },
            { label: 'Umpan & Pakan', value: activeSummary.feedExpense },
            { label: 'Operasional', value: activeSummary.operationalExpense },
            { label: 'Lainnya', value: activeSummary.otherExpense },
          ]}
          totalLabel="Total Pengeluaran"
          total={activeSummary.totalExpense}
        />
      </section>

      {/* Profit & Cash Summary */}
      <section aria-label="Ringkasan laba" className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-500">Laba Operasional</p>
            <span
              className={`text-xs font-bold ${
                activeSummary.operatingProfit >= 0 ? 'text-teal-700' : 'text-rose-700'
              }`}
            >
              {activeSummary.operatingProfit >= 0 ? 'Untung' : 'Minus'}
            </span>
          </div>
          <p
            data-testid="net-profit-value"
            className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
              activeSummary.operatingProfit >= 0 ? 'text-teal-700' : 'text-rose-700'
            }`}
          >
            {formatRupiah(activeSummary.operatingProfit)}
          </p>
          <p className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
            Pemasukan − umpan/pakan − operasional − pengeluaran lain
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-500">Arus Kas Bersih</p>
            <span
              className={`text-xs font-bold ${
                activeSummary.netCashFlow >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {activeSummary.netCashFlow >= 0 ? 'Positif' : 'Negatif'}
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(activeSummary.netCashFlow)}
          </p>
          <p className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
            Total pemasukan − semua pengeluaran termasuk modal
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-500">Saldo Modal</p>
            <span
              className={`text-xs font-bold ${
                modalBalance.balance >= 0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {modalBalance.balance >= 0 ? 'Modal Kembali' : 'Belum Kembali'}
            </span>
          </div>
          <p
            data-testid="modal-balance-value"
            className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
              modalBalance.balance >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatRupiah(modalBalance.balance)}
          </p>
          <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-600 flex flex-wrap gap-x-2 gap-y-1 font-mono tabular-nums">
            <span>Masuk {formatRupiah(modalBalance.totalIncome)}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Keluar {formatRupiah(modalBalance.totalExpense)}</span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">Akumulasi seluruh data, bukan periode ini.</p>
        </div>
      </section>

      {/* Monthly Recaps */}
      {periodMode === 'monthly' ? (
        <section className="space-y-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Rekap Pemasukan Harian</h3>
              <p className="text-xs text-slate-500">Ketuk tanggal untuk melihat rincian harian.</p>
            </div>
            {monthlySummary.dailyBreakdown.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Belum ada transaksi pada bulan {formatMonthLabel(selectedMonth)}.
              </p>
            ) : (
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full text-left border-collapse min-w-[620px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 px-4 sm:px-3">Tanggal</th>
                      <th className="py-2.5 px-3 text-right">Tiket Harian</th>
                      <th className="py-2.5 px-3 text-right">Tiket Event</th>
                      <th className="py-2.5 px-3 text-right">Ikan</th>
                      <th className="py-2.5 px-3 text-right">Warung</th>
                      <th className="py-2.5 px-3 text-right">Lainnya</th>
                      <th className="py-2.5 px-4 sm:px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {monthlySummary.dailyBreakdown.map((day) => (
                      <tr key={day.dateKey} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-4 sm:px-3">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDate(day.dateKey);
                              setPeriodMode('daily');
                            }}
                            className="min-h-[40px] text-left font-semibold text-teal-700 hover:underline cursor-pointer"
                          >
                            {formatDateShort(day.dateKey)}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatRupiah(day.ticketIncome)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatRupiah(day.eventIncome)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatRupiah(day.fishIncome)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatRupiah(day.warungIncome)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatRupiah(day.otherIncome)}
                        </td>
                        <td className="py-2.5 px-4 sm:px-3 text-right font-bold font-mono tabular-nums text-teal-700">
                          {formatRupiah(day.totalIncome)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Rekap Pengeluaran Harian</h3>
              <p className="text-xs text-slate-500">Modal dan biaya dipisah per komponen.</p>
            </div>
            {monthlySummary.dailyBreakdown.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">Belum ada pengeluaran.</p>
            ) : (
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full text-left border-collapse min-w-[640px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 px-4 sm:px-3">Tanggal</th>
                      <th className="py-2.5 px-3 text-right">Modal Ikan</th>
                      <th className="py-2.5 px-3 text-right">Modal Warung</th>
                      <th className="py-2.5 px-3 text-right">Umpan &amp; Pakan</th>
                      <th className="py-2.5 px-3 text-right">Operasional</th>
                      <th className="py-2.5 px-3 text-right">Lainnya</th>
                      <th className="py-2.5 px-4 sm:px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {monthlySummary.dailyBreakdown.map((day) => (
                      <tr key={day.dateKey} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-4 sm:px-3 font-semibold text-slate-700">
                          {formatDateShort(day.dateKey)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700">
                          {formatRupiah(day.fishExpense)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700">
                          {formatRupiah(day.warungExpense)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700">
                          {formatRupiah(day.feedExpense)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700">
                          {formatRupiah(day.operationalExpense)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700">
                          {formatRupiah(day.otherExpense)}
                        </td>
                        <td className="py-2.5 px-4 sm:px-3 text-right font-bold font-mono tabular-nums text-rose-700">
                          {formatRupiah(day.totalExpense)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Rekap Laba Harian</h3>
              <p className="text-xs text-slate-500">
                Laba operasional dan arus kas bersih per tanggal.
              </p>
            </div>
            {monthlySummary.dailyBreakdown.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">Belum ada data laba.</p>
            ) : (
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full text-left border-collapse min-w-[480px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 px-4 sm:px-3">Tanggal</th>
                      <th className="py-2.5 px-3 text-right">Laba Operasional</th>
                      <th className="py-2.5 px-4 sm:px-3 text-right">Arus Kas Bersih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {monthlySummary.dailyBreakdown.map((day) => (
                      <tr key={day.dateKey} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-4 sm:px-3 font-semibold text-slate-700">
                          {formatDateShort(day.dateKey)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${
                            day.operatingProfit >= 0 ? 'text-teal-700' : 'text-rose-700'
                          }`}
                        >
                          {formatRupiah(day.operatingProfit)}
                        </td>
                        <td
                          className={`py-2.5 px-4 sm:px-3 text-right font-mono tabular-nums font-bold ${
                            day.netCashFlow >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {formatRupiah(day.netCashFlow)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      ) : null}

      {/* Full Transaction Ledger for Period */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Rincian Transaksi</h3>
            <p className="text-xs text-slate-500">
              Menampilkan {periodTransactions.length} catatan sesuai filter
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={periodTransactionsAll.length === 0 || isExportingPdf}
              className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              {isExportingPdf ? 'Menyiapkan PDF...' : 'Cetak PDF'}
            </button>
            <button
              type="button"
              onClick={handleExportReport}
              disabled={periodTransactionsAll.length === 0}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-sm font-semibold text-slate-800 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Ekspor Laporan (CSV)
            </button>
            <button
              type="button"
              onClick={handleExportDetail}
              disabled={periodTransactions.length === 0}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-sm font-semibold text-slate-800 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Ekspor Detail Transaksi
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label htmlFor="filter-status" className="block text-xs font-semibold text-slate-500 mb-1">
              Status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            >
              <option value="all">Semua (Aktif &amp; Dibatalkan)</option>
              <option value="active">Aktif Saja</option>
              <option value="cancelled">Dibatalkan Saja</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-category" className="block text-xs font-semibold text-slate-500 mb-1">
              Kategori
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as CategoryGroupFilter)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            >
              <option value="all">Semua Kategori</option>
              <optgroup label="Pemasukan">
                <option value="ticket">Tiket Harian</option>
                <option value="tiket_event">Tiket Event</option>
                <option value="jual_ikan">Jual Ikan</option>
                <option value="warung">Jualan Warung</option>
              </optgroup>
              <optgroup label="Pengeluaran">
                <option value="modal_ikan">Modal Beli Ikan</option>
                <option value="modal_warung">Modal Warung</option>
                <option value="umpan_pakan">Umpan &amp; Pakan</option>
                <option value="operational">Operasional</option>
                <option value="other">Lainnya / Lain-lain</option>
              </optgroup>
            </select>
          </div>
          <div>
            <label htmlFor="filter-operator" className="block text-xs font-semibold text-slate-500 mb-1">
              Dicatat Oleh
            </label>
            <select
              id="filter-operator"
              value={operatorFilter}
              onChange={(e) => setOperatorFilter(e.target.value as OperatorFilter)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-teal-700"
            >
              <option value="all">Semua Operator</option>
              <option value="Master">Master</option>
              <option value="Kasir">Kasir</option>
            </select>
          </div>
        </div>

        {periodTransactions.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Tidak ada transaksi untuk periode dan filter ini.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {periodTransactions.map((tx) => {
              const isCancelled = tx.status === 'cancelled';
              const isExpense = tx.type === 'expense';
              return (
                <div key={tx.id} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold">
                      <span
                        className={
                          isCancelled
                            ? 'text-slate-400'
                            : isExpense
                            ? 'text-rose-700'
                            : 'text-teal-700'
                        }
                      >
                        {isExpense ? 'Pengeluaran' : 'Pemasukan'} ·{' '}
                        {getCategoryLabel(tx.category)}
                      </span>
                    </div>
                    <p
                      className={`text-sm font-semibold mt-0.5 break-words ${
                        isCancelled ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {tx.description}
                    </p>
                    <div className="mt-1 text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="font-mono tabular-nums">
                        {formatDateShort(toLocalDateKey(tx.createdAt))} ·{' '}
                        {formatClockTime(tx.createdAt)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Dicatat {tx.recordedBy}</span>
                      {isCancelled ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-rose-700">
                            Dibatalkan {tx.cancelledBy}
                            {tx.cancelReason ? ` (${tx.cancelReason})` : ''}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-sm sm:text-base font-bold font-mono tabular-nums ${
                        isCancelled
                          ? 'line-through text-slate-400'
                          : isExpense
                          ? 'text-rose-700'
                          : 'text-teal-700'
                      }`}
                    >
                      {isExpense ? '-' : '+'}
                      {formatRupiah(tx.amount)}
                    </span>

                    {!isCancelled && canCancelRecord(currentUser) ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelTarget(tx);
                          setCancelReason('');
                        }}
                        aria-label={`Batalkan transaksi ${tx.description}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-amber-700 hover:bg-amber-50 cursor-pointer"
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    ) : null}

                    {canDeletePermanently(currentUser) ? (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(tx)}
                        aria-label={`Hapus permanen transaksi ${tx.description}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Cancel BottomSheet */}
      <BottomSheet
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Batalkan Transaksi"
        subtitle="Riwayat tetap tersimpan dengan status Dibatalkan"
      >
        {cancelTarget ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onCancelTransaction(
                cancelTarget.id,
                cancelReason.trim() || 'Dibatalkan oleh operator'
              );
              setCancelTarget(null);
            }}
            className="space-y-4"
          >
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
              Transaksi <strong>{cancelTarget.description}</strong> (
              <span className="font-mono tabular-nums">{formatRupiah(cancelTarget.amount)}</span>)
              akan ditandai <strong>Dibatalkan oleh {currentUser.displayName}</strong> dan
              dikeluarkan dari hitungan laporan.
            </div>
            <div>
              <label
                htmlFor="profit-cancel-reason"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Alasan Pembatalan (Opsional)
              </label>
              <input
                id="profit-cancel-reason"
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Misal: Koreksi nominal"
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-base text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="min-h-[48px] rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="submit"
                className="min-h-[48px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm cursor-pointer"
              >
                Ya, Batalkan
              </button>
            </div>
          </form>
        ) : null}
      </BottomSheet>

      {/* Master-Only Delete BottomSheet */}
      <BottomSheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Permanen Transaksi"
        subtitle="Tindakan khusus Master"
      >
        {deleteTarget ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Hapus permanen <strong>{deleteTarget.description}</strong> (
              <span className="font-mono tabular-nums">{formatRupiah(deleteTarget.amount)}</span>)?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[48px] rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTransactionPermanently(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="min-h-[48px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm cursor-pointer"
              >
                Hapus Permanen
              </button>
            </div>
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}
