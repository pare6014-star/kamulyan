import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRightLeft,
  Ban,
  CheckCircle2,
  ChevronRight,
  Clock,
  Plus,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import type {
  CashTransaction,
  SpotSession,
  TariffSettings,
  UserAccount,
} from '../types/app';
import { canCancelRecord, canDeletePermanently } from '../utils/auth';
import {
  calculateDailySummary,
  calculateTicketCharge,
  formatClockTime,
  formatDuration,
  formatRupiah,
  resolveCashReceived,
  toLocalDateKey,
  TOTAL_SPOTS,
} from '../utils/billing';
import { BottomSheet } from './BottomSheet';
import { CashPaymentFields } from './CashPaymentFields';
import { PageBanner } from './PageBanner';

interface SpotsViewProps {
  currentUser: UserAccount;
  sessions: SpotSession[];
  transactions: CashTransaction[];
  tariff: TariffSettings;
  nowMs: number;
  onCheckIn: (spotNumber: number, anglerName: string, note: string) => void;
  onCheckOut: (sessionId: string, finalFee: number, billedMinutes: number) => void;
  onMoveSpot: (sessionId: string, targetSpotNumber: number) => void;
  onCancelSession: (sessionId: string, reason: string) => void;
  onDeleteSessionPermanently: (sessionId: string) => void;
}

