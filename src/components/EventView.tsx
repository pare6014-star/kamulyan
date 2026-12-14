import { useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  CalendarDays,
  ChevronRight,
  Plus,
  Ticket,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {
  FishingEvent,
  SpotSession,
  UserAccount,
} from '../types/app';
import { canDeletePermanently } from '../utils/auth';
import {
  formatClockTime,
  formatDateShort,
  formatRupiah,
  toLocalDateKey,
} from '../utils/billing';
import { BottomSheet } from './BottomSheet';

interface EventViewProps {
  currentUser: UserAccount;
  sessions: SpotSession[];
  events: FishingEvent[];
  nowMs: number;
  onCreateEvent: (payload: {
    name: string;
    eventDate: string;
    ticketPrice: number;
    note: string;
    sessionIds: string[];
  }) => void;
  onAddEventParticipants: (eventId: string, sessionIds: string[]) => void;
  onRemoveEventParticipant: (eventId: string, sessionId: string) => void;
  onCancelEvent: (eventId: string, reason: string) => void;
  onDeleteEventPermanently: (eventId: string) => void;
}

type SheetMode = 'detail' | 'add' | 'cancel';

export function EventView({
  currentUser,
  sessions,
  events,
  nowMs,
  onCreateEvent,
  onAddEventParticipants,
  onRemoveEventParticipant,
  onCancelEvent,
  onDeleteEventPermanently,
}: EventViewProps) {
  const todayKey = toLocalDateKey(new Date(nowMs));

  const [createOpen, setCreateOpen] = useState(false);
  const [eventName, setEventName] = useState('');
  const [eventDate, setEventDate] = useState(todayKey);
  const [eventPriceInput, setEventPriceInput] = useState('');
  const [eventNote, setEventNote] = useState('');
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>([]);
  const [formError, setFormError] = useState('');

  const [sheetEventId, setSheetEventId] = useState<string | null>(null);
  const [sheetMode, setSheetMode] = useState<SheetMode>('detail');
  const [addSelection, setAddSelection] = useState<string[]>([]);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<FishingEvent | null>(null);

  const eventsSorted = useMemo(
    () =>
      [...events].sort((a, b) => {
        const dateCompare = b.eventDate.localeCompare(a.eventDate);
        return dateCompare !== 0 ? dateCompare : b.createdAt.localeCompare(a.createdAt);
      }),
    [events]
  );

  const sheetEvent = useMemo(
    () => events.find((event) => event.id === sheetEventId) ?? null,
    [events, sheetEventId]
  );

  const holderSessions = useMemo(
    () =>
      sessions.filter(
        (session) =>
          session.status !== 'cancelled' &&
          session.ticketFee > 0 &&
          toLocalDateKey(session.startedAt) === eventDate
      ),
    [sessions, eventDate]
  );

  const registeredInOtherEvent = useMemo(() => {
    const map = new Map<string, string>();
    for (const event of events) {
      if (event.status !== 'active' || event.eventDate !== eventDate) continue;
      for (const participant of event.participants) {
        map.set(participant.sessionId, event.name);
      }
    }
    return map;
  }, [events, eventDate]);

  const selectableHolders = useMemo(
    () =>
      holderSessions.filter((session) => !registeredInOtherEvent.has(session.id)),
    [holderSessions, registeredInOtherEvent]
  );

  const parsedEventPrice = Number(eventPriceInput.replace(/[^\d]/g, ''));
  const eventPrice = Number.isFinite(parsedEventPrice) ? parsedEventPrice : 0;
  const selectedTotal = eventPrice * selectedSessionIds.length;

  const openCreateSheet = () => {
    setCreateOpen(true);
    setEventName('');
    setEventDate(todayKey);
    setEventPriceInput('');
    setEventNote('');
    setSelectedSessionIds([]);
    setFormError('');
  };

  const toggleSelectedSession = (sessionId: string) => {
    setSelectedSessionIds((prev) =>
      prev.includes(sessionId)
        ? prev.filter((id) => id !== sessionId)
        : [...prev, sessionId]
    );
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!eventName.trim()) {
      setFormError('Nama event wajib diisi.');
      return;
    }
    if (!eventDate) {
      setFormError('Tanggal event wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedEventPrice) || parsedEventPrice < 0) {
      setFormError('Harga tiket event tidak valid.');
      return;
    }
    if (selectedSessionIds.length === 0) {
      setFormError('Pilih minimal satu pemegang tiket sebagai peserta.');
      return;
    }
    setFormError('');
    onCreateEvent({
      name: eventName.trim(),
      eventDate,
      ticketPrice: Math.round(parsedEventPrice),
      note: eventNote.trim(),
      sessionIds: selectedSessionIds,
    });
    setCreateOpen(false);
  };

  const openEventSheet = (event: FishingEvent) => {
    setSheetEventId(event.id);
    setSheetMode('detail');
    setAddSelection([]);
    setCancelReason('');
  };

  const closeEventSheet = () => {
    setSheetEventId(null);
    setSheetMode('detail');
  };

  const toggleAddSelection = (sessionId: string) => {
    setAddSelection((prev) =>
      prev.includes(sessionId)
        ? prev.filter((id) => id !== sessionId)
        : [...prev, sessionId]
    );
  };

  const availableForSheet = useMemo(() => {
    if (!sheetEvent) return [];
    const existing = new Set(sheetEvent.participants.map((p) => p.sessionId));
    const inOtherEvents = new Set<string>();
    for (const event of events) {
      if (
        event.id === sheetEvent.id ||
        event.status !== 'active' ||
        event.eventDate !== sheetEvent.eventDate
      ) {
        continue;
      }
      for (const participant of event.participants) {
        inOtherEvents.add(participant.sessionId);
      }
    }
    return sessions.filter(
      (session) =>
        session.status !== 'cancelled' &&
        session.ticketFee > 0 &&
        toLocalDateKey(session.startedAt) === sheetEvent.eventDate &&
        !existing.has(session.id) &&
        !inOtherEvents.has(session.id)
    );
  }, [sessions, sheetEvent, events]);

  const activeEvents = eventsSorted.filter((event) => event.status === 'active');
  const eventIncomeToday = events.reduce((sum, event) => {
    if (event.status !== 'active' || event.eventDate !== todayKey) return sum;
    return sum + event.ticketPrice * event.participants.length;
  }, 0);

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Tiket Event</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih pemegang tiket harian untuk diikutkan event berbayar.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateSheet}
            className="w-full sm:w-auto min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Buat Tiket Event
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3">
            <p className="text-[11px] font-semibold text-slate-500">Event Aktif</p>
            <p className="mt-0.5 text-xl font-bold font-mono tabular-nums text-slate-900">
              {activeEvents.length}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3">
            <p className="text-[11px] font-semibold text-slate-500">Pendapatan Event Hari Ini</p>
            <p className="mt-0.5 text-xl font-bold font-mono tabular-nums text-teal-700">
              {formatRupiah(eventIncomeToday)}
            </p>
          </div>
        </div>
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">Daftar Event</h3>
            <p className="text-xs text-slate-500">
              Ketuk event untuk melihat peserta, menambah peserta, atau membatalkan.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
            {eventsSorted.length} event
          </span>
        </div>

        {eventsSorted.length === 0 ? (
          <div className="py-8 text-center space-y-3">
            <CalendarDays className="w-9 h-9 mx-auto text-teal-700/40" />
            <p className="text-sm text-slate-500">
              Belum ada event. Buat event dari pemegang tiket hari ini.
            </p>
            <button
              type="button"
              onClick={openCreateSheet}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-800 cursor-pointer"
            >
              Buat Event Pertama
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {eventsSorted.map((event) => {
              const isCancelled = event.status !== 'active';
              const total = event.ticketPrice * event.participants.length;
              return (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => openEventSheet(event)}
                  className={`w-full text-left rounded-xl border px-4 py-3.5 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                    isCancelled
                      ? 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                      : 'border-teal-200 bg-teal-50/60 hover:bg-teal-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`text-sm font-bold truncate ${
                          isCancelled ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {event.name}
                      </p>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border ${
                          isCancelled
                            ? 'bg-slate-100 border-slate-200 text-slate-500'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        }`}
                      >
                        {isCancelled ? 'Dibatalkan' : 'Aktif'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="font-mono tabular-nums">
                        {formatDateShort(event.eventDate)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatRupiah(event.ticketPrice)}/peserta
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{event.participants.length} peserta</span>
                      <span aria-hidden="true">·</span>
                      <span>Dibuat {event.createdBy}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-bold font-mono tabular-nums ${
                        isCancelled ? 'text-slate-400 line-through' : 'text-teal-700'
                      }`}
                    >
                      {formatRupiah(total)}
                    </p>
                    <ChevronRight className="w-4 h-4 text-slate-400 ml-auto mt-1" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Create Event BottomSheet */}
      <BottomSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Tiket Event"
        subtitle={`Dibuat oleh ${currentUser.displayName} · pendapatan tercatat terpisah`}
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div>
            <label htmlFor="event-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Nama Event
            </label>
            <input
              id="event-name"
              type="text"
              autoFocus
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              placeholder="Misal: Lomba Mancing Lele"
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="event-date"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Tanggal
              </label>
              <input
                id="event-date"
                type="date"
                value={eventDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setEventDate(e.target.value);
                    setSelectedSessionIds([]);
                  }
                }}
                className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label
                htmlFor="event-price"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Harga per Peserta (Rp)
              </label>
              <input
                id="event-price"
                type="text"
                inputMode="numeric"
                value={eventPriceInput}
                onChange={(e) => setEventPriceInput(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Misal: 50000"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white text-base font-mono tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="event-note" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Catatan (Opsional)
            </label>
            <input
              id="event-note"
              type="text"
              value={eventNote}
              onChange={(e) => setEventNote(e.target.value)}
              placeholder="Misal: Event pagi, peserta wajib daftar ulang"
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-700">
                Pemegang Tiket {formatDateShort(eventDate)}
              </p>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {selectedSessionIds.length} dipilih
              </span>
            </div>

            {selectableHolders.length === 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900">
                Belum ada pemegang tiket yang bisa dipilih pada tanggal ini, atau semuanya sudah
                terdaftar di event aktif lain.
              </p>
            ) : (
              <div className="max-h-[34dvh] overflow-y-auto space-y-1.5 pr-1">
                {selectableHolders.map((session) => {
                  const selected = selectedSessionIds.includes(session.id);
                  return (
                    <label
                      key={session.id}
                      className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer ${
                        selected
                          ? 'border-teal-400 bg-teal-50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleSelectedSession(session.id)}
                        className="w-4 h-4 accent-teal-700"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          Lapak #{session.spotNumber}
                          {session.anglerName ? ` · ${session.anglerName}` : ''}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Masuk {formatClockTime(session.startedAt)} ·{' '}
                          {session.status === 'active' ? 'Masih di lapak' : 'Sudah pulang'}
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                        {formatRupiah(session.ticketFee)}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {formError ? (
            <p role="alert" className="text-sm text-rose-700">
              {formError}
            </p>
          ) : null}

          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between text-sm">
            <span className="text-slate-600">Total pendapatan event</span>
            <span className="font-bold font-mono tabular-nums text-teal-700">
              {formatRupiah(selectedTotal)}
            </span>
          </div>

          <button
            type="submit"
            disabled={selectableHolders.length === 0}
            className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-semibold text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <Ticket className="w-5 h-5" />
            Simpan Event &amp; Tagih Peserta
          </button>
        </form>
      </BottomSheet>

      {/* Manage Event BottomSheet */}
      <BottomSheet
        open={Boolean(sheetEvent)}
        onClose={closeEventSheet}
        title={sheetEvent ? sheetEvent.name : 'Detail Event'}
        subtitle={
          sheetEvent
            ? `${formatDateShort(sheetEvent.eventDate)} · ${formatRupiah(sheetEvent.ticketPrice)}/peserta`
            : undefined
        }
      >
        {sheetEvent ? (
          sheetMode === 'detail' ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Status</span>
                  <span
                    className={`font-semibold ${
                      sheetEvent.status === 'active' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {sheetEvent.status === 'active' ? 'Aktif' : 'Dibatalkan'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Peserta</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {sheetEvent.participants.length} orang
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Pendapatan</span>
                  <span className="font-mono tabular-nums font-bold text-teal-700">
                    {formatRupiah(sheetEvent.ticketPrice * sheetEvent.participants.length)}
                  </span>
                </div>
                {sheetEvent.note ? (
                  <div className="flex items-start justify-between gap-3 text-sm">
                    <span className="text-slate-600 shrink-0">Catatan</span>
                    <span className="text-slate-800 text-right">{sheetEvent.note}</span>
                  </div>
                ) : null}
                {sheetEvent.status !== 'active' ? (
                  <div className="pt-2.5 border-t border-slate-200 text-xs text-rose-700">
                    Dibatalkan oleh {sheetEvent.cancelledBy}
                    {sheetEvent.cancelReason ? ` (${sheetEvent.cancelReason})` : ''}
                  </div>
                ) : null}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-700">Daftar Peserta</p>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {sheetEvent.participants.length} peserta
                  </span>
                </div>

                {sheetEvent.participants.length === 0 ? (
                  <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
                    Belum ada peserta pada event ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-[32dvh] overflow-y-auto">
                    {sheetEvent.participants.map((participant) => (
                      <div
                        key={participant.sessionId}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            Lapak #{participant.spotNumber}
                            {participant.anglerName ? ` · ${participant.anglerName}` : ''}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                            {formatRupiah(participant.amount)}
                          </p>
                        </div>
                        {sheetEvent.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() =>
                              onRemoveEventParticipant(sheetEvent.id, participant.sessionId)
                            }
                            className="min-h-[40px] px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                          >
                            Keluarkan
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {sheetEvent.status === 'active' ? (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSheetMode('add');
                      setAddSelection([]);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    Tambah Peserta
                  </button>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSheetMode('cancel');
                        setCancelReason('');
                      }}
                      className="min-h-[44px] px-3 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Ban className="w-4 h-4" />
                      Batalkan Event
                    </button>
                    {canDeletePermanently(currentUser) ? (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(sheetEvent)}
                        className="min-h-[44px] px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        Hapus Permanen
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          ) : sheetMode === 'add' ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Pilih pemegang tiket tanggal {formatDateShort(sheetEvent.eventDate)} yang belum ikut
                event ini.
              </p>

              {availableForSheet.length === 0 ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900">
                  Semua pemegang tiket pada tanggal ini sudah terdaftar.
                </p>
              ) : (
                <div className="max-h-[40dvh] overflow-y-auto space-y-1.5 pr-1">
                  {availableForSheet.map((session) => {
                    const selected = addSelection.includes(session.id);
                    return (
                      <label
                        key={session.id}
                        className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer ${
                          selected
                            ? 'border-teal-400 bg-teal-50'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleAddSelection(session.id)}
                          className="w-4 h-4 accent-teal-700"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            Lapak #{session.spotNumber}
                            {session.anglerName ? ` · ${session.anglerName}` : ''}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Masuk {formatClockTime(session.startedAt)} ·{' '}
                            {session.status === 'active' ? 'Masih di lapak' : 'Sudah pulang'}
                          </p>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                          {formatRupiah(sheetEvent.ticketPrice)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSheetMode('detail')}
                  className="min-h-[48px] rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  disabled={addSelection.length === 0}
                  onClick={() => {
                    onAddEventParticipants(sheetEvent.id, addSelection);
                    setSheetMode('detail');
                    setAddSelection([]);
                  }}
                  className="min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
                >
                  Tambah {addSelection.length > 0 ? `${addSelection.length} Peserta` : 'Peserta'}
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCancelEvent(
                  sheetEvent.id,
                  cancelReason.trim() || 'Dibatalkan oleh operator'
                );
                closeEventSheet();
              }}
              className="space-y-4"
            >
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                Event <strong>{sheetEvent.name}</strong> akan dibatalkan dan semua transaksi tiket
                event pesertanya dikeluarkan dari pendapatan. Riwayat tetap tersimpan.
              </div>
              <div>
                <label
                  htmlFor="event-cancel-reason"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Alasan Pembatalan (Opsional)
                </label>
                <input
                  id="event-cancel-reason"
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Misal: Event ditunda"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-base text-slate-900 focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSheetMode('detail')}
                  className="min-h-[48px] rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  className="min-h-[48px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm cursor-pointer"
                >
                  Ya, Batalkan Event
                </button>
              </div>
            </form>
          )
        ) : null}
      </BottomSheet>

      {/* Delete Event Permanently */}
      <BottomSheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Permanen Event"
        subtitle="Tindakan khusus Master"
      >
        {deleteTarget ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Hapus permanen event <strong>{deleteTarget.name}</strong> beserta transaksi tiket
              event pesertanya?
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
                  onDeleteEventPermanently(deleteTarget.id);
                  setDeleteTarget(null);
                  closeEventSheet();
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
