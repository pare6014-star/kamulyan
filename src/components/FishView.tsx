import { useMemo, useState, type FormEvent } from 'react';
import { Ban, Fish, Plus, Search, Trash2 } from 'lucide-react';
import type {
  CashTransaction,
  SpotSession,
  TariffSettings,
  TransactionCategory,
  UserAccount,
} from '../types/app';
import { canCancelRecord, canDeletePermanently } from '../utils/auth';
import {
  calculateDailySummary,
  calculateFishSaleAmount,
  formatClockTime,
  formatRupiah,
  getCategoryLabel,
  resolveCashReceived,
  toLocalDateKey,
  TOTAL_SPOTS,
} from '../utils/billing';
import { BottomSheet } from './BottomSheet';
import { CashPaymentFields } from './CashPaymentFields';
import { PageBanner } from './PageBanner';

type FishMode = 'jual' | 'modal';

interface FishViewProps {
  currentUser: UserAccount;
  sessions: SpotSession[];
  transactions: CashTransaction[];
  tariff: TariffSettings;
  nowMs: number;
  onAddTransaction: (payload: {
    type: 'income' | 'expense';
    category: TransactionCategory;
    amount: number;
    weightKg?: number | null;
    fishCount?: number | null;
    spotNumber?: number | null;
    description: string;
  }) => void;
  onCancelTransaction: (transactionId: string, reason: string) => void;
  onDeleteTransactionPermanently: (transactionId: string) => void;
}