export function SpotsView({
  currentUser,
  sessions,
  transactions,
  tariff,
  nowMs,
  onCheckIn,
  onCheckOut,
  onMoveSpot,
  onCancelSession,
  onDeleteSessionPermanently,
}: SpotsViewProps) {
  // Buy ticket pop-up state
  const [buySheetOpen, setBuySheetOpen] = useState(false);
  const [pickedSpotForBuy, setPickedSpotForBuy] = useState<number | null>(null);
  const [emptySearch, setEmptySearch] = useState('');
  const [anglerName, setAnglerName] = useState('');
  const [note, setNote] = useState('');

  // Occupied spot detail/checkout sheet state
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [sheetMode, setSheetMode] = useState<'main' | 'move' | 'cancel'>('main');
  const [moveTargetSpot, setMoveTargetSpot] = useState<number | ''>('');
  const [cancelReason, setCancelReason] = useState('');
  const [overrideFeeInput, setOverrideFeeInput] = useState('');
  const [cashPaidInput, setCashPaidInput] = useState('');

  // Master-only delete confirmation
  const [deleteTargetSession, setDeleteTargetSession] = useState<SpotSession | null>(null);

  const todayKey = toLocalDateKey(new Date(nowMs));
  const todaySummary = useMemo(
    () => calculateDailySummary(transactions, todayKey),
    [transactions, todayKey]
  );

  const activeSessions = useMemo(() => {
    return sessions
      .filter((s) => s.status === 'active')
      .sort((a, b) => a.spotNumber - b.spotNumber);
  }, [sessions]);

  const activeSpotSet = useMemo(
    () => new Set(activeSessions.map((s) => s.spotNumber)),
    [activeSessions]
  );

  const occupiedCount = activeSessions.length;
  const availableCount = TOTAL_SPOTS - occupiedCount;

  const availableSpotNumbers = useMemo(() => {
    return Array.from({ length: TOTAL_SPOTS }, (_, idx) => idx + 1).filter(
      (num) => !activeSpotSet.has(num)
    );
  }, [activeSpotSet]);

  const filteredAvailableSpots = useMemo(() => {
    const q = emptySearch.trim();
    if (!q) return availableSpotNumbers;
    return availableSpotNumbers.filter((num) => String(num).includes(q));
  }, [availableSpotNumbers, emptySearch]);

  const todayHistorySessions = useMemo(() => {
    return sessions
      .filter((s) => s.status !== 'active' && toLocalDateKey(s.startedAt) === todayKey)
      .sort((a, b) => {
        const timeA = a.endedAt ?? a.cancelledAt ?? a.startedAt;
        const timeB = b.endedAt ?? b.cancelledAt ?? b.startedAt;
        return timeB.localeCompare(timeA);
      });
  }, [sessions, todayKey]);

  const selectedActiveSession = useMemo(
    () => activeSessions.find((s) => s.id === selectedSessionId) ?? null,
    [activeSessions, selectedSessionId]
  );

  const nowIso = new Date(nowMs).toISOString();
  const chargePreview = selectedActiveSession
    ? calculateTicketCharge(selectedActiveSession.startedAt, nowIso, tariff)
    : null;
  const parsedOverrideFee = Number(overrideFeeInput.replace(/[^\d]/g, ''));
  const effectiveFee =
    chargePreview === null
      ? 0
      : currentUser.role === 'master' &&
        overrideFeeInput.trim() !== '' &&
        Number.isFinite(parsedOverrideFee)
      ? parsedOverrideFee
      : chargePreview.fee;
  const cashPaid = resolveCashReceived(cashPaidInput, effectiveFee);
  const isCashEnough = cashPaid >= effectiveFee;

  const openBuySheet = () => {
    setBuySheetOpen(true);
    setPickedSpotForBuy(null);
    setEmptySearch('');
    setAnglerName('');
    setNote('');
  };

  const closeBuySheet = () => {
    setBuySheetOpen(false);
    setPickedSpotForBuy(null);
  };

  const handleCheckInSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pickedSpotForBuy === null) return;
    onCheckIn(pickedSpotForBuy, anglerName.trim(), note.trim());
    closeBuySheet();
  };

  const openOccupiedSheet = (sessionId: string) => {
    setSelectedSessionId(sessionId);
    setSheetMode('main');
    setMoveTargetSpot('');
    setCancelReason('');
    setOverrideFeeInput('');
    setCashPaidInput('');
  };

  const closeOccupiedSheet = () => {
    setSelectedSessionId(null);
    setSheetMode('main');
  };

  const handleCheckOutConfirm = () => {
    if (!selectedActiveSession || !chargePreview) return;
    if (!isCashEnough) return;
    onCheckOut(selectedActiveSession.id, effectiveFee, chargePreview.billedMinutes);
    closeOccupiedSheet();
  };

  const handleMoveSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedActiveSession || typeof moveTargetSpot !== 'number') return;
    onMoveSpot(selectedActiveSession.id, moveTargetSpot);
    closeOccupiedSheet();
  };

  const handleCancelConfirm = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedActiveSession) return;
    onCancelSession(
      selectedActiveSession.id,
      cancelReason.trim() || 'Dibatalkan oleh operator'
    );
    closeOccupiedSheet();
  };

  return (
    <div className="space-y-4">
      <PageBanner variant="spots" operatorName={currentUser.displayName} nowMs={nowMs} />

      {/* Simple Spot Occupancy Card + Beli Tiket CTA right next to it */}
      <section
        aria-label="Status lapak dan beli tiket"
        className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="grid grid-cols-2 gap-4 sm:gap-8 flex-1">
            <div>
              <p className="text-xs font-medium text-slate-500">Lapak Terisi</p>
              <p
                data-testid="occupied-count"
                className="mt-1 text-3xl font-bold font-mono tabular-nums text-amber-700"
              >
                {occupiedCount}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Lapak Kosong</p>
              <p
                data-testid="available-count"
                className="mt-1 text-3xl font-bold font-mono tabular-nums text-emerald-700"
              >
                {availableCount}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openBuySheet}
            disabled={availableCount === 0}
            className="w-full sm:w-auto min-h-[52px] px-6 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 active:scale-[0.99] text-white font-bold text-base flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            Beli Tiket
          </button>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Tarif durasi {formatRupiah(tariff.hourlyRate)}/jam · Bayar di akhir
          </span>
          <span className="font-mono tabular-nums text-slate-700">
            Tiket hari ini: <strong>{formatRupiah(todaySummary.ticketIncome)}</strong>
          </span>
        </div>
      </section>

      {/* Currently Occupied Spots List (Clean, NO 1-100 grid clutter) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Pemancing Sedang Aktif</h2>
            <p className="text-xs text-slate-500">
              Ketuk lapak terisi untuk hitung durasi &amp; bayar di akhir
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
            {occupiedCount} terisi
          </span>
        </div>

        {activeSessions.length === 0 ? (
          <div className="py-7 text-center space-y-2.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 120 48"
              className="w-24 h-10 mx-auto text-teal-700/35 animate-float-gentle"
              fill="none"
            >
              <path
                d="M12 34 C30 26, 46 42, 60 34 C74 26, 90 42, 108 34"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M28 42 C42 36, 52 46, 62 41 C74 36, 84 46, 96 41"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeDasharray="3 4"
              />
              <circle cx="60" cy="18" r="5" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.8" />
              <path d="M60 7 V13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <p className="text-sm text-slate-500">
              Belum ada lapak yang terisi saat ini.
            </p>
            <button
              type="button"
              onClick={openBuySheet}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-800 cursor-pointer"
            >
              Pilih Nomor Lapak &amp; Mulai
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {activeSessions.map((session) => {
              const preview = calculateTicketCharge(session.startedAt, nowIso, tariff);
              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => openOccupiedSheet(session.id)}
                  aria-label={`Lapak ${session.spotNumber} ${session.anglerName || 'Pemancing'} ${formatDuration(preview.elapsedMinutes)}`}
                  className="w-full min-h-[60px] py-3 px-2 -mx-2 rounded-xl hover:bg-amber-50/70 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 font-mono tabular-nums font-bold text-base flex items-center justify-center shrink-0">
                      {session.spotNumber}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {session.anglerName || `Pemancing Lapak #${session.spotNumber}`}
                      </p>
                      <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5">
                        <span className="font-mono tabular-nums">
                          Masuk {formatClockTime(session.startedAt)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-amber-800 font-semibold">
                          {formatDuration(preview.elapsedMinutes)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{session.checkedInBy}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold font-mono tabular-nums text-teal-700">
                      {formatRupiah(preview.fee)}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Today's Completed & Cancelled Ticket History */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              Riwayat Tiket Hari Ini
            </h3>
            <p className="text-xs text-slate-500">
              Sesi selesai &amp; sesi yang dibatalkan tetap tercatat di sini
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
            {todayHistorySessions.length} catatan
          </span>
        </div>

        {todayHistorySessions.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Belum ada tiket selesai atau dibatalkan hari ini.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {todayHistorySessions.map((session) => {
              const isCancelled = session.status === 'cancelled';
              return (
                <div
                  key={session.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <span className="font-mono tabular-nums">Lapak #{session.spotNumber}</span>
                      {session.anglerName ? (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="truncate">{session.anglerName}</span>
                        </>
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="font-mono tabular-nums">
                        {formatClockTime(session.startedAt)}
                        {session.endedAt ? `–${formatClockTime(session.endedAt)}` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      {isCancelled ? (
                        <span className="font-semibold text-rose-700">
                          Dibatalkan oleh {session.cancelledBy}
                          {session.cancelReason ? ` (${session.cancelReason})` : ''}
                        </span>
                      ) : (
                        <span>
                          {formatDuration(session.billedMinutes)} · Operator:{' '}
                          {session.checkedOutBy ?? session.checkedInBy}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-sm font-bold font-mono tabular-nums ${
                        isCancelled ? 'line-through text-slate-400' : 'text-teal-700'
                      }`}
                    >
                      {isCancelled ? 'Batal' : formatRupiah(session.ticketFee)}
                    </span>
                    {canDeletePermanently(currentUser) ? (
                      <button
                        type="button"
                        onClick={() => setDeleteTargetSession(session)}
                        aria-label={`Hapus permanen riwayat lapak ${session.spotNumber}`}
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

      {/* Pop-up / BottomSheet: Beli Tiket (Pick empty spot number -> Enter name) */}
      <BottomSheet
        open={buySheetOpen}
        onClose={closeBuySheet}
        title={
          pickedSpotForBuy !== null
            ? `Beli Tiket · Lapak #${pickedSpotForBuy}`
            : 'Pilih Nomor Lapak Kosong'
        }
        subtitle={
          pickedSpotForBuy !== null
            ? `Dicatat oleh ${currentUser.displayName} · Tarif ${formatRupiah(tariff.hourlyRate)}/jam`
            : `${availableCount} lapak tersedia untuk dipilih`
        }
      >
        {pickedSpotForBuy === null ? (
          <div className="space-y-3.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                inputMode="numeric"
                aria-label="Cari nomor lapak kosong"
                value={emptySearch}
                onChange={(e) => setEmptySearch(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Cari nomor kosong (1-100)..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-300 bg-slate-50 text-sm font-mono tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-700"
              />
            </div>

            {filteredAvailableSpots.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Nomor lapak kosong tidak ditemukan.
              </p>
            ) : (
              <div
                data-testid="empty-spots-picker"
                className="grid grid-cols-5 sm:grid-cols-6 gap-2 max-h-[46dvh] overflow-y-auto pr-1 pb-1"
              >
                {filteredAvailableSpots.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPickedSpotForBuy(num)}
                    aria-label={`Pilih lapak ${num}`}
                    className="min-h-[48px] rounded-xl border border-slate-200 bg-white hover:border-teal-600 hover:bg-teal-50 text-base font-bold font-mono tabular-nums text-slate-900 transition-colors cursor-pointer"
                  >
                    {num}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleCheckInSubmit} className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between text-sm">
              <span className="text-slate-600 flex items-center gap-2">
                <Clock className="w-4 h-4 text-teal-700" />
                Jam Mulai ({formatClockTime(nowIso)})
              </span>
              <button
                type="button"
                onClick={() => setPickedSpotForBuy(null)}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                Ganti Nomor
              </button>
            </div>

            <div>
              <label
                htmlFor="buy-angler-name"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Nama Pemancing (Opsional)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="buy-angler-name"
                  type="text"
                  autoFocus
                  value={anglerName}
                  onChange={(e) => setAnglerName(e.target.value)}
                  placeholder="Misal: Pak Budi"
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-slate-900 text-base placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="buy-checkin-note"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Catatan (Opsional)
              </label>
              <input
                id="buy-checkin-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Misal: 2 joran"
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 text-base placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-base transition-colors cursor-pointer"
            >
              Mulai Mancing Sekarang
            </button>
          </form>
        )}
      </BottomSheet>

      {/* Occupied Spot Check-out / Move / Cancel BottomSheet */}
      <BottomSheet
        open={Boolean(selectedActiveSession)}
        onClose={closeOccupiedSheet}
        title={
          selectedActiveSession
            ? `Lapak #${selectedActiveSession.spotNumber} · Terisi`
            : 'Detail Lapak'
        }
        subtitle={
          selectedActiveSession
            ? `Masuk ${formatClockTime(selectedActiveSession.startedAt)} · Dicatat ${selectedActiveSession.checkedInBy}`
            : undefined
        }
      >
        {selectedActiveSession && chargePreview ? (
          sheetMode === 'main' ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                {selectedActiveSession.anglerName ? (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">Pemancing</span>
                    <span className="font-semibold text-slate-900">
                      {selectedActiveSession.anglerName}
                    </span>
                  </div>
                ) : null}
                {selectedActiveSession.note ? (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">Catatan</span>
                    <span className="text-slate-800">{selectedActiveSession.note}</span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Durasi Berjalan</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatDuration(chargePreview.elapsedMinutes)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Durasi Ditagih</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatDuration(chargePreview.billedMinutes)}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">Total Bayar Tiket</span>
                  <span className="text-2xl font-bold font-mono tabular-nums text-teal-700">
                    {formatRupiah(effectiveFee)}
                  </span>
                </div>
              </div>

              {currentUser.role === 'master' ? (
                <div>
                  <label
                    htmlFor="override-fee"
                    className="block text-xs font-semibold text-slate-600 mb-1"
                  >
                    Ubah Nominal Manual (Khusus Master, opsional)
                  </label>
                  <input
                    id="override-fee"
                    type="text"
                    inputMode="numeric"
                    value={overrideFeeInput}
                    onChange={(e) => setOverrideFeeInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder={`Kosongkan untuk pakai ${formatRupiah(chargePreview.fee)}`}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                  />
                </div>
              ) : null}

              <CashPaymentFields
                id="ticket-cash-paid"
                total={effectiveFee}
                value={cashPaidInput}
                onChange={setCashPaidInput}
              />

              <button
                type="button"
                onClick={handleCheckOutConfirm}
                disabled={!isCashEnough}
                className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                Selesai &amp; Bayar Tiket
              </button>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSheetMode('move')}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                  Pindah Lapak
                </button>
                {canCancelRecord(currentUser) ? (
                  <button
                    type="button"
                    onClick={() => setSheetMode('cancel')}
                    className="min-h-[44px] px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Ban className="w-4 h-4" />
                    Batalkan Sesi
                  </button>
                ) : null}
              </div>
            </div>
          ) : sheetMode === 'move' ? (
            <form onSubmit={handleMoveSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="target-spot-select"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Pilih Lapak Kosong Tujuan
                </label>
                <select
                  id="target-spot-select"
                  value={moveTargetSpot}
                  onChange={(e) =>
                    setMoveTargetSpot(e.target.value ? Number(e.target.value) : '')
                  }
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white text-base text-slate-900 focus:outline-none focus:border-teal-700"
                  required
                >
                  <option value="">-- Pilih Nomor Lapak --</option>
                  {availableSpotNumbers.map((num) => (
                    <option key={num} value={num}>
                      Lapak #{num} (Kosong)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSheetMode('main')}
                  className="min-h-[48px] rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  disabled={typeof moveTargetSpot !== 'number'}
                  className="min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
                >
                  Pindahkan
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleCancelConfirm} className="space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                Lapak #{selectedActiveSession.spotNumber} akan dikosongkan dan catatan pembatalan
                tetap tersimpan di riwayat atas nama <strong>{currentUser.displayName}</strong>.
              </div>
              <div>
                <label
                  htmlFor="cancel-session-reason"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Alasan Pembatalan (Opsional)
                </label>
                <input
                  id="cancel-session-reason"
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Misal: Salah klik nomor lapak"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-base text-slate-900 focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSheetMode('main')}
                  className="min-h-[48px] rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  className="min-h-[48px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm cursor-pointer"
                >
                  Ya, Batalkan Sesi
                </button>
              </div>
            </form>
          )
        ) : null}
      </BottomSheet>

      {/* Master-Only Permanent Delete Confirmation Sheet */}
      <BottomSheet
        open={Boolean(deleteTargetSession)}
        onClose={() => setDeleteTargetSession(null)}
        title="Hapus Permanen Riwayat Tiket"
        subtitle="Tindakan khusus Master ini tidak dapat dikembalikan"
      >
        {deleteTargetSession ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Yakin ingin menghapus permanen catatan{' '}
              <strong>Lapak #{deleteTargetSession.spotNumber}</strong> (
              {formatClockTime(deleteTargetSession.startedAt)})?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTargetSession(null)}
                className="min-h-[48px] rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSessionPermanently(deleteTargetSession.id);
                  setDeleteTargetSession(null);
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
