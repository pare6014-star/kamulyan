import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Cloud,
  CloudUpload,
  Coffee,
  Fish,
  Grid3X3,
  LogOut,
  Settings,
  WifiOff,
} from 'lucide-react';
import { getRedirectResult, onAuthStateChanged, signOut } from 'firebase/auth';
import { FishView } from './components/FishView';
import { LoginScreen } from './components/LoginScreen';
import { ProfitView } from './components/ProfitView';
import { SettingsView } from './components/SettingsView';
import { SpotsView } from './components/SpotsView';
import { WarungCashView } from './components/WarungCashView';
import { auth } from './lib/firebase';
import {
  cancelCashTransactionInFirestore,
  cancelSpotSessionInFirestore,
  checkOutSpotSessionInFirestore,
  clearAllDataInFirestore,
  createCashTransactionInFirestore,
  createSpotSessionInFirestore,
  deleteCashTransactionFromFirestore,
  deleteSpotSessionFromFirestore,
  ensureUserProfileInFirestore,
  importBackupToFirestore,
  moveSpotSessionInFirestore,
  saveTariffSettingsInFirestore,
  saveTeamOperatorsAndSyncDocs,
  subscribeCashTransactions,
  subscribeRegisteredUsers,
  subscribeSpotSessions,
  subscribeTariffSettings,
  subscribeTeamOperatorUids,
  type FirestoreUserContext,
  type RegisteredOperator,
} from './repositories/firestoreRepository';
import { createRecordId, storageRepository } from './repositories/storageRepository';
import type {
  ActiveTab,
  AppBackupData,
  CashTransaction,
  SpotSession,
  TariffSettings,
  TransactionCategory,
  UserAccount,
} from './types/app';
import { canCancelRecord, canDeletePermanently, canEditTariff } from './utils/auth';
import { DEFAULT_TARIFF, formatRupiah } from './utils/billing';
import { BOOTSTRAP_MASTER_EMAIL } from './utils/firestorePayload';

const NAV_ITEMS: { id: ActiveTab; label: string; mobileLabel: string }[] = [
  { id: 'spots', label: 'Tiket Lapak', mobileLabel: 'Lapak' },
  { id: 'fish', label: 'Ikan', mobileLabel: 'Ikan' },
  { id: 'warung', label: 'Warung', mobileLabel: 'Warung' },
  { id: 'profit', label: 'Laporan Profit', mobileLabel: 'Profit' },
  { id: 'settings', label: 'Akun & Tarif', mobileLabel: 'Akun' },
];

