import type {
  CashTransaction,
  FishingEvent,
  SpotSession,
  TariffSettings,
  TransactionCategory,
} from '../types/app';
import { DEFAULT_TARIFF } from './billing';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  maxIdLength: 128,
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  maxAnglerNameLength: 100,
  maxNoteLength: 200,
  maxDescriptionLength: 240,
  maxCancelReasonLength: 200,
  maxTimestampStrLength: 40,
  maxSharedUids: 10,
  maxEventNameLength: 100,
  maxEventNoteLength: 200,
  maxEventParticipants: 100,
  minSpotNumber: 1,
  maxSpotNumber: 100,
} as const;

export const BOOTSTRAP_MASTER_EMAIL = 'nglaraskamulyan@gmail.com';

const VALID_CATEGORIES: TransactionCategory[] = [
  'ticket',
  'tiket_event',
  'jual_ikan',
  'modal_ikan',
  'warung',
  'modal_warung',
  'umpan_pakan',
  'operational',
  'other',
];

export function sanitizeDocumentId(rawId: string, fallbackPrefix = 'rec'): string {
  const cleaned = rawId.trim().replace(/[^a-zA-Z0-9_\-]/g, '_');
  const sliced = cleaned.slice(0, BLUEPRINT_LIMITS.maxIdLength);
  if (sliced.length >= 1 && BLUEPRINT_LIMITS.idPattern.test(sliced)) {
    return sliced;
  }
  return `${fallbackPrefix}_${Date.now()}`;
}

export function sanitizeBoundedString(raw: string | null | undefined, maxLength: number): string {
  return (raw ?? '').trim().slice(0, maxLength);
}

export function sanitizeOperatorLabel(label: string | null | undefined): 'Master' | 'Kasir' {
  return label === 'Master' ? 'Master' : 'Kasir';
}

export function sanitizeSharedUids(ownerUid: string, extraUids: string[] = []): string[] {
  const unique = new Set<string>();
  const cleanOwner = sanitizeDocumentId(ownerUid, 'uid');
  unique.add(cleanOwner);
  for (const uid of extraUids) {
    if (unique.size >= BLUEPRINT_LIMITS.maxSharedUids) break;
    const trimmed = uid.trim();
    if (
      trimmed.length >= 1 &&
      trimmed.length <= BLUEPRINT_LIMITS.maxIdLength &&
      BLUEPRINT_LIMITS.idPattern.test(trimmed)
    ) {
      unique.add(trimmed);
    }
  }
  return Array.from(unique);
}

export function clampSpotNumber(spotNumber: number): number {
  const rounded = Math.round(spotNumber);
  if (!Number.isFinite(rounded)) return BLUEPRINT_LIMITS.minSpotNumber;
  return Math.min(
    BLUEPRINT_LIMITS.maxSpotNumber,
    Math.max(BLUEPRINT_LIMITS.minSpotNumber, rounded)
  );
}

export function sanitizeSpotSessionPayload(
  session: SpotSession,
  ownerUid: string,
  sharedUids: string[] = []
) {
  return {
    id: sanitizeDocumentId(session.id, 'ses'),
    ownerUid: sanitizeDocumentId(ownerUid, 'uid'),
    sharedUids: sanitizeSharedUids(ownerUid, sharedUids),
    spotNumber: clampSpotNumber(session.spotNumber),
    anglerName: sanitizeBoundedString(session.anglerName, BLUEPRINT_LIMITS.maxAnglerNameLength),
    note: sanitizeBoundedString(session.note, BLUEPRINT_LIMITS.maxNoteLength),
    startedAt: sanitizeBoundedString(
      session.startedAt || new Date().toISOString(),
      BLUEPRINT_LIMITS.maxTimestampStrLength
    ),
    endedAt: session.endedAt
      ? sanitizeBoundedString(session.endedAt, BLUEPRINT_LIMITS.maxTimestampStrLength)
      : null,
    status:
      session.status === 'completed' || session.status === 'cancelled'
        ? session.status
        : ('active' as const),
    ticketFee: Math.max(0, Math.round(Number(session.ticketFee) || 0)),
    billedMinutes: Math.max(0, Math.round(Number(session.billedMinutes) || 0)),
    checkedInBy: sanitizeOperatorLabel(session.checkedInBy),
    checkedOutBy: session.checkedOutBy ? sanitizeOperatorLabel(session.checkedOutBy) : null,
    cancelledBy: session.cancelledBy ? sanitizeOperatorLabel(session.cancelledBy) : null,
    cancelledAt: session.cancelledAt
      ? sanitizeBoundedString(session.cancelledAt, BLUEPRINT_LIMITS.maxTimestampStrLength)
      : null,
    cancelReason: session.cancelReason
      ? sanitizeBoundedString(session.cancelReason, BLUEPRINT_LIMITS.maxCancelReasonLength)
      : null,
  };
}

