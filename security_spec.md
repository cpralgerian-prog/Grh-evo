# Security Specification — Algérie Poste Remote Multi-Wilaya System

## 1. Data Invariants
1. **Default-deny baseline**: Every path outside explicit `match` blocks is denied (`allow read, write: if false`).
2. **HR Director authority**: The bootstrapped verified email `cpralgerian@gmail.com` (`email_verified == true`) or any UID present in `/admins/{uid}` has full read/write permissions across all 58 wilayas.
3. **Zero self-assigned privilege**: No authenticated user can create or modify `/admins/{uid}`, `/wilayaConfigs/{wilayaCode}`, `/appSettings/permissions`, or assign themselves `role: 'hr_director'`.
4. **Verified wilaya claiming & instant revocation**: A user may only claim `/userRoles/{uid}` with `role: 'upw_director'` when `/wilayaConfigs/{wilayaCode}` has `active == true` AND `assignedEmail == request.auth.token.email.lower()`. Every subsequent wilaya read/write re-checks `wilayaConfigs/{wilayaCode}.active == true` and matching email, ensuring immediate revocation when deactivated by the HR Director.
5. **Wilaya data isolation**: A UPW director can only list/read/write employees, evaluations, enrollments, and dispatches belonging to their assigned `wilayaCode` (for dispatches, `involvedWilayas` must contain their `wilayaCode` and have size `1..2`).
6. **Temporal & structural integrity**: Every string field enforces `.size()` limits, every ID path variable enforces `isValidId()`, creation rejects shadow fields (`hasAll` + `hasOnly`), and server timestamps (`request.time`) are required on `createdAt`/`updatedAt`/`claimedAt`.
7. **Append-only audit log**: Users can only create audit log entries whose `actorUid == request.auth.uid`; only HR Director can list, read, or delete audit logs.
8. **Terminal state locking on dispatches**: Once a dispatch reaches `'مؤكدة التسليم'`, only the HR Director may modify or reopen it.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Admin Spoof**: `token.email = "cpralgerian@gmail.com", email_verified = false` reading `/wilayaConfigs/16` -> DENIED.
2. **Self-Admin Promotion**: Non-admin creates `/admins/{uid}` -> DENIED.
3. **Unauthorized Wilaya Claim**: User whose email is not in `wilayaConfigs/31.assignedEmail` creates `/userRoles/{uid}` for wilaya `31` -> DENIED.
4. **Deactivated Wilaya Read**: Claimed director of wilaya `16` reads `/employees` when `wilayaConfigs/16.active == false` -> DENIED.
5. **Cross-Wilaya Read/List**: Wilaya `16` director lists `/employees` without `where('wilayaCode', '==', '16')` -> DENIED.
6. **Cross-Wilaya Employee Create**: Wilaya `16` director creates employee with `wilayaCode: '31'` -> DENIED.
7. **Shadow Field Injection**: Creating `/employees/emp-x` with extra field `isAdmin: true` -> DENIED.
8. **ID Poisoning**: Creating `/employees/` with 200-char ID or invalid characters (`../`) -> DENIED.
9. **Value Poisoning on Update**: Updating dispatch `status` with boolean or >40 char string -> DENIED.
10. **Terminal State Bypass**: Wilaya director updating a dispatch already marked `'مؤكدة التسليم'` back to `'قيد الإرسال'` -> DENIED.
11. **Spoofed Audit Actor**: Creating `/auditLogs/l1` with `actorUid` set to another user's UID -> DENIED.
12. **Client Timestamp Forgery**: Creating `/dispatches/d1` with `updatedAt` in the past instead of `request.time` -> DENIED.