export function FishView({
  currentUser,
  sessions,
  transactions,
  tariff,
  nowMs,
  onAddTransaction,
  onCancelTransaction,
  onDeleteTransactionPermanently,
}: FishViewProps) {
  const [mode, setMode] = useState<FishMode>('jual');
  const [weightInput, setWeightInput] = useState('');
  const [modalWeightInput, setModalWeightInput] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [cashPaidInput, setCashPaidInput] = useState('');
  const [description, setDescription] = useState('');
  const [selectedSpotNumber, setSelectedSpotNumber] = useState<number | null>(null);
  const [formError, setFormError] = useState('');

  // Spot number picker pop-up for Jual Ikan
  const [spotPickerOpen, setSpotPickerOpen] = useState(false);
  const [spotSearch, setSpotSearch] = useState('');

  const [cancelTarget, setCancelTarget] = useState<CashTransaction | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CashTransaction | null>(null);

  const todayKey = toLocalDateKey(new Date(nowMs));
  const todaySummary = useMemo(
    () => calculateDailySummary(transactions, todayKey),
    [transactions, todayKey]
  );

  const activeSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.status === 'active')
        .sort((a, b) => a.spotNumber - b.spotNumber),
    [sessions]
  );

  const activeBySpot = useMemo(() => {
    const map = new Map<number, SpotSession>();
    for (const s of activeSessions) {
      map.set(s.spotNumber, s);
    }
    return map;
  }, [activeSessions]);

  const filteredSpotNumbers = useMemo(() => {
    const q = spotSearch.trim();
    return Array.from({ length: TOTAL_SPOTS }, (_, idx) => idx + 1).filter((num) =>
      q ? String(num).includes(q) : true
    );
  }, [spotSearch]);

  // Only fish sales are listed in the Ikan tab; modal beli ikan appears in Profit tab
  const todayFishSales = useMemo(() => {
    return transactions
      .filter(
        (tx) =>
          toLocalDateKey(tx.createdAt) === todayKey &&
          tx.type === 'income' &&
          tx.category === 'jual_ikan'
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [transactions, todayKey]);

  const parsedManualAmount = Number(amountInput.replace(/[^\d]/g, '')) || 0;
  const parsedWeight = Number(weightInput.replace(',', '.'));
  const validWeight = Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : null;
  const parsedModalWeight = Number(modalWeightInput.replace(',', '.'));
  const validModalWeight =
    Number.isFinite(parsedModalWeight) && parsedModalWeight > 0 ? parsedModalWeight : null;
  const saleAmount = calculateFishSaleAmount(validWeight ?? 0, tariff.fishPricePerKg);
  const cashPaid = resolveCashReceived(cashPaidInput, saleAmount);
  const isCashEnough = cashPaid >= saleAmount;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (mode === 'jual') {
      if (!validWeight) {
        setFormError('Masukkan berat ikan dalam kg (contoh: 1.5).');
        return;
      }
      if (tariff.fishPricePerKg <= 0) {
        setFormError('Harga ikan per kg belum diatur Master. Atur di tab Akun & Tarif.');
        return;
      }
      if (saleAmount <= 0) {
        setFormError('Nominal jual ikan tidak valid.');
        return;
      }
      if (!isCashEnough) {
        setFormError('Uang diterima masih kurang dari total jual ikan.');
        return;
      }

      const parts = [
        `Jual Ikan ${validWeight} kg × ${formatRupiah(tariff.fishPricePerKg)}/kg`,
      ];
      if (selectedSpotNumber !== null) {
        parts.push(`Lapak #${selectedSpotNumber}`);
      }
      if (description.trim()) {
        parts.push(description.trim());
      }

      onAddTransaction({
        type: 'income',
        category: 'jual_ikan',
        amount: saleAmount,
        weightKg: validWeight,
        fishCount: null,
        spotNumber: selectedSpotNumber,
        description: parts.join(' · '),
      });
    } else {
      if (!validModalWeight) {
        setFormError('Masukkan berat ikan dalam kg (contoh: 1.5).');
        return;
      }
      if (parsedManualAmount <= 0) {
        setFormError('Masukkan nominal modal lebih dari Rp 0.');
        return;
      }

      const baseDesc = description.trim() || 'Modal Beli Ikan';
      const fullDesc = `${baseDesc} (${validModalWeight} kg)`;

      onAddTransaction({
        type: 'expense',
        category: 'modal_ikan',
        amount: parsedManualAmount,
        weightKg: validModalWeight,
        fishCount: null,
        spotNumber: null,
        description: fullDesc,
      });
    }

    setWeightInput('');
    setModalWeightInput('');
    setAmountInput('');
    setCashPaidInput('');
    setDescription('');
    setSelectedSpotNumber(null);
    setFormError('');
  };

  return (
    <div className="space-y-4">
      <PageBanner variant="fish" operatorName={currentUser.displayName} nowMs={nowMs} />

      {/* Sales-Only Summary Card */}
      <section aria-label="Ringkasan jual ikan hari ini">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Jual Ikan Hari Ini</p>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-teal-700">
              {formatRupiah(todaySummary.fishIncome)}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
            {todayFishSales.length} catatan
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Form Card */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Catatan Ikan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Jual ikan (berat kg, harga, nomor lapak) &amp; modal beli ikan (berat kg) · Operator:{' '}
              {currentUser.displayName}
            </p>
          </div>

          <div
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl"
            role="group"
            aria-label="Pilih mode catatan ikan"
          >
            <button
              type="button"
              onClick={() => {
                setMode('jual');
                setFormError('');
              }}
              className={`min-h-[44px] px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'jual'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Jual Ikan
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
              Modal Beli Ikan
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'jual' ? (
              <>
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-1.5">
                    Nomor Lapak Pembeli
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSpotSearch('');
                        setSpotPickerOpen(true);
                      }}
                      className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-white text-left text-sm font-semibold text-slate-900 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Fish className="w-4 h-4 text-teal-700" />
                        {selectedSpotNumber !== null
                          ? `Lapak #${selectedSpotNumber}`
                          : 'Pilih Nomor Lapak Pembeli'}
                      </span>
                      <span className="text-xs text-teal-700">Pilih</span>
                    </button>
                    {selectedSpotNumber !== null ? (
                      <button
                        type="button"
                        onClick={() => setSelectedSpotNumber(null)}
                        className="min-h-[48px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Umum
                      </button>
                    ) : null}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="fish-weight"
                    className="block text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    Berat Ikan (kg)
                  </label>
                  <input
                    id="fish-weight"
                    type="text"
                    inputMode="decimal"
                    value={weightInput}
                    onChange={(e) => {
                      setWeightInput(e.target.value.replace(/[^0-9.,]/g, ''));
                      if (formError) setFormError('');
                    }}
                    placeholder="Ketik berat (misal: 1.5)"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-lg font-bold font-mono tabular-nums text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                  />
                </div>
              </>
            ) : (
              <div>
                <label
                  htmlFor="fish-modal-weight"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Berat Ikan (kg)
                </label>
                <input
                  id="fish-modal-weight"
                  type="text"
                  inputMode="decimal"
                  value={modalWeightInput}
                  onChange={(e) => {
                    setModalWeightInput(e.target.value.replace(/[^0-9.,]/g, ''));
                    if (formError) setFormError('');
                  }}
                  placeholder="Ketik berat (misal: 1.5)"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-lg font-bold font-mono tabular-nums text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                />
              </div>
            )}

            {mode === 'jual' ? (
              <>
                <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 space-y-2">
                  <div className="flex items-center justify-between text-sm text-teal-900">
                    <span>Harga Ikan</span>
                    <span className="font-semibold font-mono tabular-nums">
                      {formatRupiah(tariff.fishPricePerKg)}/kg
                    </span>
                  </div>
                  <div className="pt-2 border-t border-teal-200 flex items-center justify-between">
                    <span className="text-sm font-bold text-teal-950">
                      Total {validWeight ? `${validWeight} kg` : ''}
                    </span>
                    <span className="text-xl font-bold font-mono tabular-nums text-teal-800">
                      {formatRupiah(saleAmount)}
                    </span>
                  </div>
                  {tariff.fishPricePerKg <= 0 ? (
                    <p className="text-xs font-semibold text-rose-700">
                      Harga ikan belum diatur. Minta Master mengisi di tab Akun &amp; Tarif.
                    </p>
                  ) : !validWeight ? (
                    <p className="text-xs text-teal-800">
                      Masukkan berat ikan untuk menghitung nominal otomatis.
                    </p>
                  ) : null}
                </div>

                <CashPaymentFields
                  id="fish-cash-paid"
                  total={saleAmount}
                  value={cashPaidInput}
                  onChange={(value) => {
                    setCashPaidInput(value);
                    if (formError) setFormError('');
                  }}
                />
              </>
            ) : (
              <div>
                <label
                  htmlFor="fish-price"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Nominal Modal Beli Ikan (Rp)
                </label>
                <input
                  id="fish-price"
                  type="text"
                  inputMode="numeric"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value.replace(/[^\d]/g, ''));
                    if (formError) setFormError('');
                  }}
                  placeholder="Ketik nominal modal"
                  className="w-full min-h-[52px] px-4 rounded-xl border border-slate-300 bg-white text-xl font-bold font-mono tabular-nums text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                />
                {parsedManualAmount > 0 ? (
                  <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
                    Terbaca: {formatRupiah(parsedManualAmount)}
                    {validModalWeight
                      ? ` (${formatRupiah(Math.round(parsedManualAmount / validModalWeight))}/kg)`
                      : ''}
                  </p>
                ) : null}
              </div>
            )}

            <div>
              <label
                htmlFor="fish-note"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Keterangan {mode === 'jual' ? '(Opsional)' : '(Misal: Stok lele / ikan mas)'}
              </label>
              <input
                id="fish-note"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  mode === 'jual' ? 'Misal: Ikan mas / lele' : 'Misal: Beli stok ikan mas'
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
              disabled={mode === 'jual' && saleAmount > 0 && !isCashEnough}
              className={`w-full min-h-[48px] rounded-xl text-white font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                mode === 'modal'
                  ? 'bg-rose-700 hover:bg-rose-800'
                  : 'bg-teal-700 hover:bg-teal-800'
              }`}
            >
              <Plus className="w-5 h-5" />
              {mode === 'jual' ? 'Simpan Jual Ikan' : 'Simpan Modal Beli Ikan'}
            </button>
          </form>
        </section>

        {/* Today's Fish Sales Ledger (Expenses/Modal appear in Profit tab) */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Riwayat Jual Ikan Hari Ini</h3>
            <p className="text-xs text-slate-500">
              Catatan modal beli ikan tampil di tab Profit · Kasir dapat batalkan
            </p>
          </div>

          {todayFishSales.length === 0 ? (
            <div className="py-9 text-center space-y-2">
              <svg
                aria-hidden="true"
                viewBox="0 0 120 48"
                className="w-24 h-10 mx-auto text-cyan-700/35 animate-float-gentle"
                fill="none"
              >
                <path
                  d="M28 24 C42 12, 66 12, 82 24 C66 36, 42 36, 28 24 Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  fill="currentColor"
                  fillOpacity="0.12"
                />
                <path
                  d="M82 24 L96 15 L93 24 L96 33 Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  fill="currentColor"
                  fillOpacity="0.18"
                />
                <circle cx="42" cy="22" r="2" fill="currentColor" />
                <path
                  d="M16 40 C36 34, 54 44, 74 39 C90 35, 100 42, 108 39"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <p className="text-sm text-slate-500">
                Belum ada catatan jual ikan hari ini.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {todayFishSales.map((tx) => {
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

      {/* Pop-up: Pilih Nomor Lapak Pembeli Ikan */}
      <BottomSheet
        open={spotPickerOpen}
        onClose={() => setSpotPickerOpen(false)}
        title="Pilih Nomor Lapak Pembeli"
        subtitle="Pilih nomor lapak yang membeli ikan"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              inputMode="numeric"
              aria-label="Cari nomor lapak pembeli"
              value={spotSearch}
              onChange={(e) => setSpotSearch(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="Cari nomor lapak (1-100)..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-300 bg-slate-50 text-sm font-mono tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-700"
            />
          </div>

          {activeSessions.length > 0 && !spotSearch.trim() ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-amber-800">
                Lapak Sedang Terisi ({activeSessions.length})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {activeSessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedSpotNumber(s.spotNumber);
                      setSpotPickerOpen(false);
                    }}
                    className="min-h-[48px] px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-left cursor-pointer"
                  >
                    <div className="text-sm font-bold font-mono tabular-nums text-amber-950">
                      Lapak #{s.spotNumber}
                    </div>
                    {s.anglerName ? (
                      <div className="text-xs text-amber-800 truncate">{s.anglerName}</div>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500">Semua Nomor (1–100)</p>
            <div
              data-testid="fish-spot-picker"
              className="grid grid-cols-5 sm:grid-cols-6 gap-2 max-h-[38dvh] overflow-y-auto pr-1 pb-1"
            >
              {filteredSpotNumbers.map((num) => {
                const isOccupied = activeBySpot.has(num);
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setSelectedSpotNumber(num);
                      setSpotPickerOpen(false);
                    }}
                    aria-label={`Pembeli Lapak ${num}`}
                    className={`min-h-[46px] rounded-xl border text-sm font-bold font-mono tabular-nums transition-colors cursor-pointer ${
                      isOccupied
                        ? 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-teal-600 hover:bg-teal-50'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedSpotNumber(null);
              setSpotPickerOpen(false);
            }}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
          >
            Pembeli Umum (Tanpa Nomor Lapak)
          </button>
        </div>
      </BottomSheet>

      {/* Cancel BottomSheet */}
      <BottomSheet
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Batalkan Catatan Ikan"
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
              Catatan <strong>{cancelTarget.description}</strong> (
              <span className="font-mono tabular-nums">{formatRupiah(cancelTarget.amount)}</span>)
              akan ditandai <strong>Dibatalkan oleh {currentUser.displayName}</strong> dan
              dikeluarkan dari hitungan profit.
            </div>
            <div>
              <label
                htmlFor="fish-cancel-reason"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Alasan Pembatalan (Opsional)
              </label>
              <input
                id="fish-cancel-reason"
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Misal: Salah berat atau harga"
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
        title="Hapus Permanen Catatan Ikan"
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
