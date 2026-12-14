import test from 'node:test';
import assert from 'node:assert/strict';
import type { FishingEvent } from '../types/app';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAP_MASTER_EMAIL,
  clampSpotNumber,
  sanitizeCashTransactionPayload,
  sanitizeDocumentId,
  sanitizeFishingEventPayload,
  sanitizeSpotSessionPayload,
  sanitizeTariffPayload,
  sanitizeTeamAccessPayload,
} from './firestorePayload';

test('BOOTSTRAP_MASTER_EMAIL matches owner account', () => {
  assert.equal(BOOTSTRAP_MASTER_EMAIL, 'nglaraskamulyan@gmail.com');
});

test('sanitizeDocumentId strips disallowed chars and enforces max length', () => {
  assert.equal(sanitizeDocumentId('ses_abc-123!@#'), 'ses_abc-123___');
  assert.equal(sanitizeDocumentId('   ', 'tx').startsWith('tx_'), true);
  assert.equal(
    sanitizeDocumentId('a'.repeat(200)).length,
    BLUEPRINT_LIMITS.maxIdLength
  );
});

test('clampSpotNumber bounds spot numbers between 1 and 100', () => {
  assert.equal(clampSpotNumber(0), 1);
  assert.equal(clampSpotNumber(150), 100);
  assert.equal(clampSpotNumber(42.6), 43);
});

test('sanitizeSpotSessionPayload enforces lengths, integers, and operator labels', () => {
  const sanitized = sanitizeSpotSessionPayload(
    {
      id: 'ses_1',
      spotNumber: 120,
      anglerName: 'Budi '.repeat(40),
      note: 'Catatan panjang '.repeat(30),
      startedAt: '2026-12-03T08:00:00.000Z',
      endedAt: null,
      status: 'active',
      ticketFee: 15000.4,
      billedMinutes: 60.2,
      checkedInBy: 'Master',
      checkedOutBy: null,
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
    'uid_master'
  );

  assert.equal(sanitized.spotNumber, 100);
  assert.equal(sanitized.anglerName.length, BLUEPRINT_LIMITS.maxAnglerNameLength);
  assert.equal(sanitized.note.length, BLUEPRINT_LIMITS.maxNoteLength);
  assert.equal(sanitized.ticketFee, 15000);
  assert.equal(sanitized.billedMinutes, 60);
  assert.deepEqual(sanitized.sharedUids, ['uid_master']);
});

test('sanitizeCashTransactionPayload strips orphaned sessionId and rounds fishCount', () => {
  const knownSessions = new Set(['ses_exists']);
  const sanitized = sanitizeCashTransactionPayload(
    {
      id: 'tx_1',
      type: 'expense',
      category: 'modal_ikan',
      amount: 125000,
      weightKg: null,
      fishCount: 49.7,
      description: 'Modal Beli Ikan (50 ekor)',
      spotNumber: null,
      sessionId: 'ses_missing',
      status: 'active',
      createdAt: '2026-12-03T08:00:00.000Z',
      recordedBy: 'Kasir',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    },
    'uid_kasir',
    [],
    knownSessions
  );

  assert.equal(sanitized.sessionId, null);
  assert.equal(sanitized.fishCount, 50);
  assert.equal(sanitized.recordedBy, 'Kasir');
});

test('sanitizeTariffPayload enforces minimum bounds', () => {
  const sanitized = sanitizeTariffPayload(
    {
      dailyTicketPrice: -1000,
      hourlyRate: -500,
      minimumMinutes: 0,
      roundingIntervalMinutes: 0,
      fishPricePerKg: -100,
      updatedBy: 'Master',
      updatedAt: '2026-12-03T08:00:00.000Z',
    },
    'uid_master'
  );

  assert.equal(sanitized.dailyTicketPrice, 0);
  assert.equal(sanitized.hourlyRate, 0);
  assert.equal(sanitized.minimumMinutes, 1);
  assert.equal(sanitized.roundingIntervalMinutes, 1);
  assert.equal(sanitized.fishPricePerKg, 0);
});

test('sanitizeTeamAccessPayload deduplicates and bounds operatorUids', () => {
  const sanitized = sanitizeTeamAccessPayload(
    'uid_master',
    ['uid_kasir_1', 'uid_master', 'uid_kasir_2', 'invalid id!'],
    'Master'
  );

  assert.equal(sanitized.ownerUid, 'uid_master');
  assert.deepEqual(sanitized.operatorUids, ['uid_master', 'uid_kasir_1', 'uid_kasir_2']);
  assert.equal(sanitized.updatedBy, 'Master');
});

test('sanitizeFishingEventPayload bounds participants and normalizes amounts', () => {
  const participants = Array.from({ length: 105 }, (_, index) => ({
    sessionId: `ses_${index}!`,
    spotNumber: 150,
    anglerName: 'Pemancing '.repeat(30),
    ticketTransactionId: `tx_${index}`,
    eventTransactionId: `tx_evt_${index}`,
    amount: -500,
  }));

  const sanitized = sanitizeFishingEventPayload(
    {
      id: 'evt_1',
      name: 'Lomba Mancing',
      eventDate: '2026-12-03',
      ticketPrice: 25000,
      note: '',
      status: 'active',
      participants,
      createdAt: '2026-12-03T08:00:00.000Z',
      createdBy: 'Kasir',
      cancelledBy: null,
      cancelledAt: null,
      cancelReason: null,
    } as FishingEvent,
    'uid_master',
    ['uid_master', 'uid_kasir']
  );

  assert.equal(sanitized.participants.length, BLUEPRINT_LIMITS.maxEventParticipants);
  assert.equal(sanitized.participants[0].sessionId, 'ses_0_');
  assert.equal(sanitized.participants[0].spotNumber, 100);
  assert.equal(sanitized.participants[0].amount, 0);
  assert.equal(sanitized.ticketPrice, 25000);
  assert.equal(sanitized.status, 'active');
  assert.equal(sanitized.sharedUids.includes('uid_master'), true);
  assert.equal(sanitized.sharedUids.includes('uid_kasir'), true);
  assert.equal(sanitized.cancelledBy, null);
});
