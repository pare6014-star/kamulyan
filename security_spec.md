# Security Specification & Threat Model — Tirta Kamulyan

## 1. Data Invariants
1. **Identity Integrity**: Every document created in `spot_sessions`, `cash_transactions`, `events`, or `tariff_settings` must record `ownerUid == request.auth.uid`, and `ownerUid` and `createdAt`/`serverCreatedAt` are immutable after creation.
2. **Verified Users Only**: All read and write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Privilege Separation (Master vs Kasir)**:
   - Self-registration in `/users/{userId}` can only create `role: 'kasir'` (unless verified Master bootstraps `/admins/{uid}`).
   - `Kasir` cannot write to `/admins/{userId}` or `/tariff_settings/{settingId}`, and cannot permanently `delete` `spot_sessions`, `cash_transactions`, or `events`.
   - `Kasir` can create and update `events` (create event, add/remove participants, cancel) but cannot permanently delete them.
   - `Kasir` can only update active `spot_sessions` (checkout, move spot, cancel) or active `cash_transactions` (cancel) with strict `affectedKeys().hasOnly(...)` action allowlists.
4. **Terminal State Locking**: Once a `spot_sessions` document is `completed` or `cancelled`, or a `cash_transactions` document is `cancelled`, non-Master operators cannot mutate it again.
5. **Relational & Temporal Integrity**:
   - Ticket and event `cash_transactions` referencing `sessionId` must reference an existing or atomically written `spot_sessions/{sessionId}`.
   - Event participants must reference valid session and transaction IDs, and each event transaction carries category `tiket_event`.
   - Server timestamps (`createdAt`, `updatedAt`, `serverCreatedAt`, `serverUpdatedAt`) must equal `request.time`.
6. **PII Isolation & Query Boundaries**:
   - Email addresses reside exclusively in `/users/{userId}/private/{docId}` readable/writable only by owner or Master.
   - `allow list` never performs `get()`/`exists()` lookups and enforces `resource.data.ownerUid == request.auth.uid || request.auth.uid in resource.data.sharedUids || isBootstrapAdmin()`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Read or write `/spot_sessions/ses_1` with `auth: null`.
2. **Unverified Email Write**: Write `/cash_transactions/tx_1` with `email_verified: false`.
3. **Self-Privilege Escalation on Create**: Create `/users/attacker` with `role: 'master'`.
4. **Role Escalation on Update**: Update `/users/kasir1` changing `role` from `'kasir'` to `'master'`.
5. **Admin Spoof Write**: Kasir attempts to create `/admins/kasir1` with `role: 'master'`.
6. **Shadow / Ghost Field Injection**: Create `/cash_transactions/tx_shadow` including unexpected field `isApproved: true`.
7. **ID Poisoning / Oversized String**: Create `/spot_sessions/bad!id` or `anglerName` > 100 chars.
8. **Type Poisoning on Whitelisted Update**: Update `/spot_sessions/ses_1` setting `ticketFee: "free"` (string instead of number).
9. **Terminal State Bypass**: Kasir attempts to revert a `cancelled` `cash_transactions` doc back to `status: 'active'`.
10. **Unauthorized Permanent Delete**: Kasir attempts `delete` on `/cash_transactions/tx_1`.
11. **PII Blanket Read**: Non-owner authenticated Kasir reads `/users/otherUid/private/profile`.
12. **Blanket List Query / Orphaned Ticket**: Unowned user lists `cash_transactions`, or creates a `ticket` transaction referencing a non-existent `sessionId: "missing_ses"`.
