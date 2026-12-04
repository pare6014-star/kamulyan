export type UserRole = 'master' | 'kasir';

export interface UserAccount {
  id: string;
  username: string;
  displayName: 'Master' | 'Kasir';
  role: UserRole;
}

export type SpotSessionStatus = 'active' | 'completed' | 'cancelled';

export interface SpotSession {
  id: string;
  spotNumber: number; // 1..100
  anglerName: string;
  note: string;
  startedAt: string; // ISO-8601
  endedAt: string | null; // ISO-8601
  status: SpotSessionStatus;
  ticketFee: number;
  billedMinutes: number;
  checkedInBy: string;
  checkedOutBy: string | null;
  cancelledBy: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

export type TransactionType = 'income' | 'expense';

export type TransactionCategory =
  | 'ticket'
  | 'jual_ikan'
  | 'modal_ikan'
  | 'warung'
  | 'modal_warung'
  | 'umpan_pakan'
  | 'operational'
  | 'other';

export type TransactionStatus = 'active' | 'cancelled';

export interface CashTransaction {
  id: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: number;
  weightKg?: number | null;
  fishCount?: number | null;
  description: string;
  spotNumber: number | null;
  sessionId: string | null;
  status: TransactionStatus;
  createdAt: string; // ISO-8601
  recordedBy: string;
  cancelledBy: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

export interface TariffSettings {
  hourlyRate: number;
  minimumMinutes: number;
  roundingIntervalMinutes: number;
  fishPricePerKg: number;
  updatedBy: string;
  updatedAt: string;
}

export interface DailyProfitSummary {
  dateKey: string; // YYYY-MM-DD (local time)
  ticketIncome: number;
  fishIncome: number;
  warungIncome: number;
  otherIncome: number;
  totalIncome: number;
  fishExpense: number;
  warungExpense: number;
  operationalExpense: number;
  modalExpense: number;
  totalExpense: number;
  netProfit: number;
  activeCount: number;
  cancelledCount: number;
}

export interface MonthlyProfitSummary {
  monthKey: string; // YYYY-MM (local time)
  ticketIncome: number;
  fishIncome: number;
  warungIncome: number;
  otherIncome: number;
  totalIncome: number;
  fishExpense: number;
  warungExpense: number;
  operationalExpense: number;
  modalExpense: number;
  totalExpense: number;
  netProfit: number;
  dailyBreakdown: DailyProfitSummary[];
}

export interface AppBackupData {
  version: number;
  exportedAt: string;
  sessions: SpotSession[];
  transactions: CashTransaction[];
  tariff: TariffSettings;
}

export type ActiveTab = 'spots' | 'fish' | 'warung' | 'profit' | 'settings';
