import type {
  AppBackupData,
  CashTransaction,
  SpotSession,
  TariffSettings,
  UserAccount,
} from '../types/app';
import { DEFAULT_TARIFF, getCategoryLabel, toLocalDateKey } from '../utils/billing';

const STORAGE_KEYS = {
  sessions: 'tk_spot_sessions_v1',
  transactions: 'tk_cash_transactions_v1',
  tariff: 'tk_tariff_settings_v1',
  currentUser: 'tk_active_user_v1',
  explicitLocalMode: 'tk_explicit_local_mode_v1',
} as const;

export interface DataRepository {
  loadSessions(): SpotSession[];
  saveSessions(sessions: SpotSession[]): void;
  loadTransactions(): CashTransaction[];
  saveTransactions(transactions: CashTransaction[]): void;
  loadTariff(): TariffSettings;
  saveTariff(tariff: TariffSettings): void;
  loadCurrentUser(): UserAccount | null;
  saveCurrentUser(user: UserAccount | null): void;
  isExplicitLocalMode(): boolean;
  setExplicitLocalMode(enabled: boolean): void;
  exportBackup(): AppBackupData;
  importBackup(rawJson: string): AppBackupData;
  clearAllData(): void;
}

export function createRecordId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export class LocalStorageRepository implements DataRepository {
  loadSessions(): SpotSession[] {
    const parsed = safeReadJson<SpotSession[]>(STORAGE_KEYS.sessions, []);
    return Array.isArray(parsed) ? parsed : [];
  }

  saveSessions(sessions: SpotSession[]): void {
    safeWriteJson(STORAGE_KEYS.sessions, sessions);
  }

  loadTransactions(): CashTransaction[] {
    const parsed = safeReadJson<CashTransaction[]>(STORAGE_KEYS.transactions, []);
    return Array.isArray(parsed) ? parsed : [];
  }

  saveTransactions(transactions: CashTransaction[]): void {
    safeWriteJson(STORAGE_KEYS.transactions, transactions);
  }

  loadTariff(): TariffSettings {
    const parsed = safeReadJson<Partial<TariffSettings> | null>(STORAGE_KEYS.tariff, null);
    if (!parsed || typeof parsed.hourlyRate !== 'number') {
      return { ...DEFAULT_TARIFF };
    }
    return {
      hourlyRate: parsed.hourlyRate,
      minimumMinutes: typeof parsed.minimumMinutes === 'number' ? parsed.minimumMinutes : DEFAULT_TARIFF.minimumMinutes,
      roundingIntervalMinutes:
        typeof parsed.roundingIntervalMinutes === 'number'
          ? parsed.roundingIntervalMinutes
          : DEFAULT_TARIFF.roundingIntervalMinutes,
      fishPricePerKg:
        typeof parsed.fishPricePerKg === 'number'
          ? parsed.fishPricePerKg
          : DEFAULT_TARIFF.fishPricePerKg,
      updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : DEFAULT_TARIFF.updatedBy,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : DEFAULT_TARIFF.updatedAt,
    };
  }

  saveTariff(tariff: TariffSettings): void {
    safeWriteJson(STORAGE_KEYS.tariff, tariff);
  }

  loadCurrentUser(): UserAccount | null {
    const parsed = safeReadJson<UserAccount | null>(STORAGE_KEYS.currentUser, null);
    if (!parsed || !parsed.username || !parsed.role) {
      return null;
    }
    return parsed;
  }

  saveCurrentUser(user: UserAccount | null): void {
    if (!user) {
      localStorage.removeItem(STORAGE_KEYS.currentUser);
      return;
    }
    safeWriteJson(STORAGE_KEYS.currentUser, user);
  }

  isExplicitLocalMode(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEYS.explicitLocalMode) === 'true';
    } catch {
      return false;
    }
  }

  setExplicitLocalMode(enabled: boolean): void {
    try {
      if (enabled) {
        localStorage.setItem(STORAGE_KEYS.explicitLocalMode, 'true');
      } else {
        localStorage.removeItem(STORAGE_KEYS.explicitLocalMode);
      }
    } catch {
      // Ignore storage errors
    }
  }

  exportBackup(): AppBackupData {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      sessions: this.loadSessions(),
      transactions: this.loadTransactions(),
      tariff: this.loadTariff(),
    };
  }

  importBackup(rawJson: string): AppBackupData {
    const parsed = JSON.parse(rawJson) as Partial<AppBackupData>;
    if (!parsed || !Array.isArray(parsed.sessions) || !Array.isArray(parsed.transactions)) {
      throw new Error('Format file cadangan tidak valid.');
    }

    const tariff: TariffSettings =
      parsed.tariff && typeof parsed.tariff.hourlyRate === 'number'
        ? {
            hourlyRate: parsed.tariff.hourlyRate,
            minimumMinutes:
              typeof parsed.tariff.minimumMinutes === 'number'
                ? parsed.tariff.minimumMinutes
                : DEFAULT_TARIFF.minimumMinutes,
            roundingIntervalMinutes:
              typeof parsed.tariff.roundingIntervalMinutes === 'number'
                ? parsed.tariff.roundingIntervalMinutes
                : DEFAULT_TARIFF.roundingIntervalMinutes,
            fishPricePerKg:
              typeof parsed.tariff.fishPricePerKg === 'number'
                ? parsed.tariff.fishPricePerKg
                : DEFAULT_TARIFF.fishPricePerKg,
            updatedBy:
              typeof parsed.tariff.updatedBy === 'string'
                ? parsed.tariff.updatedBy
                : DEFAULT_TARIFF.updatedBy,
            updatedAt:
              typeof parsed.tariff.updatedAt === 'string'
                ? parsed.tariff.updatedAt
                : DEFAULT_TARIFF.updatedAt,
          }
        : { ...DEFAULT_TARIFF };

    this.saveSessions(parsed.sessions);
    this.saveTransactions(parsed.transactions);
    this.saveTariff(tariff);

    return {
      version: 1,
      exportedAt: parsed.exportedAt ?? new Date().toISOString(),
      sessions: parsed.sessions,
      transactions: parsed.transactions,
      tariff,
    };
  }

  clearAllData(): void {
    localStorage.removeItem(STORAGE_KEYS.sessions);
    localStorage.removeItem(STORAGE_KEYS.transactions);
    localStorage.removeItem(STORAGE_KEYS.tariff);
  }
}

