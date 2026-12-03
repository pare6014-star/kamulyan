import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, Lock, User } from 'lucide-react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../lib/firebase';
import type { UserAccount } from '../types/app';
import { authenticateUser } from '../utils/auth';

interface LoginScreenProps {
  onLoginSuccess: (user: UserAccount) => void;
}

export function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [operatorLoading, setOperatorLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const normalized = username.trim().toLowerCase();
    const userAccount = authenticateUser(username, password);
    if (!userAccount) {
      setError('Username atau password tidak sesuai. Periksa kembali lalu coba lagi.');
      return;
    }

    const email = normalized === 'admin1' ? 'admin1@tirtakamulyan.app' : 'admin2@tirtakamulyan.app';
    setError('');
    setOperatorLoading(true);

    try {
      try {
        await signInWithEmailAndPassword(auth, email, password);
      } catch (signInErr: unknown) {
        const code =
          signInErr && typeof signInErr === 'object' && 'code' in signInErr
            ? String(signInErr.code)
            : '';
        if (
          code === 'auth/user-not-found' ||
          code === 'auth/invalid-credential' ||
          code === 'auth/invalid-email' ||
          code === 'auth/wrong-password'
        ) {
          await createUserWithEmailAndPassword(auth, email, password);
          await signInWithEmailAndPassword(auth, email, password);
        } else {
          throw signInErr;
        }
      }
    } catch (err) {
      console.error('Firebase operator login error:', err);
      onLoginSuccess(userAccount);
    } finally {
      setOperatorLoading(false);
    }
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
          <div className="mt-2.5 space-y-0.5">
            <p className="text-[12px] font-bold uppercase tracking-widest text-teal-800">
              Sugeng Rahayu
            </p>
            <p className="text-[11px] font-medium tracking-wide text-slate-500">
              Kasir Pemancingan, Ikan &amp; Warung
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          <p className="text-xs text-slate-600 leading-relaxed">
            Selamat datang kembali. Masuk untuk mulai mencatat lapak mancing, penjualan ikan,
            warung, dan laporan profit secara tersinkron.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Username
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
                  placeholder="Masukkan username"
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
              disabled={operatorLoading}
              className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold text-base transition-colors cursor-pointer"
            >
              {operatorLoading ? 'Menghubungkan ke Cloud...' : 'Masuk ke Kasir'}
            </motion.button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
