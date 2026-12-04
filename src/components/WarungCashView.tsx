import { useMemo, useState, type FormEvent } from 'react';
import { Ban, Plus, Trash2 } from 'lucide-react';
import type { CashTransaction, TransactionCategory, UserAccount } from '../types/app';
import { canCancelRecord, canDeletePermanently } from '../utils/auth';
import {
  calculateDailySummary,
  formatClockTime,
  formatRupiah,
  getCategoryLabel,
  resolveCashReceived,
  toLocalDateKey,
} from '../utils/billing';
import { BottomSheet } from './BottomSheet';
import { CashPaymentFields } from './CashPaymentFields';
import { PageBanner } from './PageBanner';

type WarungMode = 'jualan' | 'modal';

interface WarungCashViewProps {
  currentUser: UserAccount;
  transactions: CashTransaction[];
  nowMs: number;
  onAddTransaction: (payload: {
    type: 'income' | 'expense';
    category: TransactionCategory;
    amount: number;
    description: string;
  }) => void;
  onCancelTransaction: (transactionId: string, reason: string) => void;
  onDeleteTransactionPermanently: (transactionId: string) => void;
}

export function WarungCashView({
  currentUser,
  transactions,
  nowMs,
  onAddTransaction,
  onCancelTransaction,
  onDeleteTransactionPermanently,
}: WarungCashViewProps) {
  const [mode, setMode] = useState<WarungMode>('jualan');
  const [amountInput, setAmountInput] = useState('');
  const [cashPaidInput, setCashPaidInput] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');

  const [cancelTarget, setCancelTarget] = useState<CashTransaction | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CashTransaction | null>(null);

  const todayKey = toLocalDateKey(new Date(nowMs));
  const todaySummary = useMemo(
    () => calculateDailySummary(transactions, todayKey),
    [transactions, todayKey]
  );

  // Only sales appear in Warung history; modal/expenses appear in Profit tab
  const todayWarungSales = useMemo(() => {
    return transactions
      .filter(
        (tx) =>
          toLocalDateKey(tx.createdAt) === todayKey &&
          tx.type === 'income' &&
          (tx.category === 'warung' || tx.category === 'other')
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [transactions, todayKey]);

  const parsedAmount = Number(amountInput.replace(/[^\d]/g, '')) || 0;
  const cashPaid = resolveCashReceived(cashPaidInput, parsedAmount);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) {
      setFormError('Masukkan nominal uang lebih dari Rp 0.');
      return;
    }

    if (mode === 'jualan') {
      if (cashPaid < parsedAmount) {
        setFormError('Uang diterima masih kurang dari total jualan.');
        return;
      }
      onAddTransaction({
        type: 'income',
        category: 'warung',
        amount: parsedAmount,
        description: description.trim() || 'Jualan Warung',
      });
    } else {
      onAddTransaction({
        type: 'expense',
        category: 'modal_warung',
        amount: parsedAmount,
        description: description.trim() || 'Modal Warung',
      });
    }

    setAmountInput('');
    setCashPaidInput('');
    setDescription('');
    setFormError('');
  };

  return (
    <div className="space-y-4">
      <PageBanner variant="warung" operatorName={currentUser.displayName} nowMs={nowMs} />

      {/* Sales-Only Summary Card */}
      <section aria-label="Ringkasan jualan warung hari ini">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Jualan Warung Hari Ini</p>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-teal-700">
              {formatRupiah(todaySummary.warungIncome + todaySummary.otherIncome)}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
            {todayWarungSales.length} catatan
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Manual Form: Jualan & Modal Only (No Shortcuts) */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Warung (Jualan &amp; Modal)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pemasukan/pengeluaran lain ketik manual di keterangan · Operator:{' '}
              {currentUser.displayName}
            </p>
          </div>

          <div
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl"
            role="group"
            aria-label="Pilih mode warung"
          >
            <button
              type="button"
              onClick={() => {
                setMode('jualan');
                setFormError('');
              }}
              className={`min-h-[44px] px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'jualan'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Jualan
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('modal');
                setFormError('');
              }}
              className={`min-h-[44px] px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'modal'
                  ? 'bg-white text-rose-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Modal
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="warung-amount"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                {mode === 'jualan' ? 'Nominal Jualan (Rp)' : 'Nominal Modal / Pengeluaran (Rp)'}
              </label>
              <input
                id="warung-amount"
                type="text"
                inputMode="numeric"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value.replace(/[^\d]/g, ''));
                  if (formError) setFormError('');
                }}
                placeholder="Ketik nominal uang"
                className="w-full min-h-[52px] px-4 rounded-xl border border-slate-300 bg-white text-xl font-bold font-mono tabular-nums text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
              />
              {parsedAmount > 0 ? (
                <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
                  Terbaca: {formatRupiah(parsedAmount)}
                </p>
              ) : null}
            </div>

            {mode === 'jualan' ? (
              <CashPaymentFields
                id="warung-cash-paid"
                total={parsedAmount}
                value={cashPaidInput}
                onChange={(value) => {
                  setCashPaidInput(value);
                  if (formError) setFormError('');
                }}
              />
            ) : null}

            <div>
              <label
                htmlFor="warung-description"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Keterangan Manual (Opsional)
              </label>
              <input
                id="warung-description"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  mode === 'jualan'
                    ? 'Misal: Kopi, mie, atau pemasukan lain'
                    : 'Misal: Stok kopi, gas, atau pengeluaran lain'
                }
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
              />
            </div>

            {formError ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {formError}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={mode === 'jualan' && parsedAmount > 0 && cashPaid < parsedAmount}
              className={`w-full min-h-[48px] rounded-xl text-white font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                mode === 'modal'
                  ? 'bg-rose-700 hover:bg-rose-800'
                  : 'bg-teal-700 hover:bg-teal-800'
              }`}
            >
              <Plus className="w-5 h-5" />
              {mode === 'jualan' ? 'Simpan Jualan Warung' : 'Simpan Modal / Keluar'}
            </button>
          </form>
        </section>

        {/* Today's Warung Sales List Only (Modal/Expenses appear in Profit tab) */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Riwayat Jualan Warung Hari Ini</h3>
            <p className="text-xs text-slate-500">
              Catatan modal &amp; pengeluaran tampil di tab Profit · Kasir dapat batalkan
            </p>
          </div>

          {todayWarungSales.length === 0 ? (
            <div className="py-9 text-center space-y-2">
              <svg
                aria-hidden="true"
                viewBox="0 0 100 56"
                className="w-20 h-11 mx-auto text-amber-700/35 animate-float-gentle"
                fill="none"
              >
                <path
                  d="M36 16 C34 11, 40 9, 38 4 M48 16 C46 11, 52 9, 50 4 M60 16 C58 11, 64 9, 62 4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M30 22 H68 V36 C68 43, 60 48, 49 48 C38 48, 30 43, 30 36 Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  fill="currentColor"
                  fillOpacity="0.12"
                />
                <path
                  d="M68 25 H74 C78 25, 80 28, 80 31 C80 34, 78 37, 74 37 H68"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <path d="M24 51 H76" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <p className="text-sm text-slate-500">
                Belum ada catatan jualan warung hari ini.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {todayWarungSales.map((tx) => {
                const isCancelled = tx.status === 'cancelled';
                return (
                  <div
                    key={tx.id}
                    className="py-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold">
                        <span className={isCancelled ? 'text-slate-400' : 'text-teal-700'}>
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
                          isCancelled ? 'line-through text-slate-400' : 'text-teal-700'
                        }`}
                      >
                        +{formatRupiah(tx.amount)}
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
      </div>

      {/* Cancel Transaction BottomSheet (Kasir & Master) */}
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
              Transaksi <strong>{cancelTarget.description}</strong> senilai{' '}
              <strong className="font-mono tabular-nums">
                {formatRupiah(cancelTarget.amount)}
              </strong>{' '}
              akan ditandai <strong>Dibatalkan oleh {currentUser.displayName}</strong> dan tidak
              dihitung ke profit.
            </div>
            <div>
              <label
                htmlFor="cancel-tx-reason"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Alasan Pembatalan (Opsional)
              </label>
              <input
                id="cancel-tx-reason"
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Misal: Salah ketik nominal"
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

      {/* Permanent Delete BottomSheet (Master Only) */}
      <BottomSheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Permanen Transaksi"
        subtitle="Hanya Master yang dapat menghapus permanen"
      >
        {deleteTarget ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Hapus permanen catatan <strong>{deleteTarget.description}</strong> (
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
