import type {
  CashTransaction,
  DailyProfitSummary,
  MonthlyProfitSummary,
  TariffSettings,
  TransactionCategory,
} from '../types/app';

export const TOTAL_SPOTS = 100;

export const DEFAULT_TARIFF: TariffSettings = {
  hourlyRate: 15000,
  minimumMinutes: 60,
  roundingIntervalMinutes: 30,
  updatedBy: 'Master',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export interface TicketChargeBreakdown {
  elapsedMinutes: number;
  billedMinutes: number;
  fee: number;
}

export function calculateTicketCharge(
  startedAtIso: string,
  endedAtIso: string,
  tariff: TariffSettings
): TicketChargeBreakdown {
  const startMs = new Date(startedAtIso).getTime();
  const endMs = new Date(endedAtIso).getTime();
  const rawMinutes =
    Number.isFinite(startMs) && Number.isFinite(endMs)
      ? Math.max(1, Math.ceil((endMs - startMs) / 60000))
      : tariff.minimumMinutes;

  const minMinutes = Math.max(1, tariff.minimumMinutes);
  const interval = Math.max(1, tariff.roundingIntervalMinutes);
  const effectiveMinutes = Math.max(rawMinutes, minMinutes);
  const billedMinutes = Math.ceil(effectiveMinutes / interval) * interval;
  const fee = Math.round((billedMinutes / 60) * Math.max(0, tariff.hourlyRate));

  return {
    elapsedMinutes: rawMinutes,
    billedMinutes,
    fee,
  };
}

export function toLocalDateKey(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toLocalMonthKey(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function calculateDailySummary(
  transactions: CashTransaction[],
  dateKey: string
): DailyProfitSummary {
  let ticketIncome = 0;
  let fishIncome = 0;
  let warungIncome = 0;
  let otherIncome = 0;
  let fishExpense = 0;
  let warungExpense = 0;
  let activeCount = 0;
  let cancelledCount = 0;

  for (const tx of transactions) {
    if (toLocalDateKey(tx.createdAt) !== dateKey) {
      continue;
    }

    if (tx.status === 'cancelled') {
      cancelledCount += 1;
      continue;
    }

    activeCount += 1;
    if (tx.type === 'income') {
      if (tx.category === 'ticket') {
        ticketIncome += tx.amount;
      } else if (tx.category === 'jual_ikan') {
        fishIncome += tx.amount;
      } else if (tx.category === 'warung') {
        warungIncome += tx.amount;
      } else {
        otherIncome += tx.amount;
      }
    } else {
      if (tx.category === 'modal_ikan') {
        fishExpense += tx.amount;
      } else {
        warungExpense += tx.amount;
      }
    }
  }

  const totalIncome = ticketIncome + fishIncome + warungIncome + otherIncome;
  const totalExpense = fishExpense + warungExpense;
  return {
    dateKey,
    ticketIncome,
    fishIncome,
    warungIncome,
    otherIncome,
    totalIncome,
    fishExpense,
    warungExpense,
    totalExpense,
    netProfit: totalIncome - totalExpense,
    activeCount,
    cancelledCount,
  };
}

export function calculateMonthlySummary(
  transactions: CashTransaction[],
  monthKey: string
): MonthlyProfitSummary {
  const dateKeys = new Set<string>();
  for (const tx of transactions) {
    if (toLocalMonthKey(tx.createdAt) === monthKey) {
      dateKeys.add(toLocalDateKey(tx.createdAt));
    }
  }

  const sortedDates = Array.from(dateKeys).sort((a, b) => b.localeCompare(a));
  const dailyBreakdown = sortedDates.map((dk) => calculateDailySummary(transactions, dk));

  let ticketIncome = 0;
  let fishIncome = 0;
  let warungIncome = 0;
  let otherIncome = 0;
  let fishExpense = 0;
  let warungExpense = 0;

  for (const day of dailyBreakdown) {
    ticketIncome += day.ticketIncome;
    fishIncome += day.fishIncome;
    warungIncome += day.warungIncome;
    otherIncome += day.otherIncome;
    fishExpense += day.fishExpense;
    warungExpense += day.warungExpense;
  }

  const totalIncome = ticketIncome + fishIncome + warungIncome + otherIncome;
  const totalExpense = fishExpense + warungExpense;
  return {
    monthKey,
    ticketIncome,
    fishIncome,
    warungIncome,
    otherIncome,
    totalIncome,
    fishExpense,
    warungExpense,
    totalExpense,
    netProfit: totalIncome - totalExpense,
    dailyBreakdown,
  };
}

export function formatRupiah(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return amount < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) {
    return `${mins}m`;
  }
  return `${hours}j ${String(mins).padStart(2, '0')}m`;
}

export function formatClockTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatDateShort(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return dateKey;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
}

export function getCategoryLabel(category: TransactionCategory): string {
  switch (category) {
    case 'ticket':
      return 'Tiket Lapak';
    case 'jual_ikan':
      return 'Jual Ikan';
    case 'modal_ikan':
      return 'Modal Beli Ikan';
    case 'warung':
      return 'Jualan Warung';
    case 'modal_warung':
      return 'Modal Warung';
    case 'umpan_pakan':
      return 'Umpan & Pakan';
    case 'operational':
      return 'Operasional';
    case 'other':
    default:
      return 'Lainnya';
  }
}
