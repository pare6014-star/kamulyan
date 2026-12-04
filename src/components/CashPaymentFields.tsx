import { calculateChange, formatRupiah, resolveCashReceived } from '../utils/billing';

interface CashPaymentFieldsProps {
  id: string;
  total: number;
  value: string;
  onChange: (value: string) => void;
}

export function CashPaymentFields({ id, total, value, onChange }: CashPaymentFieldsProps) {
  const paid = resolveCashReceived(value, total);
  const change = calculateChange(total, paid);
  const isEnough = paid >= total;

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold text-slate-700">
        Uang Diterima (Rp)
      </label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ''))}
        placeholder="Kosongkan jika uang pas"
        className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-lg font-bold font-mono tabular-nums text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
      />
      <p className="text-xs text-slate-500">
        Kosongkan kolom ini kalau pelanggan bayar pas sesuai total.
      </p>

      <div
        className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm ${
          isEnough
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-rose-200 bg-rose-50 text-rose-900'
        }`}
      >
        <span className="font-medium">{isEnough ? 'Kembalian' : 'Uang kurang'}</span>
        <span className="font-bold font-mono tabular-nums">
          {formatRupiah(isEnough ? change : Math.abs(change))}
        </span>
      </div>
    </div>
  );
}