function countUnsyncedLocalRecords(): number {
  const localSessions = storageRepository.loadSessions();
  const localTxs = storageRepository.loadTransactions();
  return localSessions.length + localTxs.length;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [cloudContext, setCloudContext] = useState<FirestoreUserContext | null>(null);
  const [teamOperatorUids, setTeamOperatorUids] = useState<string[]>([]);
  const [registeredOperators, setRegisteredOperators] = useState<RegisteredOperator[]>([]);
  const [isSyncingTeam, setIsSyncingTeam] = useState(false);
  const [isUploadingLocalData, setIsUploadingLocalData] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [localUnsyncedCount, setLocalUnsyncedCount] = useState<number>(() =>
    countUnsyncedLocalRecords()
  );
  const [dismissedLocalUploadBanner, setDismissedLocalUploadBanner] = useState(false);

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
    storageRepository.isExplicitLocalMode() ? storageRepository.loadCurrentUser() : null
  );
  const [sessions, setSessions] = useState<SpotSession[]>(() =>
    storageRepository.isExplicitLocalMode() ? storageRepository.loadSessions() : []
  );
  const [transactions, setTransactions] = useState<CashTransaction[]>(() =>
    storageRepository.isExplicitLocalMode() ? storageRepository.loadTransactions() : []
  );
  const [tariff, setTariff] = useState<TariffSettings>(() =>
    storageRepository.isExplicitLocalMode()
      ? storageRepository.loadTariff()
      : { ...DEFAULT_TARIFF }
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('spots');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  // Selesaikan alur login redirect (dipakai di browser HP)
  useEffect(() => {
    getRedirectResult(auth).catch((err: unknown) => {
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      console.error('Redirect sign in error:', err);
      if (code === 'auth/unauthorized-domain') {
        showToast('Domain ini belum diizinkan di Firebase Authentication.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast('Login Google dibatalkan.');
      } else {
        showToast('Login Google gagal. Periksa koneksi lalu coba lagi.');
      }
    });
  }, [showToast]);

  // Listen to Firebase Auth state & sync user profile
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setCloudContext(null);
        setTeamOperatorUids([]);
        setRegisteredOperators([]);
        setSyncError(null);
        if (!storageRepository.isExplicitLocalMode()) {
          storageRepository.saveCurrentUser(null);
          setCurrentUser(null);
        }
        setAuthReady(true);
        return;
      }

      const signedEmail = (firebaseUser.email ?? '').trim().toLowerCase();
      if (signedEmail !== BOOTSTRAP_MASTER_EMAIL) {
        await signOut(auth);
        showToast(`Akun Google tidak diizinkan. Gunakan ${BOOTSTRAP_MASTER_EMAIL}.`);
        setAuthReady(true);
        return;
      }

      try {
        const ctx = await ensureUserProfileInFirestore(firebaseUser);
        storageRepository.setExplicitLocalMode(false);
        storageRepository.saveCurrentUser(null);
        setCloudContext(ctx);
        setCurrentUser(ctx.account);
        setSyncError(null);
        setLocalUnsyncedCount(countUnsyncedLocalRecords());
        setActiveTab('spots');
      } catch (err) {
        console.error('Failed to initialize Firebase user profile:', err);
        setCloudContext(null);
        setSyncError('Gagal memuat profil akun Firebase. Silakan keluar lalu masuk ulang.');
        showToast('Gagal memuat profil akun Firebase. Silakan coba lagi.');
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [showToast]);

  // Attach Firestore real-time listeners only when auth is ready and user is authenticated
  useEffect(() => {
    if (!authReady || !cloudContext) {
      return;
    }

    const uid = cloudContext.account.id;
    const isBootstrap = cloudContext.isBootstrapMaster;
    const handleSubError = () => {
      setSyncError(
        'Koneksi sinkronisasi Firebase terhambat. Periksa izin akun Google atau koneksi internet Anda.'
      );
    };

    const unsubSessions = subscribeSpotSessions(
      uid,
      isBootstrap,
      (nextSessions) => {
        setSessions(nextSessions);
        setSyncError(null);
      },
      handleSubError
    );
    const unsubTransactions = subscribeCashTransactions(
      uid,
      isBootstrap,
      (nextTxs) => {
        setTransactions(nextTxs);
        setSyncError(null);
      },
      handleSubError
    );
    const unsubTariff = subscribeTariffSettings(
      uid,
      isBootstrap,
      (nextTariff) => {
        setTariff(nextTariff);
        setSyncError(null);
      },
      handleSubError
    );
    const unsubTeam = subscribeTeamOperatorUids((uids) => {
      setTeamOperatorUids(uids);
    });

    const unsubUsers = isBootstrap
      ? subscribeRegisteredUsers((users) => {
          setRegisteredOperators(users);
        })
      : () => {};

    return () => {
      unsubSessions();
      unsubTransactions();
      unsubTariff();
      unsubTeam();
      unsubUsers();
    };
  }, [authReady, cloudContext]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timeout = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timeout);
  }, [toastMessage]);

  const handleSwitchTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleLocalLogin = (user: UserAccount) => {
    storageRepository.setExplicitLocalMode(true);
    storageRepository.saveCurrentUser(user);
    setSessions(storageRepository.loadSessions());
    setTransactions(storageRepository.loadTransactions());
    setTariff(storageRepository.loadTariff());
    setCurrentUser(user);
    setActiveTab('spots');
    showToast(`Masuk Mode Lokal sebagai ${user.displayName} (tidak tersinkron Cloud)`);
  };

  const handleLogout = async () => {
    if (cloudContext) {
      try {
        await signOut(auth);
      } catch (err) {
        console.error('Sign out failed:', err);
      }
      setCloudContext(null);
    }
    storageRepository.setExplicitLocalMode(false);
    storageRepository.saveCurrentUser(null);
    setCurrentUser(null);
    setSessions([]);
    setTransactions([]);
    setTariff({ ...DEFAULT_TARIFF });
    setSyncError(null);
  };

  const handleUploadLocalDataToCloud = async () => {
    if (!cloudContext) return;
    const localSessions = storageRepository.loadSessions();
    const localTxs = storageRepository.loadTransactions();
    const localTariff = storageRepository.loadTariff();
    const total = localSessions.length + localTxs.length;
    if (total === 0) {
      setLocalUnsyncedCount(0);
      return;
    }

    setIsUploadingLocalData(true);
    try {
      const existingSessionIds = new Set(sessions.map((s) => s.id));
      const existingTxIds = new Set(transactions.map((t) => t.id));
      const sessionsToUpload = localSessions.filter((s) => !existingSessionIds.has(s.id));
      const txsToUpload = localTxs.filter((t) => !existingTxIds.has(t.id));

      await importBackupToFirestore(
        {
          version: 1,
          exportedAt: new Date().toISOString(),
          sessions: sessionsToUpload,
          transactions: txsToUpload,
          tariff: localTariff,
        },
        cloudContext.account.id,
        teamOperatorUids,
        false
      );

      storageRepository.clearAllData();
      setLocalUnsyncedCount(0);
      setDismissedLocalUploadBanner(true);
      showToast(`${total} data lokal berhasil diunggah ke Cloud Firebase`);
    } catch {
      showToast('Gagal mengunggah data lokal ke Cloud. Silakan coba lagi.');
    } finally {
      setIsUploadingLocalData(false);
    }
  };

  const handleSyncTeamOperators = async (nextUids: string[]) => {
    if (!cloudContext || !cloudContext.isBootstrapMaster) return;
    setIsSyncingTeam(true);
    try {
      const synced = await saveTeamOperatorsAndSyncDocs(
        cloudContext.account.id,
        nextUids,
        cloudContext.account.displayName,
        sessions,
        transactions,
        tariff
      );
      setTeamOperatorUids(synced);
      showToast('Daftar perangkat kasir & data Cloud berhasil disinkronkan');
    } catch {
      showToast('Gagal menyinkronkan perangkat kasir.');
    } finally {
      setIsSyncingTeam(false);
    }
  };

  const handleCheckIn = async (spotNumber: number, anglerName: string, note: string) => {
    if (!currentUser) return;
    const alreadyActive = sessions.some(
      (s) => s.spotNumber === spotNumber && s.status === 'active'
    );
    if (alreadyActive) {
      showToast(`Lapak #${spotNumber} sudah terisi.`);
      return;
    }

    const newSession: SpotSession = {
      id: createRecordId('ses'),
      spotNumber,
      anglerName,
      note,
      startedAt: new Date().toISOString(),
      endedAt: null,
      status: 'active',
      ticketFee: 0,
      billedMinutes: 0,
      checkedInBy: currentUser.displayName,
      checkedOutBy: null,
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    };

    if (cloudContext) {
      try {
        await createSpotSessionInFirestore(
          newSession,
          cloudContext.account.id,
          teamOperatorUids
        );
        setNowMs(Date.now());
        showToast(`Lapak #${spotNumber} mulai mancing (${currentUser.displayName})`);
      } catch {
        showToast('Gagal menyimpan sesi lapak ke Cloud. Periksa koneksi lalu coba lagi.');
      }
      return;
    }

    const nextSessions = [newSession, ...sessions];
    setSessions(nextSessions);
    storageRepository.saveSessions(nextSessions);
    setLocalUnsyncedCount(countUnsyncedLocalRecords());
    setNowMs(Date.now());
    showToast(`Lapak #${spotNumber} dicatat di Mode Lokal`);
  };

  const handleCheckOut = async (
    sessionId: string,
    finalFee: number,
    billedMinutes: number
  ) => {
    if (!currentUser) return;
    const target = sessions.find((s) => s.id === sessionId && s.status === 'active');
    if (!target) return;

    const nowIso = new Date().toISOString();
    const ticketTx: CashTransaction = {
      id: createRecordId('tx'),
      type: 'income',
      category: 'ticket',
      amount: finalFee,
      description: target.anglerName
        ? `Tiket Lapak #${target.spotNumber} (${target.anglerName})`
        : `Tiket Lapak #${target.spotNumber}`,
      spotNumber: target.spotNumber,
      sessionId: target.id,
      status: 'active',
      createdAt: nowIso,
      recordedBy: currentUser.displayName,
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    };

    if (cloudContext) {
      try {
        await checkOutSpotSessionInFirestore(
          target.id,
          nowIso,
          finalFee,
          billedMinutes,
          currentUser.displayName,
          ticketTx,
          cloudContext.account.id,
          teamOperatorUids
        );
        setNowMs(Date.now());
        showToast(`Lapak #${target.spotNumber} dibayar ${formatRupiah(finalFee)}`);
      } catch {
        showToast('Gagal menyelesaikan pembayaran tiket di Cloud. Silakan coba lagi.');
      }
      return;
    }

    const nextSessions = sessions.map((s) =>
      s.id === sessionId
        ? {
            ...s,
            status: 'completed' as const,
            endedAt: nowIso,
            ticketFee: finalFee,
            billedMinutes,
            checkedOutBy: currentUser.displayName,
          }
        : s
    );
    const nextTransactions = [ticketTx, ...transactions];
    setSessions(nextSessions);
    setTransactions(nextTransactions);
    storageRepository.saveSessions(nextSessions);
    storageRepository.saveTransactions(nextTransactions);
    setLocalUnsyncedCount(countUnsyncedLocalRecords());
    setNowMs(Date.now());
    showToast(`Lapak #${target.spotNumber} dibayar ${formatRupiah(finalFee)} (Mode Lokal)`);
  };

  const handleMoveSpot = async (sessionId: string, targetSpotNumber: number) => {
    if (!currentUser) return;
    const targetOccupied = sessions.some(
      (s) => s.spotNumber === targetSpotNumber && s.status === 'active'
    );
    if (targetOccupied) {
      showToast(`Lapak #${targetSpotNumber} sudah terisi.`);
      return;
    }

    if (cloudContext) {
      try {
        await moveSpotSessionInFirestore(sessionId, targetSpotNumber);
        showToast(`Berhasil pindah ke Lapak #${targetSpotNumber}`);
      } catch {
        showToast('Gagal memindahkan lapak. Silakan coba lagi.');
      }
      return;
    }

    const nextSessions = sessions.map((s) =>
      s.id === sessionId && s.status === 'active'
        ? { ...s, spotNumber: targetSpotNumber }
        : s
    );
    setSessions(nextSessions);
    storageRepository.saveSessions(nextSessions);
    showToast(`Berhasil pindah ke Lapak #${targetSpotNumber}`);
  };

  const handleCancelSession = async (sessionId: string, reason: string) => {
    if (!currentUser || !canCancelRecord(currentUser)) return;
    const target = sessions.find((s) => s.id === sessionId && s.status === 'active');
    if (!target) return;

    const nowIso = new Date().toISOString();
    if (cloudContext) {
      try {
        await cancelSpotSessionInFirestore(
          sessionId,
          currentUser.displayName,
          nowIso,
          reason
        );
        showToast(`Sesi Lapak #${target.spotNumber} dibatalkan (riwayat tersimpan)`);
      } catch {
        showToast('Gagal membatalkan sesi lapak.');
      }
      return;
    }

    const nextSessions = sessions.map((s) =>
      s.id === sessionId
        ? {
            ...s,
            status: 'cancelled' as const,
            cancelledBy: currentUser.displayName,
            cancelledAt: nowIso,
            cancelReason: reason,
          }
        : s
    );
    setSessions(nextSessions);
    storageRepository.saveSessions(nextSessions);
    showToast(`Sesi Lapak #${target.spotNumber} dibatalkan (riwayat tersimpan)`);
  };

  const handleDeleteSessionPermanently = async (sessionId: string) => {
    if (!currentUser || !canDeletePermanently(currentUser)) return;
    if (cloudContext) {
      try {
        await deleteSpotSessionFromFirestore(sessionId);
        showToast('Riwayat sesi lapak dihapus permanen');
      } catch {
        showToast('Gagal menghapus riwayat sesi lapak.');
      }
      return;
    }

    const nextSessions = sessions.filter((s) => s.id !== sessionId);
    setSessions(nextSessions);
    storageRepository.saveSessions(nextSessions);
    setLocalUnsyncedCount(countUnsyncedLocalRecords());
    showToast('Riwayat sesi lapak dihapus permanen');
  };

  const handleAddTransaction = async (payload: {
    type: 'income' | 'expense';
    category: TransactionCategory;
    amount: number;
    weightKg?: number | null;
    fishCount?: number | null;
    spotNumber?: number | null;
    description: string;
  }) => {
    if (!currentUser) return;
    const nowIso = new Date().toISOString();
    const newTx: CashTransaction = {
      id: createRecordId('tx'),
      type: payload.type,
      category: payload.category,
      amount: payload.amount,
      weightKg: payload.weightKg ?? null,
      fishCount: payload.fishCount ?? null,
      description: payload.description,
      spotNumber: payload.spotNumber ?? null,
      sessionId: null,
      status: 'active',
      createdAt: nowIso,
      recordedBy: currentUser.displayName,
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    };

    if (cloudContext) {
      try {
        await createCashTransactionInFirestore(
          newTx,
          cloudContext.account.id,
          teamOperatorUids
        );
        setNowMs(Date.now());
        showToast(
          payload.type === 'expense'
            ? `Modal / pengeluaran ${formatRupiah(payload.amount)} dicatat ke Cloud`
            : `Penjualan ${formatRupiah(payload.amount)} dicatat ke Cloud`
        );
      } catch {
        showToast('Gagal menyimpan transaksi ke Cloud. Silakan coba lagi.');
      }
      return;
    }

    const nextTransactions = [newTx, ...transactions];
    setTransactions(nextTransactions);
    storageRepository.saveTransactions(nextTransactions);
    setLocalUnsyncedCount(countUnsyncedLocalRecords());
    setNowMs(Date.now());
    showToast(
      payload.type === 'expense'
        ? `Modal / pengeluaran ${formatRupiah(payload.amount)} dicatat (Mode Lokal)`
        : `Penjualan ${formatRupiah(payload.amount)} dicatat (Mode Lokal)`
    );
  };

  const handleCancelTransaction = async (transactionId: string, reason: string) => {
    if (!currentUser || !canCancelRecord(currentUser)) return;
    const nowIso = new Date().toISOString();

    if (cloudContext) {
      try {
        await cancelCashTransactionInFirestore(
          transactionId,
          currentUser.displayName,
          nowIso,
          reason
        );
        showToast(`Dibatalkan oleh ${currentUser.displayName} (tersimpan di riwayat)`);
      } catch {
        showToast('Gagal membatalkan transaksi.');
      }
      return;
    }

    const nextTransactions = transactions.map((tx) =>
      tx.id === transactionId && tx.status === 'active'
        ? {
            ...tx,
            status: 'cancelled' as const,
            cancelledBy: currentUser.displayName,
            cancelledAt: nowIso,
            cancelReason: reason,
          }
        : tx
    );
    setTransactions(nextTransactions);
    storageRepository.saveTransactions(nextTransactions);
    showToast(`Dibatalkan oleh ${currentUser.displayName} (tersimpan di riwayat)`);
  };

  const handleDeleteTransactionPermanently = async (transactionId: string) => {
    if (!currentUser || !canDeletePermanently(currentUser)) return;
    if (cloudContext) {
      try {
        await deleteCashTransactionFromFirestore(transactionId);
        showToast('Transaksi dihapus permanen oleh Master');
      } catch {
        showToast('Gagal menghapus transaksi permanen.');
      }
      return;
    }

    const nextTransactions = transactions.filter((tx) => tx.id !== transactionId);
    setTransactions(nextTransactions);
    storageRepository.saveTransactions(nextTransactions);
    setLocalUnsyncedCount(countUnsyncedLocalRecords());
    showToast('Transaksi dihapus permanen oleh Master');
  };

  const handleSaveTariff = async (next: TariffSettings) => {
    if (!currentUser || !canEditTariff(currentUser)) return;
    if (cloudContext) {
      try {
        await saveTariffSettingsInFirestore(
          next,
          cloudContext.account.id,
          teamOperatorUids
        );
        showToast(`Tarif diperbarui: ${formatRupiah(next.hourlyRate)}/jam`);
      } catch {
        showToast('Gagal menyimpan pengaturan tarif.');
      }
      return;
    }

    setTariff(next);
    storageRepository.saveTariff(next);
    showToast(`Tarif diperbarui (Mode Lokal): ${formatRupiah(next.hourlyRate)}/jam`);
  };

  const handleExportJsonBackup = () => {
    const backup: AppBackupData = cloudContext
      ? {
          version: 1,
          exportedAt: new Date().toISOString(),
          sessions,
          transactions,
          tariff,
        }
      : storageRepository.exportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tirta-kamulyan-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('File cadangan JSON berhasil diunduh');
  };

  const handleImportJsonBackup = async (rawJson: string) => {
    if (!currentUser || !canDeletePermanently(currentUser)) return;
    try {
      if (cloudContext) {
        const parsed = JSON.parse(rawJson) as Partial<AppBackupData>;
        if (!parsed || !Array.isArray(parsed.sessions) || !Array.isArray(parsed.transactions)) {
          throw new Error('Format file cadangan tidak valid.');
        }
        const restoredTariff: TariffSettings =
          parsed.tariff && typeof parsed.tariff.hourlyRate === 'number'
            ? parsed.tariff
            : { ...DEFAULT_TARIFF };
        await importBackupToFirestore(
          {
            version: 1,
            exportedAt: parsed.exportedAt ?? new Date().toISOString(),
            sessions: parsed.sessions,
            transactions: parsed.transactions,
            tariff: restoredTariff,
          },
          cloudContext.account.id,
          teamOperatorUids
        );
        showToast('Data cadangan berhasil dipulihkan ke Cloud');
        return;
      }

      const restored = storageRepository.importBackup(rawJson);
      setSessions(restored.sessions);
      setTransactions(restored.transactions);
      setTariff(restored.tariff);
      setLocalUnsyncedCount(countUnsyncedLocalRecords());
      showToast('Data cadangan berhasil dipulihkan');
    } catch {
      showToast('Gagal mengimpor file cadangan: format tidak sesuai');
    }
  };

  const handleResetAllData = async () => {
    if (!currentUser || !canDeletePermanently(currentUser)) return;
    if (cloudContext) {
      try {
        await clearAllDataInFirestore(
          sessions,
          transactions,
          cloudContext.account.id,
          teamOperatorUids
        );
        showToast('Seluruh data Cloud berhasil direset');
      } catch {
        showToast('Gagal mereset seluruh data.');
      }
      return;
    }

    storageRepository.clearAllData();
    setSessions([]);
    setTransactions([]);
    setTariff({ ...DEFAULT_TARIFF });
    setLocalUnsyncedCount(0);
    showToast('Seluruh data lokal berhasil direset');
  };

  if (!authReady) {
    return (
      <div className="min-h-dvh bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <img
            src="/assets/aistudio/image_e66404f3.png"
            alt="Tirta Kamulyan"
            className="h-14 w-auto mx-auto object-contain select-none mix-blend-multiply brightness-105 contrast-105 animate-pulse"
          />
          <p className="text-xs font-medium text-slate-500">Memuat kasir Tirta Kamulyan...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginScreen onLocalLoginSuccess={handleLocalLogin} />;
  }

  const isCloudConnected = Boolean(cloudContext);

  return (
    <div className="min-h-dvh bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Mobile Non-Sticky Compact Top Bar */}
      <header className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center min-w-0">
          <img
            src="/assets/aistudio/image_e66404f3.png"
            alt="Tirta Kamulyan"
            className="h-9 w-auto object-contain select-none mix-blend-multiply brightness-105 contrast-105"
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
              isCloudConnected
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            {isCloudConnected ? <Cloud className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {isCloudConnected ? 'Cloud' : 'Lokal'}
          </span>
          <span className="text-xs font-semibold text-teal-800 whitespace-nowrap">
            {currentUser.displayName}
          </span>
          <button
            type="button"
            onClick={() => void handleLogout()}
            aria-label="Keluar akun"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Desktop 3-Zone Top Navigation Bar */}
      <header className="hidden md:block sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-2.5 flex items-center justify-between gap-8">
          <div className="flex items-center shrink-0">
            <img
              src="/assets/aistudio/image_e66404f3.png"
              alt="Tirta Kamulyan"
              className="h-10 w-auto object-contain select-none mix-blend-multiply brightness-105 contrast-105"
            />
          </div>

          <nav aria-label="Navigasi utama" className="flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSwitchTab(item.id)}
                  className={`min-h-[44px] px-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                    isActive
                      ? 'border-teal-700 text-teal-800'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                isCloudConnected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {isCloudConnected ? <Cloud className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {isCloudConnected ? 'Cloud Tersinkron' : 'Mode Lokal'}
            </span>
            <span className="text-sm font-medium text-slate-600 whitespace-nowrap">
              Operator: <strong className="text-slate-900">{currentUser.displayName}</strong>
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      {/* Local-Only Mode Notice Banner */}
      {!isCloudConnected ? (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-amber-950">
            <span className="font-medium">
              Anda sedang di <strong>Mode Lokal</strong>. Data hanya tersimpan di perangkat ini dan
              tidak muncul di HP/perangkat lain.
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[36px] px-3 rounded-lg bg-amber-900 hover:bg-amber-950 text-white text-xs font-semibold cursor-pointer"
            >
              Hubungkan Cloud Firebase
            </button>
          </div>
        </div>
      ) : null}

      {/* Unsynced Local Records Migration Banner when Connected to Cloud */}
      {isCloudConnected && localUnsyncedCount > 0 && !dismissedLocalUploadBanner ? (
        <div className="bg-teal-50 border-b border-teal-200 px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-teal-950">
            <span className="font-medium">
              Ada <strong>{localUnsyncedCount} catatan lokal</strong> di perangkat ini. Unggah ke
              Cloud Firebase agar tampil di perangkat lain?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isUploadingLocalData}
                onClick={() => void handleUploadLocalDataToCloud()}
                className="min-h-[36px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                {isUploadingLocalData ? 'Mengunggah...' : 'Unggah ke Cloud'}
              </button>
              <button
                type="button"
                onClick={() => setDismissedLocalUploadBanner(true)}
                className="min-h-[36px] px-2.5 rounded-lg border border-teal-300 text-teal-900 text-xs font-semibold cursor-pointer"
              >
                Nanti
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Sync Permission / Network Error Banner */}
      {syncError ? (
        <div role="alert" className="bg-rose-50 border-b border-rose-200 px-4 py-2.5">
          <div className="max-w-7xl mx-auto text-xs sm:text-sm font-medium text-rose-900">
            {syncError}
          </div>
        </div>
      ) : null}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 pt-4 pb-24 md:py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            {activeTab === 'spots' ? (
              <SpotsView
                currentUser={currentUser}
                sessions={sessions}
                transactions={transactions}
                tariff={tariff}
                nowMs={nowMs}
                onCheckIn={handleCheckIn}
                onCheckOut={handleCheckOut}
                onMoveSpot={handleMoveSpot}
                onCancelSession={handleCancelSession}
                onDeleteSessionPermanently={handleDeleteSessionPermanently}
              />
            ) : null}

            {activeTab === 'fish' ? (
              <FishView
                currentUser={currentUser}
                sessions={sessions}
                transactions={transactions}
                tariff={tariff}
                nowMs={nowMs}
                onAddTransaction={handleAddTransaction}
                onCancelTransaction={handleCancelTransaction}
                onDeleteTransactionPermanently={handleDeleteTransactionPermanently}
              />
            ) : null}

            {activeTab === 'warung' ? (
              <WarungCashView
                currentUser={currentUser}
                transactions={transactions}
                nowMs={nowMs}
                onAddTransaction={handleAddTransaction}
                onCancelTransaction={handleCancelTransaction}
                onDeleteTransactionPermanently={handleDeleteTransactionPermanently}
              />
            ) : null}

            {activeTab === 'profit' ? (
              <ProfitView
                currentUser={currentUser}
                transactions={transactions}
                nowMs={nowMs}
                onCancelTransaction={handleCancelTransaction}
                onDeleteTransactionPermanently={handleDeleteTransactionPermanently}
              />
            ) : null}

            {activeTab === 'settings' ? (
              <SettingsView
                currentUser={currentUser}
                isCloudConnected={isCloudConnected}
                isBootstrapMaster={Boolean(cloudContext?.isBootstrapMaster)}
                cloudEmail={cloudContext?.email ?? null}
                teamOperatorUids={teamOperatorUids}
                registeredOperators={registeredOperators}
                localUnsyncedCount={localUnsyncedCount}
                isSyncingTeam={isSyncingTeam}
                isUploadingLocalData={isUploadingLocalData}
                tariff={tariff}
                nowMs={nowMs}
                onSaveTariff={handleSaveTariff}
                onSyncTeamOperators={handleSyncTeamOperators}
                onUploadLocalDataToCloud={handleUploadLocalDataToCloud}
                onReconnectCloud={() => void handleLogout()}
                onExportJsonBackup={handleExportJsonBackup}
                onImportJsonBackup={handleImportJsonBackup}
                onResetAllData={handleResetAllData}
                onLogout={() => void handleLogout()}
              />
            ) : null}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage ? (
          <motion.div
            key={toastMessage}
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-medium shadow-lg text-center"
          >
            {toastMessage}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="Navigasi bawah HP"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const Icon =
              item.id === 'spots'
                ? Grid3X3
                : item.id === 'fish'
                ? Fish
                : item.id === 'warung'
                ? Coffee
                : item.id === 'profit'
                ? BarChart3
                : Settings;

            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => handleSwitchTab(item.id)}
                className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  isActive ? 'text-teal-700' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {isActive ? (
                  <motion.span
                    layoutId="mobile-tab-indicator"
                    className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-teal-700"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                ) : null}
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </motion.button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