export const storageRepository: DataRepository = new LocalStorageRepository();

export function buildTransactionsCsv(transactions: CashTransaction[]): string {
  const header = [
    'Tanggal',
    'Waktu',
    'Jenis',
    'Kategori',
    'Keterangan',
    'Berat (kg)',
    'Jumlah (ekor)',
    'Lapak',
    'Nominal',
    'Status',
    'Dicatat Oleh',
    'Dibatalkan Oleh',
    'Alasan Batal',
  ];

  const escapeCsv = (val: string | number | null | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = transactions.map((tx) => {
    const d = new Date(tx.createdAt);
    const time = d.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return [
      toLocalDateKey(tx.createdAt),
      time,
      tx.type === 'income' ? 'Uang Masuk' : 'Uang Keluar / Modal',
      getCategoryLabel(tx.category),
      tx.description,
      tx.weightKg ?? '',
      tx.fishCount ?? '',
      tx.spotNumber ? `Lapak ${tx.spotNumber}` : '',
      tx.amount,
      tx.status === 'active' ? 'Aktif' : 'Dibatalkan',
      tx.recordedBy,
      tx.cancelledBy ?? '',
      tx.cancelReason ?? '',
    ]
      .map(escapeCsv)
      .join(',');
  });

  return [header.join(','), ...rows].join('\n');
}
