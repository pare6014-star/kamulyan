import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, FileDown, Lock, User } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import type { UserAccount } from '../types/app';
import { authenticateUser } from '../utils/auth';
import { downloadPresentationPdf } from '../utils/downloadGuidePdf';

interface LoginScreenProps {
  onLoginSuccess: (user: UserAccount) => void;
}

export function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const handleDownloadGuide = async () => {
    setError('');
    setDownloadingPdf(true);
    try {
      await downloadPresentationPdf();
    } catch {
      setError('Gagal mengunduh panduan PDF. Silakan coba lagi.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      // Auth state listener in App.tsx handles Firestore profile & navigation
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Login Google dibatalkan. Silakan coba lagi.');
      } else {
        setError('Gagal masuk dengan Google. Pastikan pop-up diizinkan lalu coba lagi.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const user = authenticateUser(username, password);
    if (!user) {
      setError('Username atau password tidak sesuai. Periksa kembali lalu coba lagi.');
      return;
    }
    setError('');
    onLoginSuccess(user);
  };

  return (
    <div className="min-h-dvh bg-gradient-to-b from-sky-50/80 via-[#F8FAFC] to-teal-50/50 flex flex-col justify-center px-4 py-8 relative overflow-hidden">
      {/* Subtle decorative pond ripples in background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 180"
        className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[680px] max-w-none h-44 text-sky-700/10 animate-wave-drift"
        fill="none"
      >
        <path
          d="M0 120 C100 90, 200 150, 300 120 C400 90, 500 150, 600 120"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M0 150 C120 125, 220 175, 340 150 C460 125, 530 165, 600 148"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="6 8"
        />
      </svg>

      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="relative w-full max-w-md mx-auto bg-white rounded-3xl border border-slate-200/90 shadow-lg shadow-slate-900/5 overflow-hidden"
      >
        {/* Clean White Logo Hero Header */}
        <div className="relative bg-white px-6 pt-6 pb-5 border-b border-slate-100 text-center">
          <div className="animate-float-gentle">
            <img
              src="/assets/aistudio/image_e66404f3.png"
              alt="Logo Tirta Kamulyan"
              className="w-full max-w-[270px] h-auto mx-auto object-contain select-none mix-blend-multiply brightness-105 contrast-105"
            />
          </div>
          <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-wider text-sky-700">
            Sugeng Rahayu <span aria-hidden="true">·</span> Kasir Pemancingan, Ikan &amp; Warung
          </p>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          <p className="text-xs text-slate-600 leading-relaxed">
            Selamat datang kembali. Masuk untuk mulai mencatat lapak mancing, penjualan ikan,
            warung, dan laporan profit secara tersinkron.
          </p>

          {/* Primary Google Sign-In */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            disabled={googleLoading}
            onClick={handleGoogleSignIn}
            className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-900 font-semibold text-sm flex items-center justify-center gap-2.5 shadow-xs transition-colors cursor-pointer"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.11A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.27V6.62H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4.01-3.11Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4.01 3.11C6.23 6.89 8.88 4.78 12 4.78Z"
              />
            </svg>
            {googleLoading ? 'Menghubungkan...' : 'Masuk dengan Google'}
          </motion.button>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-slate-200" />
            <span className="shrink mx-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              atau akun operator
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Username Operator
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Username (admin1 / admin2)"
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-slate-900 text-base placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Masukkan password"
                  className="w-full min-h-[48px] pl-10 pr-12 rounded-xl border border-slate-300 bg-white text-slate-900 text-base placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="min-h-[44px] min-w-[44px] absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {error}
              </div>
            ) : null}

            <motion.button
              type="submit"
              whileTap={{ scale: 0.985 }}
              className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-base transition-colors cursor-pointer"
            >
              Masuk ke Kasir
            </motion.button>
          </form>

          <div className="pt-3 border-t border-slate-100 space-y-2.5 text-center">
            <div className="text-xs text-slate-500 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
              <span>Master (admin1)</span>
              <span aria-hidden="true">·</span>
              <span>Kasir (admin2)</span>
            </div>

            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadGuide()}
              className="w-full min-h-[44px] px-4 rounded-xl border border-teal-200 bg-teal-50/70 hover:bg-teal-100/80 disabled:opacity-60 text-teal-800 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FileDown className="w-4 h-4 shrink-0" />
              {downloadingPdf ? 'Menyiapkan PDF...' : 'Unduh Presentasi & Panduan (PDF)'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
