import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import type { RegisteredOperator } from '../repositories/firestoreRepository';
import type { TariffSettings, UserAccount } from '../types/app';
import { canEditTariff } from '../utils/auth';
import { calculateTicketCharge, formatRupiah } from '../utils/billing';
import { BottomSheet } from './BottomSheet';
import { PageBanner } from './PageBanner';

interface SettingsViewProps {
  currentUser: UserAccount;
  isCloudConnected: boolean;
  isBootstrapMaster: boolean;
  cloudEmail: string | null;
  teamOperatorUids: string[];
  registeredOperators: RegisteredOperator[];
  localUnsyncedCount: number;
  isSyncingTeam: boolean;
  isUploadingLocalData: boolean;
  tariff: TariffSettings;
  nowMs: number;
  onSaveTariff: (next: TariffSettings) => void;
  onSyncTeamOperators: (nextUids: string[]) => Promise<void>;
  onUploadLocalDataToCloud: () => Promise<void>;
  onReconnectCloud: () => void;
  onExportJsonBackup: () => void;
  onImportJsonBackup: (rawJson: string) => void;
  onResetAllData: () => void;
  onLogout: () => void;
}

export function SettingsView({
  currentUser,
  isCloudConnected,
  isBootstrapMaster,
  cloudEmail,
  teamOperatorUids,
  registeredOperators,
  localUnsyncedCount,
  isSyncingTeam,
  isUploadingLocalData,
  tariff,
  nowMs,
  onSaveTariff,
  onSyncTeamOperators,
  onUploadLocalDataToCloud,
  onReconnectCloud,
  onExportJsonBackup,
  onImportJsonBackup,
  onResetAllData,
  onLogout,
}: SettingsViewProps) {
  const isMaster = canEditTariff(currentUser);
  const [hourlyRateInput, setHourlyRateInput] = useState(String(tariff.hourlyRate));
  const [minMinutesInput, setMinMinutesInput] = useState(String(tariff.minimumMinutes));
  const [roundingInput, setRoundingInput] = useState(String(tariff.roundingIntervalMinutes));
  const [fishPriceInput, setFishPriceInput] = useState(String(tariff.fishPricePerKg));
  const [tariffError, setTariffError] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [manualUidInput, setManualUidInput] = useState('');
  const [copiedUid, setCopiedUid] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setHourlyRateInput(String(tariff.hourlyRate));
    setMinMinutesInput(String(tariff.minimumMinutes));
    setRoundingInput(String(tariff.roundingIntervalMinutes));
    setFishPriceInput(String(tariff.fishPricePerKg));
  }, [
    tariff.hourlyRate,
    tariff.minimumMinutes,
    tariff.roundingIntervalMinutes,
    tariff.fishPricePerKg,
  ]);

  const previewTariff: TariffSettings = {
    hourlyRate: Math.max(0, Number(hourlyRateInput) || 0),
    minimumMinutes: Math.max(1, Number(minMinutesInput) || 60),
    roundingIntervalMinutes: Math.max(1, Number(roundingInput) || 30),
    fishPricePerKg: Math.max(0, Number(fishPriceInput) || 0),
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
    const fishPrice = Number(fishPriceInput);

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
    if (!Number.isFinite(fishPrice) || fishPrice < 1) {
      setTariffError('Harga ikan per kg harus lebih dari Rp 0.');
      return;
    }

    setTariffError('');
    onSaveTariff({
      hourlyRate: Math.round(rate),
      minimumMinutes: Math.round(minM),
      roundingIntervalMinutes: Math.round(roundM),
      fishPricePerKg: Math.round(fishPrice),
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

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(currentUser.id);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleAddManualUid = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = manualUidInput.trim();
    if (!trimmed) return;
    const next = Array.from(new Set([...teamOperatorUids, trimmed]));
    await onSyncTeamOperators(next);
    setManualUidInput('');
  };

  const handleToggleOperatorUid = async (targetUid: string) => {
    const exists = teamOperatorUids.includes(targetUid);
    const next = exists
      ? teamOperatorUids.filter((u) => u !== targetUid)
      : [...teamOperatorUids, targetUid];
    await onSyncTeamOperators(next);
  };

  const otherOperators = registeredOperators.filter((op) => op.uid !== currentUser.id);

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
                Akun <span className="font-mono">{cloudEmail || currentUser.username}</span>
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

      {/* Cloud Sync & Multi-Device Status */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        {isCloudConnected ? (
          <>
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-slate-900">
                  Sinkronisasi Cloud Firebase Aktif
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  Login dengan akun Google yang sama (<span className="font-semibold">{cloudEmail}</span>)
                  di HP atau laptop lain untuk melihat dan mencatat data lapak, ikan, warung, dan
                  profit yang sama secara real-time.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600">
                ID Perangkat / UID:{' '}
                <span className="font-mono font-semibold text-slate-900 break-all">
                  {currentUser.id}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyUid()}
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedUid ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUid ? 'Tersalin' : 'Salin UID'}
              </button>
            </div>

            {localUnsyncedCount > 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-2.5">
                <p className="text-xs sm:text-sm font-semibold text-amber-900">
                  Ditemukan {localUnsyncedCount} catatan dari Mode Lokal di perangkat ini.
                </p>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Unggah data lokal tersebut ke Cloud Firebase agar langsung muncul di semua perangkat lain.
                </p>
                <button
                  type="button"
                  disabled={isUploadingLocalData}
                  onClick={() => void onUploadLocalDataToCloud()}
                  className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <CloudUpload className="w-4 h-4" />
                  {isUploadingLocalData ? 'Mengunggah ke Cloud...' : 'Unggah Data Lokal ke Cloud'}
                </button>
              </div>
            ) : null}

            {isBootstrapMaster ? (
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Perangkat Kasir dengan Akun Google Berbeda
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Jika HP kasir login pakai akun Google berbeda, tambahkan UID-nya agar ikut tersinkron.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSyncingTeam}
                    onClick={() => void onSyncTeamOperators(teamOperatorUids)}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingTeam ? 'animate-spin' : ''}`} />
                    Sinkronkan Ulang
                  </button>
                </div>

                {otherOperators.length > 0 ? (
                  <div className="space-y-2">
                    {otherOperators.map((op) => {
                      const isLinked = teamOperatorUids.includes(op.uid);
                      return (
                        <div
                          key={op.uid}
                          className="rounded-xl border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900">
                              {op.displayName} ({op.role})
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 truncate">
                              {op.uid}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={isSyncingTeam}
                            onClick={() => void handleToggleOperatorUid(op.uid)}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                              isLinked
                                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                                : 'bg-teal-700 text-white hover:bg-teal-800'
                            }`}
                          >
                            {isLinked ? 'Tersinkron' : 'Izinkan Sync'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                <form onSubmit={(e) => void handleAddManualUid(e)} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={manualUidInput}
                    onChange={(e) => setManualUidInput(e.target.value)}
                    placeholder="Tempel UID perangkat kasir (opsional)"
                    aria-label="Tempel UID perangkat kasir"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                  />
                  <button
                    type="submit"
                    disabled={isSyncingTeam || !manualUidInput.trim()}
                    className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    Tambah &amp; Sinkron
                  </button>
                </form>
              </div>
            ) : null}
          </>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                <WifiOff className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Mode Lokal (Belum Tersinkron Cloud)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  Saat ini catatan hanya disimpan di penyimpanan lokal browser perangkat ini, sehingga
                  tidak muncul di perangkat lain. Hubungkan dengan akun Google untuk sinkronisasi
                  Cloud Firebase.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onReconnectCloud}
              className="w-full sm:w-auto min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Cloud className="w-4 h-4" />
              Hubungkan ke Cloud Firebase
            </button>
          </div>
        )}
      </section>

      {/* Duration Tariff Settings */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Pengaturan Tarif &amp; Harga Ikan
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isMaster
              ? 'Atur tarif tiket per jam dan harga ikan per kg untuk perhitungan otomatis'
              : 'Hanya Master (admin1) yang dapat mengubah tarif tiket dan harga ikan'}
          </p>
        </div>

        <form onSubmit={handleTariffSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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

            <div>
              <label
                htmlFor="fish-price-per-kg"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Harga Ikan per kg (Rp)
              </label>
              <input
                id="fish-price-per-kg"
                type="text"
                inputMode="numeric"
                disabled={!isMaster}
                value={fishPriceInput}
                onChange={(e) => setFishPriceInput(e.target.value.replace(/[^\d]/g, ''))}
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white disabled:bg-slate-50 disabled:text-slate-500 text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs sm:text-sm text-slate-700 flex flex-wrap items-center justify-between gap-2">
            <span>Simulasi mancing 1 jam 20 menit:</span>
            <span className="font-bold font-mono tabular-nums text-teal-700">
              Ditagih {sample80Min.billedMinutes} menit = {formatRupiah(sample80Min.fee)}
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs sm:text-sm text-slate-700 flex flex-wrap items-center justify-between gap-2">
            <span>Simulasi jual ikan 1 kg:</span>
            <span className="font-bold font-mono tabular-nums text-teal-700">
              {formatRupiah(previewTariff.fishPricePerKg)}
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
