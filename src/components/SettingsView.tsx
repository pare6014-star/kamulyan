import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, FileDown, LogOut, ShieldCheck, Trash2, Upload } from 'lucide-react';
import type { TariffSettings, UserAccount } from '../types/app';
import { canEditTariff } from '../utils/auth';
import { calculateTicketCharge, formatRupiah } from '../utils/billing';
import { BottomSheet } from './BottomSheet';
import { PageBanner } from './PageBanner';

interface SettingsViewProps {
  currentUser: UserAccount;
  tariff: TariffSettings;
  nowMs: number;
  onSaveTariff: (next: TariffSettings) => void;
  onExportJsonBackup: () => void;
  onDownloadGuidePdf: () => void;
  onImportJsonBackup: (rawJson: string) => void;
  onResetAllData: () => void;
  onLogout: () => void;
}

export function SettingsView({
  currentUser,
  tariff,
  nowMs,
  onSaveTariff,
  onExportJsonBackup,
  onDownloadGuidePdf,
  onImportJsonBackup,
  onResetAllData,
  onLogout,
}: SettingsViewProps) {
  const isMaster = canEditTariff(currentUser);
  const [hourlyRateInput, setHourlyRateInput] = useState(String(tariff.hourlyRate));
  const [minMinutesInput, setMinMinutesInput] = useState(String(tariff.minimumMinutes));
  const [roundingInput, setRoundingInput] = useState(String(tariff.roundingIntervalMinutes));
  const [tariffError, setTariffError] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setHourlyRateInput(String(tariff.hourlyRate));
    setMinMinutesInput(String(tariff.minimumMinutes));
    setRoundingInput(String(tariff.roundingIntervalMinutes));
  }, [tariff.hourlyRate, tariff.minimumMinutes, tariff.roundingIntervalMinutes]);

  const previewTariff: TariffSettings = {
    hourlyRate: Math.max(0, Number(hourlyRateInput) || 0),
    minimumMinutes: Math.max(1, Number(minMinutesInput) || 60),
    roundingIntervalMinutes: Math.max(1, Number(roundingInput) || 30),
    updatedBy: currentUser.displayName,
    updatedAt: new Date().toISOString(),
  };

  const sample80Min = calculateTicketCharge(
    '2026-12-03T08:00:00.000Z',
    '2026-12-03T09:20:00.000Z',
    previewTariff
  );

  const handleTariffSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isMaster) return;

    const rate = Number(hourlyRateInput);
    const minM = Number(minMinutesInput);
    const roundM = Number(roundingInput);

    if (!Number.isFinite(rate) || rate < 0) {
      setTariffError('Tarif per jam tidak valid.');
      return;
    }
    if (!Number.isFinite(minM) || minM < 1) {
      setTariffError('Durasi minimal harus minimal 1 menit.');
      return;
    }
    if (!Number.isFinite(roundM) || roundM < 1) {
      setTariffError('Interval pembulatan harus minimal 1 menit.');
      return;
    }

    setTariffError('');
    onSaveTariff({
      hourlyRate: Math.round(rate),
      minimumMinutes: Math.round(minM),
      roundingIntervalMinutes: Math.round(roundM),
      updatedBy: currentUser.displayName,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportJsonBackup(text);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <PageBanner variant="settings" operatorName={currentUser.displayName} nowMs={nowMs} />

      {/* Active User Account */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Operator Aktif: {currentUser.displayName}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Username <span className="font-mono">{currentUser.username}</span>
                <span aria-hidden="true"> · </span>
                {isMaster
                  ? 'Akses penuh (Catat, Batalkan, Hapus Permanen & Atur Tarif)'
                  : 'Akses Kasir (Catat Lapak, Ikan, Warung & Batalkan tanpa Hapus Permanen)'}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full sm:w-auto min-h-[48px] px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Keluar / Ganti Akun
        </button>
      </section>

      {/* Duration Tariff Settings */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Pengaturan Tarif Tiket Durasi
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isMaster
              ? 'Atur tarif per jam untuk perhitungan otomatis saat pemancing selesai'
              : 'Hanya Master (admin1) yang dapat mengubah tarif tiket'}
          </p>
        </div>

        <form onSubmit={handleTariffSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="tariff-hourly"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Tarif per Jam (Rp)
              </label>
              <input
                id="tariff-hourly"
                type="text"
                inputMode="numeric"
                disabled={!isMaster}
                value={hourlyRateInput}
                onChange={(e) => setHourlyRateInput(e.target.value.replace(/[^\d]/g, ''))}
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white disabled:bg-slate-50 disabled:text-slate-500 text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label
                htmlFor="tariff-min"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Minimal Tagih (Menit)
              </label>
              <input
                id="tariff-min"
                type="text"
                inputMode="numeric"
                disabled={!isMaster}
                value={minMinutesInput}
                onChange={(e) => setMinMinutesInput(e.target.value.replace(/[^\d]/g, ''))}
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white disabled:bg-slate-50 disabled:text-slate-500 text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label
                htmlFor="tariff-round"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Kelipatan Hitung (Menit)
              </label>
              <select
                id="tariff-round"
                disabled={!isMaster}
                value={roundingInput}
                onChange={(e) => setRoundingInput(e.target.value)}
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white disabled:bg-slate-50 disabled:text-slate-500 text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-700"
              >
                <option value="15">Per 15 menit</option>
                <option value="30">Per 30 menit</option>
                <option value="60">Per 60 menit (1 jam)</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs sm:text-sm text-slate-700 flex flex-wrap items-center justify-between gap-2">
            <span>Simulasi mancing 1 jam 20 menit:</span>
            <span className="font-bold font-mono tabular-nums text-teal-700">
              Ditagih {sample80Min.billedMinutes} menit = {formatRupiah(sample80Min.fee)}
            </span>
          </div>

          {tariffError ? (
            <p role="alert" className="text-sm text-rose-700">
              {tariffError}
            </p>
          ) : null}

          {isMaster ? (
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm cursor-pointer"
            >
              Simpan Pengaturan Tarif
            </button>
          ) : null}
        </form>
      </section>

      {/* Data Backup & Restore */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Cadangan &amp; Ekspor Data
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Unduh salinan data transaksi dalam format JSON kapan saja atau pulihkan dari file
            cadangan sebelumnya.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onDownloadGuidePdf}
            className="min-h-[44px] px-4 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-sm font-semibold text-teal-800 inline-flex items-center gap-2 cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            Unduh Presentasi &amp; Panduan (PDF)
          </button>

          <button
            type="button"
            onClick={onExportJsonBackup}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Unduh Cadangan (JSON)
          </button>

          {isMaster ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Impor Cadangan
              </button>

              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="min-h-[44px] px-4 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-sm font-semibold text-rose-800 inline-flex items-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Reset Semua Data
              </button>
            </>
          ) : null}
        </div>
      </section>

      <BottomSheet
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Reset Seluruh Data"
        subtitle="Semua sesi lapak dan catatan transaksi akan dihapus"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Pastikan Anda sudah mengunduh cadangan JSON jika masih membutuhkan riwayat transaksi.
            Lanjutkan reset semua data?
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmResetOpen(false)}
              className="min-h-[48px] rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                onResetAllData();
                setConfirmResetOpen(false);
              }}
              className="min-h-[48px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm cursor-pointer"
            >
              Ya, Reset Semua
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
