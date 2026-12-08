# Security Specification — Patinho Voador Club Unit Leaderboard

## 1. Data Invariants
1. **Strict Ownership (`entryId == request.auth.uid`)**: Each player owns exactly one document at `/leaderboard/{entryId}` where `entryId == request.auth.uid` and `data.uid == request.auth.uid`. No user may create, modify, or delete another player's entry.
2. **Verified Authentication Required**: Every read requires `request.auth != null`. Every write (`create`, `update`, `delete`) requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Zero PII Isolation**: `/leaderboard/{entryId}` strictly forbids personal fields (`email`, `phone`, `address`, `photoURL`) via `keys().hasOnly(...)`. Only public game fields exist.
4. **Unit Allowlist**: `unit` MUST be strictly one of the 6 club units or Diretoria: `Leões`, `Linces`, `Leopardos`, `Harpias`, `Águias`, `Panteras`, `Diretoria`.
5. **Bounded Numeric & String Values**: `playerName` is 2–32 chars; `bestScore` is an integer in `[0, 100000]`; `completedLevelsCount` is an integer in `[0, 10]`; `specialtiesCount` is an integer in `[0, 8]`; `excellenceUnlocked` is boolean.
6. **Immutability & Monotonicity**: `uid`, `visibility` (`'public'`), and `createdAt` cannot change after creation. `bestScore`, `completedLevelsCount`, and `specialtiesCount` cannot be regressed below existing values on update.
7. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
8. **Secure List Queries**: `allow list` explicitly checks `existing().visibility == 'public'` (no blanket reads).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: `auth = null` attempting to create `/leaderboard/user1` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: `auth = { uid: 'user1', token: { email_verified: false } }` attempting create -> `PERMISSION_DENIED`.
3. **Identity Spoofing (Path Mismatch)**: `user1` creating `/leaderboard/user2` with `uid: 'user2'` -> `PERMISSION_DENIED`.
4. **Identity Spoofing (Field Mismatch)**: `user1` creating `/leaderboard/user1` with `uid: 'user2'` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: `user1` creating/updating with extra `isAdmin: true` or `email: 'a@b.com'` -> `PERMISSION_DENIED`.
6. **Invalid Club Unit Injection**: `unit: 'Dragões'` (outside the official units and Diretoria) -> `PERMISSION_DENIED`.
7. **Resource Poisoning (Oversized Name / ID)**: `playerName` of 500 chars or document ID containing invalid characters / >128 chars -> `PERMISSION_DENIED`.
8. **Score Tampering (Out-of-Bounds / Type Poisoning)**: `bestScore: 9999999` or `bestScore: -5` or `bestScore: "100"` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: `createdAt` or `updatedAt` set to a past/future client timestamp (`!= request.time`) -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: Updating `uid`, `visibility`, or `createdAt` after creation -> `PERMISSION_DENIED`.
11. **Cross-User Update/Delete**: `user1` attempting to update or delete `/leaderboard/user2` -> `PERMISSION_DENIED`.
12. **Score Regression / Unauthorized Collection Access**: Attempting to write to an undeclared collection `/admins/user1` or regress `bestScore` below existing score -> `PERMISSION_DENIED`.
