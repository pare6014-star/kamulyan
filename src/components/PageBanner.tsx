import { motion } from 'motion/react';

export type BannerVariant = 'spots' | 'fish' | 'warung' | 'profit' | 'settings';

interface PageBannerProps {
  variant: BannerVariant;
  operatorName: string;
  nowMs: number;
}

function getTimeGreeting(nowMs: number): string {
  const hour = new Date(nowMs).getHours();
  if (hour >= 4 && hour < 11) return 'Selamat Pagi';
  if (hour >= 11 && hour < 15) return 'Selamat Siang';
  if (hour >= 15 && hour < 19) return 'Selamat Sore';
  return 'Selamat Malam';
}

function formatBannerDate(nowMs: number): string {
  return new Date(nowMs).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const BANNER_COPY: Record<
  BannerVariant,
  {
    title: string;
    subtitle: string;
    gradient: string;
    border: string;
    accentText: string;
  }
> = {
  spots: {
    title: 'Sugeng Rahayu di Tirta Kamulyan',
    subtitle: 'Siap layani pemancing hari ini dengan cepat, ramah, dan tertib.',
    gradient: 'from-teal-50/90 via-white to-sky-50/80',
    border: 'border-teal-200/80',
    accentText: 'text-teal-800',
  },
  fish: {
    title: 'Sudut Kolam & Penjualan Ikan',
    subtitle: 'Catat timbangan ikan pembeli dan stok bibit kolam dengan akurat.',
    gradient: 'from-cyan-50/90 via-white to-teal-50/80',
    border: 'border-cyan-200/80',
    accentText: 'text-cyan-900',
  },
  warung: {
    title: 'Warung Santai Tirta Kamulyan',
    subtitle: 'Catat pesanan kopi, camilan hangat, dan kebutuhan warung.',
    gradient: 'from-amber-50/90 via-white to-orange-50/60',
    border: 'border-amber-200/80',
    accentText: 'text-amber-900',
  },
  profit: {
    title: 'Ringkasan Keuangan & Profit',
    subtitle: 'Pantau uang masuk, modal keluar, dan keuntungan bersih usaha.',
    gradient: 'from-emerald-50/90 via-white to-teal-50/70',
    border: 'border-emerald-200/80',
    accentText: 'text-emerald-900',
  },
  settings: {
    title: 'Pengaturan Kasir & Tarif Kolam',
    subtitle: 'Atur tarif mancing per jam dan cadangkan data dengan aman.',
    gradient: 'from-slate-100/90 via-white to-teal-50/60',
    border: 'border-slate-200',
    accentText: 'text-slate-800',
  },
};

export function PageBanner({ variant, operatorName, nowMs }: PageBannerProps) {
  const copy = BANNER_COPY[variant];
  const greeting = getTimeGreeting(nowMs);
  const dateText = formatBannerDate(nowMs);

  return (
    <motion.section
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      aria-label="Sambutan halaman"
      className={`relative overflow-hidden rounded-2xl border ${copy.border} bg-gradient-to-br ${copy.gradient} px-4 py-3.5 sm:px-5 sm:py-4`}
    >
      {/* Decorative subtle water-ripple & wave SVG ornament */}
      <svg
        aria-hidden="true"
        viewBox="0 0 220 90"
        className="pointer-events-none absolute -right-2 -bottom-2 w-40 sm:w-48 h-20 opacity-20 text-teal-700 animate-wave-drift"
        fill="none"
      >
        <path
          d="M10 68 C45 54, 75 82, 110 68 C145 54, 175 82, 210 68"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M25 50 C58 38, 88 62, 122 49 C155 36, 185 58, 215 46"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeDasharray="4 6"
        />
        <circle cx="176" cy="24" r="14" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="176" cy="24" r="7" stroke="currentColor" strokeWidth="1.2" />
      </svg>

      <div className="relative min-w-0">
        <p className={`text-[11px] sm:text-xs font-semibold ${copy.accentText}`}>
          {greeting}, {operatorName} <span aria-hidden="true">·</span> {dateText}
        </p>
        <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mt-0.5">
          {copy.title}
        </h1>
        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{copy.subtitle}</p>
      </div>
    </motion.section>
  );
}