export function sanitizeCashTransactionPayload(
  tx: CashTransaction,
  ownerUid: string,
  sharedUids: string[] = [],
  existingSessionIds?: Set<string>
) {
  const category: TransactionCategory = VALID_CATEGORIES.includes(tx.category)
    ? tx.category
    : 'other';

  const rawSessionId = tx.sessionId ? sanitizeDocumentId(tx.sessionId, 'ses') : null;
  const sessionId =
    rawSessionId && (!existingSessionIds || existingSessionIds.has(rawSessionId))
      ? rawSessionId
      : null;

  const weightKg =
    typeof tx.weightKg === 'number' && Number.isFinite(tx.weightKg) && tx.weightKg > 0
      ? Number(tx.weightKg)
      : null;

  const fishCount =
    typeof tx.fishCount === 'number' && Number.isFinite(tx.fishCount) && tx.fishCount > 0
      ? Math.max(1, Math.round(tx.fishCount))
      : null;

  return {
    id: sanitizeDocumentId(tx.id, 'tx'),
    ownerUid: sanitizeDocumentId(ownerUid, 'uid'),
    sharedUids: sanitizeSharedUids(ownerUid, sharedUids),
    type: tx.type === 'expense' ? ('expense' as const) : ('income' as const),
    category,
    amount: Math.max(0, Math.round(Number(tx.amount) || 0)),
    weightKg,
    fishCount,
    description: sanitizeBoundedString(tx.description, BLUEPRINT_LIMITS.maxDescriptionLength),
    spotNumber:
      typeof tx.spotNumber === 'number' && Number.isFinite(tx.spotNumber)
        ? clampSpotNumber(tx.spotNumber)
        : null,
    sessionId,
    status: tx.status === 'cancelled' ? ('cancelled' as const) : ('active' as const),
    createdAt: sanitizeBoundedString(
      tx.createdAt || new Date().toISOString(),
      BLUEPRINT_LIMITS.maxTimestampStrLength
    ),
    recordedBy: sanitizeOperatorLabel(tx.recordedBy),
    cancelledBy: tx.cancelledBy ? sanitizeOperatorLabel(tx.cancelledBy) : null,
    cancelledAt: tx.cancelledAt
      ? sanitizeBoundedString(tx.cancelledAt, BLUEPRINT_LIMITS.maxTimestampStrLength)
      : null,
    cancelReason: tx.cancelReason
      ? sanitizeBoundedString(tx.cancelReason, BLUEPRINT_LIMITS.maxCancelReasonLength)
      : null,
  };
}

