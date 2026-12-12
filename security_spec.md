# LeadSense Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every `UserProfile`, `Lead`, and `LeadActivity` document belongs to a single verified Firebase Auth user (`request.auth.uid`) and is unreadable and unwritable by any other user.
2. **Verified Email Gate**: All reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `ownerId`, `uid`, `leadId`, and `createdAt` cannot be modified after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Master Gate on Subcollections**: Creating or reading `/leads/{leadId}/activities/{activityId}` checks parent `/leads/{leadId}` ownership via `get(...)` and verifies `leadId` matches the path parameter.
5. **Strict Schema & Bounds**: Unknown keys ("ghost fields") are rejected with `hasOnly()`; strings, integers, enums, and arrays (`topReasons.size() <= 3`) are bounded to prevent resource exhaustion.
6. **Terminal Stage Protection**: Once a lead reaches `enrolled` or `lost`, updates cannot mutate contact/score fields directly without an explicit stage-reopen action (`updateReopen`), preventing accidental overwrites of closed outcomes.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read**: `GET /leads/lead_1` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Cross-Tenant List**: `LIST /leads` querying another user's `ownerId` -> `PERMISSION_DENIED`.
3. **Cross-Tenant Get**: `GET /leads/lead_of_user_b` by User A -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: `CREATE /leads/l1` by User A with `ownerId: "user_b"` -> `PERMISSION_DENIED`.
5. **Unverified Email Spoof**: `CREATE /leads/l1` with `email_verified: false` -> `PERMISSION_DENIED`.
6. **Ghost Field Injection**: `CREATE /leads/l1` including `"isAdmin": true` -> `PERMISSION_DENIED`.
7. **Shadow Update**: `UPDATE /leads/l1` changing `"ownerId"` or injecting `"extraFlag": 1` -> `PERMISSION_DENIED`.
8. **Backdated Timestamp Poisoning**: `CREATE /leads/l1` with client-forged `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
9. **Path ID Poisoning**: `CREATE /leads/<1500-char-invalid-id>` -> `PERMISSION_DENIED`.
10. **Score / Array Overflow**: `CREATE /leads/l1` with `score: 999` or `topReasons` of length 10 -> `PERMISSION_DENIED`.
11. **Orphaned Activity Injection**: `CREATE /leads/user_b_lead/activities/a1` by User A -> `PERMISSION_DENIED`.
12. **Terminal State Mutation**: `UPDATE /leads/l1` modifying `notes` or `score` when `existing().stage == 'enrolled'` without reopening -> `PERMISSION_DENIED`.
