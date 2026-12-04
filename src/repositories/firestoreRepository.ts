import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AppBackupData,
  CashTransaction,
  SpotSession,
  TariffSettings,
  UserAccount,
} from '../types/app';
import { DEFAULT_TARIFF } from '../utils/billing';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAP_MASTER_EMAIL,
  clampSpotNumber,
  sanitizeBoundedString,
  sanitizeCashTransactionPayload,
  sanitizeDocumentId,
  sanitizeOperatorLabel,
  sanitizeSharedUids,
  sanitizeSpotSessionPayload,
  sanitizeTariffPayload,
  sanitizeTeamAccessPayload,
} from '../utils/firestorePayload';

const TARIFF_DOC_ID = 'default';
const TEAM_ACCESS_DOC_ID = 'operators';

export interface FirestoreUserContext {
  account: UserAccount;
  isBootstrapMaster: boolean;
  email: string;
}

export interface RegisteredOperator {
  uid: string;
  displayName: string;
  role: string;
}

export async function ensureUserProfileInFirestore(
  firebaseUser: User
): Promise<FirestoreUserContext> {
  const uid = sanitizeDocumentId(firebaseUser.uid, 'uid');
  const email = (firebaseUser.email ?? '').trim().toLowerCase();
  const storedOperator =
    (typeof window !== 'undefined' ? sessionStorage.getItem('operator_username') : '') || '';
  const isBootstrapMaster =
    Boolean(firebaseUser.emailVerified) && email === BOOTSTRAP_MASTER_EMAIL;

  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'profile');
  const adminRef = doc(db, 'admins', uid);

  let firestoreRole: 'master' | 'kasir' = isBootstrapMaster ? 'master' : 'kasir';
  let firestoreDisplayName: 'Master' | 'Kasir' = isBootstrapMaster ? 'Master' : 'Kasir';

  if (!isBootstrapMaster) {
    try {
      const adminSnap = await getDoc(adminRef);
      if (adminSnap.exists()) {
        firestoreRole = 'master';
        firestoreDisplayName = 'Master';
      }
    } catch {
      // Non-admin check returns not found or denied safely
    }
  }

  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: firestoreDisplayName,
        role: firestoreRole,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = existingSnap.data() as Record<string, unknown>;
      if (data.role === 'master') {
        firestoreRole = 'master';
        firestoreDisplayName = 'Master';
      }
      await updateDoc(userRef, {
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  try {
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      await setDoc(privateRef, {
        uid,
        email: sanitizeBoundedString(firebaseUser.email ?? '', 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privateRef, {
        email: sanitizeBoundedString(firebaseUser.email ?? '', 200),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/private/profile`);
  }

  if (isBootstrapMaster) {
    try {
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid,
          role: 'master',
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
    }
  }

  // Allow verified Master to test or operate Kasir UI permissions if explicitly logged in as admin2
  const uiRole: 'master' | 'kasir' =
    firestoreRole === 'master' && storedOperator === 'admin2' ? 'kasir' : firestoreRole;
  const uiDisplayName: 'Master' | 'Kasir' = uiRole === 'master' ? 'Master' : 'Kasir';

  return {
    account: {
      id: uid,
      username: email || uid,
      displayName: uiDisplayName,
      role: uiRole,
    },
    isBootstrapMaster,
    email,
  };
}

export function subscribeTeamOperatorUids(
  onData: (uids: string[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const docRef = doc(db, 'team_access', TEAM_ACCESS_DOC_ID);
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData([]);
        return;
      }
      const data = snapshot.data();
      const raw = Array.isArray(data.operatorUids) ? data.operatorUids : [];
      const clean = raw.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
      onData(clean);
    },
    (error) => {
      onError?.(error);
      handleFirestoreError(error, OperationType.GET, `team_access/${TEAM_ACCESS_DOC_ID}`);
    }
  );
}

export function subscribeRegisteredUsers(
  onData: (users: RegisteredOperator[]) => void
): Unsubscribe {
  const colRef = collection(db, 'users');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const list: RegisteredOperator[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid ?? d.id),
          displayName: String(data.displayName ?? 'Kasir'),
          role: String(data.role ?? 'kasir'),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  );
}

export async function saveTeamOperatorsAndSyncDocs(
  masterUid: string,
  nextOperatorUids: string[],
  updatedBy: 'Master' | 'Kasir',
  sessions: SpotSession[],
  transactions: CashTransaction[],
  tariff: TariffSettings
): Promise<string[]> {
  const payload = sanitizeTeamAccessPayload(masterUid, nextOperatorUids, updatedBy);
  const teamRef = doc(db, 'team_access', TEAM_ACCESS_DOC_ID);

  try {
    const existingSnap = await getDoc(teamRef);
    if (existingSnap.exists()) {
      await updateDoc(teamRef, {
        operatorUids: payload.operatorUids,
        updatedBy: payload.updatedBy,
        updatedAt: payload.updatedAt,
        serverUpdatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(teamRef, {
        ...payload,
        serverUpdatedAt: serverTimestamp(),
      });
    }

    const CHUNK_SIZE = 350;
    for (let i = 0; i < sessions.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const s of sessions.slice(i, i + CHUNK_SIZE)) {
        const cleanId = sanitizeDocumentId(s.id, 'ses');
        batch.update(doc(db, 'spot_sessions', cleanId), {
          sharedUids: sanitizeSharedUids(masterUid, payload.operatorUids),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    for (let i = 0; i < transactions.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const tx of transactions.slice(i, i + CHUNK_SIZE)) {
        const cleanId = sanitizeDocumentId(tx.id, 'tx');
        batch.update(doc(db, 'cash_transactions', cleanId), {
          sharedUids: sanitizeSharedUids(masterUid, payload.operatorUids),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    const tariffRef = doc(db, 'tariff_settings', TARIFF_DOC_ID);
    const tariffSnap = await getDoc(tariffRef);
    if (tariffSnap.exists()) {
      await updateDoc(tariffRef, {
        sharedUids: sanitizeSharedUids(masterUid, payload.operatorUids),
        serverUpdatedAt: serverTimestamp(),
      });
    } else {
      await saveTariffSettingsInFirestore(tariff, masterUid, payload.operatorUids);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `team_access/${TEAM_ACCESS_DOC_ID}`);
  }

  return payload.operatorUids;
}

export function subscribeSpotSessions(
  uid: string,
  isBootstrapMaster: boolean,
  onData: (sessions: SpotSession[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const colRef = collection(db, 'spot_sessions');
  const q = isBootstrapMaster ? colRef : query(colRef, where('sharedUids', 'array-contains', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SpotSession[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          spotNumber: Number(data.spotNumber ?? 1),
          anglerName: String(data.anglerName ?? ''),
          note: String(data.note ?? ''),
          startedAt: String(data.startedAt ?? new Date().toISOString()),
          endedAt: data.endedAt ? String(data.endedAt) : null,
          status:
            data.status === 'completed' || data.status === 'cancelled' ? data.status : 'active',
          ticketFee: Number(data.ticketFee ?? 0),
          billedMinutes: Number(data.billedMinutes ?? 0),
          checkedInBy: String(data.checkedInBy ?? 'Kasir'),
          checkedOutBy: data.checkedOutBy ? String(data.checkedOutBy) : null,
          cancelledBy: data.cancelledBy ? String(data.cancelledBy) : null,
          cancelledAt: data.cancelledAt ? String(data.cancelledAt) : null,
          cancelReason: data.cancelReason ? String(data.cancelReason) : null,
        };
      });
      list.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
      onData(list);
    },
    (error) => {
      onError?.(error);
      handleFirestoreError(error, OperationType.LIST, 'spot_sessions');
    }
  );
}

export function subscribeCashTransactions(
  uid: string,
  isBootstrapMaster: boolean,
  onData: (transactions: CashTransaction[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const colRef = collection(db, 'cash_transactions');
  const q = isBootstrapMaster ? colRef : query(colRef, where('sharedUids', 'array-contains', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: CashTransaction[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          type: data.type === 'expense' ? 'expense' : 'income',
          category: data.category ?? 'other',
          amount: Number(data.amount ?? 0),
          weightKg: typeof data.weightKg === 'number' ? data.weightKg : null,
          fishCount: typeof data.fishCount === 'number' ? data.fishCount : null,
          description: String(data.description ?? ''),
          spotNumber: typeof data.spotNumber === 'number' ? data.spotNumber : null,
          sessionId: data.sessionId ? String(data.sessionId) : null,
          status: data.status === 'cancelled' ? 'cancelled' : 'active',
          createdAt: String(data.createdAt ?? new Date().toISOString()),
          recordedBy: String(data.recordedBy ?? 'Kasir'),
          cancelledBy: data.cancelledBy ? String(data.cancelledBy) : null,
          cancelledAt: data.cancelledAt ? String(data.cancelledAt) : null,
          cancelReason: data.cancelReason ? String(data.cancelReason) : null,
        };
      });
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(list);
    },
    (error) => {
      onError?.(error);
      handleFirestoreError(error, OperationType.LIST, 'cash_transactions');
    }
  );
}

export function subscribeTariffSettings(
  uid: string,
  isBootstrapMaster: boolean,
  onData: (tariff: TariffSettings) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const colRef = collection(db, 'tariff_settings');
  const q = isBootstrapMaster ? colRef : query(colRef, where('sharedUids', 'array-contains', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const docSnap = snapshot.docs.find((d) => d.id === TARIFF_DOC_ID) ?? snapshot.docs[0];
      if (!docSnap) {
        onData({ ...DEFAULT_TARIFF });
        return;
      }
      const data = docSnap.data();
      onData({
        hourlyRate:
          typeof data.hourlyRate === 'number' ? data.hourlyRate : DEFAULT_TARIFF.hourlyRate,
        minimumMinutes:
          typeof data.minimumMinutes === 'number'
            ? data.minimumMinutes
            : DEFAULT_TARIFF.minimumMinutes,
        roundingIntervalMinutes:
          typeof data.roundingIntervalMinutes === 'number'
            ? data.roundingIntervalMinutes
            : DEFAULT_TARIFF.roundingIntervalMinutes,
        fishPricePerKg:
          typeof data.fishPricePerKg === 'number'
            ? data.fishPricePerKg
            : DEFAULT_TARIFF.fishPricePerKg,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : DEFAULT_TARIFF.updatedBy,
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : DEFAULT_TARIFF.updatedAt,
      });
    },
    (error) => {
      onError?.(error);
      handleFirestoreError(error, OperationType.LIST, 'tariff_settings');
    }
  );
}

export async function createSpotSessionInFirestore(
  session: SpotSession,
  ownerUid: string,
  sharedUids: string[] = []
): Promise<void> {
  const payload = sanitizeSpotSessionPayload(session, ownerUid, sharedUids);
  const path = `spot_sessions/${payload.id}`;
  try {
    await setDoc(doc(db, 'spot_sessions', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function checkOutSpotSessionInFirestore(
  sessionId: string,
  endedAt: string,
  ticketFee: number,
  billedMinutes: number,
  checkedOutBy: 'Master' | 'Kasir',
  ticketTx: CashTransaction,
  ownerUid: string,
  sharedUids: string[] = []
): Promise<void> {
  const cleanSessionId = sanitizeDocumentId(sessionId, 'ses');
  const txPayload = sanitizeCashTransactionPayload(
    { ...ticketTx, sessionId: cleanSessionId },
    ownerUid,
    sharedUids,
    new Set([cleanSessionId])
  );

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'spot_sessions', cleanSessionId), {
      status: 'completed',
      endedAt: sanitizeBoundedString(endedAt, BLUEPRINT_LIMITS.maxTimestampStrLength),
      ticketFee: Math.max(0, Math.round(ticketFee)),
      billedMinutes: Math.max(0, Math.round(billedMinutes)),
      checkedOutBy: sanitizeOperatorLabel(checkedOutBy),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'cash_transactions', txPayload.id), {
      ...txPayload,
      serverCreatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `spot_sessions/${cleanSessionId}`);
  }
}

export async function moveSpotSessionInFirestore(
  sessionId: string,
  targetSpotNumber: number
): Promise<void> {
  const cleanId = sanitizeDocumentId(sessionId, 'ses');
  try {
    await updateDoc(doc(db, 'spot_sessions', cleanId), {
      spotNumber: clampSpotNumber(targetSpotNumber),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `spot_sessions/${cleanId}`);
  }
}

export async function cancelSpotSessionInFirestore(
  sessionId: string,
  cancelledBy: 'Master' | 'Kasir',
  cancelledAt: string,
  cancelReason: string
): Promise<void> {
  const cleanId = sanitizeDocumentId(sessionId, 'ses');
  try {
    await updateDoc(doc(db, 'spot_sessions', cleanId), {
      status: 'cancelled',
      cancelledBy: sanitizeOperatorLabel(cancelledBy),
      cancelledAt: sanitizeBoundedString(cancelledAt, BLUEPRINT_LIMITS.maxTimestampStrLength),
      cancelReason: sanitizeBoundedString(cancelReason, BLUEPRINT_LIMITS.maxCancelReasonLength),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `spot_sessions/${cleanId}`);
  }
}

export async function deleteSpotSessionFromFirestore(sessionId: string): Promise<void> {
  const cleanId = sanitizeDocumentId(sessionId, 'ses');
  try {
    await deleteDoc(doc(db, 'spot_sessions', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `spot_sessions/${cleanId}`);
  }
}

export async function createCashTransactionInFirestore(
  tx: CashTransaction,
  ownerUid: string,
  sharedUids: string[] = []
): Promise<void> {
  const payload = sanitizeCashTransactionPayload(tx, ownerUid, sharedUids);
  try {
    await setDoc(doc(db, 'cash_transactions', payload.id), {
      ...payload,
      serverCreatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cash_transactions/${payload.id}`);
  }
}

export async function cancelCashTransactionInFirestore(
  transactionId: string,
  cancelledBy: 'Master' | 'Kasir',
  cancelledAt: string,
  cancelReason: string
): Promise<void> {
  const cleanId = sanitizeDocumentId(transactionId, 'tx');
  try {
    await updateDoc(doc(db, 'cash_transactions', cleanId), {
      status: 'cancelled',
      cancelledBy: sanitizeOperatorLabel(cancelledBy),
      cancelledAt: sanitizeBoundedString(cancelledAt, BLUEPRINT_LIMITS.maxTimestampStrLength),
      cancelReason: sanitizeBoundedString(cancelReason, BLUEPRINT_LIMITS.maxCancelReasonLength),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cash_transactions/${cleanId}`);
  }
}

export async function deleteCashTransactionFromFirestore(transactionId: string): Promise<void> {
  const cleanId = sanitizeDocumentId(transactionId, 'tx');
  try {
    await deleteDoc(doc(db, 'cash_transactions', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cash_transactions/${cleanId}`);
  }
}

export async function saveTariffSettingsInFirestore(
  tariff: TariffSettings,
  ownerUid: string,
  sharedUids: string[] = []
): Promise<void> {
  const payload = sanitizeTariffPayload(tariff, ownerUid, sharedUids);
  const tariffRef = doc(db, 'tariff_settings', TARIFF_DOC_ID);
  try {
    const existingSnap = await getDoc(tariffRef);
    if (existingSnap.exists()) {
      await updateDoc(tariffRef, {
        hourlyRate: payload.hourlyRate,
        minimumMinutes: payload.minimumMinutes,
        roundingIntervalMinutes: payload.roundingIntervalMinutes,
        fishPricePerKg: payload.fishPricePerKg,
        updatedBy: payload.updatedBy,
        updatedAt: payload.updatedAt,
        sharedUids: payload.sharedUids,
        serverUpdatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(tariffRef, {
        ...payload,
        serverUpdatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tariff_settings/${TARIFF_DOC_ID}`);
  }
}

export async function importBackupToFirestore(
  backup: AppBackupData,
  ownerUid: string,
  sharedUids: string[] = [],
  includeTariff = true
): Promise<void> {
  const cleanOwnerUid = sanitizeDocumentId(ownerUid, 'uid');
  const sessionPayloads = backup.sessions.map((s) =>
    sanitizeSpotSessionPayload(s, cleanOwnerUid, sharedUids)
  );
  const sessionIdSet = new Set(sessionPayloads.map((s) => s.id));
  const txPayloads = backup.transactions.map((tx) =>
    sanitizeCashTransactionPayload(tx, cleanOwnerUid, sharedUids, sessionIdSet)
  );

  // Commit in chunks under Firestore's 500-op batch limit
  const CHUNK_SIZE = 350;
  try {
    for (let i = 0; i < sessionPayloads.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const s of sessionPayloads.slice(i, i + CHUNK_SIZE)) {
        batch.set(doc(db, 'spot_sessions', s.id), {
          ...s,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    for (let i = 0; i < txPayloads.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const tx of txPayloads.slice(i, i + CHUNK_SIZE)) {
        batch.set(doc(db, 'cash_transactions', tx.id), {
          ...tx,
          serverCreatedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    if (includeTariff) {
      await saveTariffSettingsInFirestore(backup.tariff, cleanOwnerUid, sharedUids);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'backup_import');
  }
}

export async function clearAllDataInFirestore(
  sessions: SpotSession[],
  transactions: CashTransaction[],
  ownerUid: string,
  sharedUids: string[] = []
): Promise<void> {
  const CHUNK_SIZE = 350;
  try {
    for (let i = 0; i < transactions.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const tx of transactions.slice(i, i + CHUNK_SIZE)) {
        batch.delete(doc(db, 'cash_transactions', sanitizeDocumentId(tx.id, 'tx')));
      }
      await batch.commit();
    }

    for (let i = 0; i < sessions.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const s of sessions.slice(i, i + CHUNK_SIZE)) {
        batch.delete(doc(db, 'spot_sessions', sanitizeDocumentId(s.id, 'ses')));
      }
      await batch.commit();
    }

    await saveTariffSettingsInFirestore({ ...DEFAULT_TARIFF }, ownerUid, sharedUids);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'clear_all_data');
  }
}