export function sanitizeTariffPayload(
  tariff: TariffSettings,
  ownerUid: string,
  sharedUids: string[] = []
) {
  const rawMin = Number(tariff.minimumMinutes);
  const rawRound = Number(tariff.roundingIntervalMinutes);
  return {
    ownerUid: sanitizeDocumentId(ownerUid, 'uid'),
    sharedUids: sanitizeSharedUids(ownerUid, sharedUids),
    dailyTicketPrice: Math.max(
      0,
      Math.round(Number(tariff.dailyTicketPrice ?? DEFAULT_TARIFF.dailyTicketPrice) || 0)
    ),
    hourlyRate: Math.max(0, Math.round(Number(tariff.hourlyRate) || 0)),
    minimumMinutes: Math.max(1, Number.isFinite(rawMin) ? Math.round(rawMin) : 60),
    roundingIntervalMinutes: Math.max(1, Number.isFinite(rawRound) ? Math.round(rawRound) : 30),
    fishPricePerKg: Math.max(
      0,
      Math.round(Number(tariff.fishPricePerKg ?? DEFAULT_TARIFF.fishPricePerKg) || 0)
    ),
    updatedBy: sanitizeOperatorLabel(tariff.updatedBy),
    updatedAt: sanitizeBoundedString(
      tariff.updatedAt || new Date().toISOString(),
      BLUEPRINT_LIMITS.maxTimestampStrLength
    ),
  };
}

export function sanitizeFishingEventPayload(
  event: FishingEvent,
  ownerUid: string,
  sharedUids: string[] = []
) {
  const participants = Array.isArray(event.participants)
    ? event.participants.slice(0, BLUEPRINT_LIMITS.maxEventParticipants).map((participant) => ({
        sessionId: sanitizeDocumentId(participant.sessionId, 'ses'),
        spotNumber: clampSpotNumber(participant.spotNumber),
        anglerName: sanitizeBoundedString(
          participant.anglerName,
          BLUEPRINT_LIMITS.maxAnglerNameLength
        ),
        ticketTransactionId: participant.ticketTransactionId
          ? sanitizeDocumentId(participant.ticketTransactionId, 'tx')
          : '',
        eventTransactionId: participant.eventTransactionId
          ? sanitizeDocumentId(participant.eventTransactionId, 'tx')
          : '',
        amount: Math.max(0, Math.round(Number(participant.amount) || 0)),
      }))
    : [];

  return {
    id: sanitizeDocumentId(event.id, 'evt'),
    ownerUid: sanitizeDocumentId(ownerUid, 'uid'),
    sharedUids: sanitizeSharedUids(ownerUid, sharedUids),
    name: sanitizeBoundedString(event.name, BLUEPRINT_LIMITS.maxEventNameLength),
    eventDate: sanitizeBoundedString(event.eventDate, 10),
    ticketPrice: Math.max(0, Math.round(Number(event.ticketPrice) || 0)),
    note: sanitizeBoundedString(event.note, BLUEPRINT_LIMITS.maxEventNoteLength),
    status: event.status === 'cancelled' ? ('cancelled' as const) : ('active' as const),
    participants,
    createdAt: sanitizeBoundedString(
      event.createdAt || new Date().toISOString(),
      BLUEPRINT_LIMITS.maxTimestampStrLength
    ),
    createdBy: sanitizeOperatorLabel(event.createdBy),
    cancelledBy: event.cancelledBy ? sanitizeOperatorLabel(event.cancelledBy) : null,
    cancelledAt: event.cancelledAt
      ? sanitizeBoundedString(event.cancelledAt, BLUEPRINT_LIMITS.maxTimestampStrLength)
      : null,
    cancelReason: event.cancelReason
      ? sanitizeBoundedString(event.cancelReason, BLUEPRINT_LIMITS.maxCancelReasonLength)
      : null,
  };
}

export function sanitizeTeamAccessPayload(
  ownerUid: string,
  operatorUids: string[],
  updatedBy: string,
  updatedAt?: string
) {
  return {
    ownerUid: sanitizeDocumentId(ownerUid, 'uid'),
    operatorUids: sanitizeSharedUids(ownerUid, operatorUids),
    updatedBy: sanitizeOperatorLabel(updatedBy),
    updatedAt: sanitizeBoundedString(
      updatedAt || new Date().toISOString(),
      BLUEPRINT_LIMITS.maxTimestampStrLength
    ),
  };
}
