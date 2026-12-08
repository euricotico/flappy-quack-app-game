import assert from 'node:assert/strict';

/**
 * Payload-First Security Rule Specification Runner (Dirty Dozen Verifier)
 * Mirrors the exact invariants enforced by firestore.rules so every adversarial
 * payload is verified against the validation contract before deployment.
 */

const VALID_UNITS = new Set([
  'Leões',
  'Linces',
  'Leopardos',
  'Harpias',
  'Águias',
  'Panteras',
  'Diretoria',
]);
const ALLOWED_KEYS = new Set([
  'uid',
  'playerName',
  'unit',
  'bestScore',
  'completedLevelsCount',
  'specialtiesCount',
  'excellenceUnlocked',
  'visibility',
  'createdAt',
  'updatedAt',
]);
const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

interface AuthContext {
  uid: string;
  emailVerified: boolean;
}

interface LeaderboardPayload {
  [key: string]: unknown;
}

const REQUEST_TIME = 1_700_000_000_000;

function isValidLeaderboardEntry(data: LeaderboardPayload, auth: AuthContext | null): boolean {
  if (!auth) return false;
  const keys = Object.keys(data);
  for (const req of ALLOWED_KEYS) {
    if (!(req in data)) return false;
  }
  for (const k of keys) {
    if (!ALLOWED_KEYS.has(k)) return false;
  }

  return (
    typeof data.uid === 'string' &&
    ID_REGEX.test(data.uid) &&
    data.uid === auth.uid &&
    typeof data.playerName === 'string' &&
    data.playerName.length >= 2 &&
    data.playerName.length <= 32 &&
    typeof data.unit === 'string' &&
    VALID_UNITS.has(data.unit) &&
    typeof data.bestScore === 'number' &&
    Number.isInteger(data.bestScore) &&
    data.bestScore >= 0 &&
    data.bestScore <= 100000 &&
    typeof data.completedLevelsCount === 'number' &&
    Number.isInteger(data.completedLevelsCount) &&
    data.completedLevelsCount >= 0 &&
    data.completedLevelsCount <= 10 &&
    typeof data.specialtiesCount === 'number' &&
    Number.isInteger(data.specialtiesCount) &&
    data.specialtiesCount >= 0 &&
    data.specialtiesCount <= 8 &&
    typeof data.excellenceUnlocked === 'boolean' &&
    data.visibility === 'public' &&
    typeof data.createdAt === 'number' &&
    typeof data.updatedAt === 'number'
  );
}

function evaluateCreate(
  collection: string,
  entryId: string,
  data: LeaderboardPayload,
  auth: AuthContext | null
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (collection !== 'leaderboard') return 'PERMISSION_DENIED';
  if (!auth || !auth.emailVerified) return 'PERMISSION_DENIED';
  if (!ID_REGEX.test(entryId) || entryId !== auth.uid) return 'PERMISSION_DENIED';
  if (!isValidLeaderboardEntry(data, auth)) return 'PERMISSION_DENIED';
  if (data.createdAt !== REQUEST_TIME || data.updatedAt !== REQUEST_TIME) return 'PERMISSION_DENIED';
  return 'ALLOW';
}

function evaluateUpdate(
  collection: string,
  entryId: string,
  existing: LeaderboardPayload,
  incoming: LeaderboardPayload,
  auth: AuthContext | null
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (collection !== 'leaderboard') return 'PERMISSION_DENIED';
  if (!auth || !auth.emailVerified) return 'PERMISSION_DENIED';
  if (!ID_REGEX.test(entryId) || entryId !== auth.uid) return 'PERMISSION_DENIED';
  if (!isValidLeaderboardEntry(incoming, auth)) return 'PERMISSION_DENIED';
  if (
    incoming.uid !== existing.uid ||
    incoming.visibility !== existing.visibility ||
    incoming.createdAt !== existing.createdAt
  ) {
    return 'PERMISSION_DENIED';
  }
  if (incoming.updatedAt !== REQUEST_TIME) return 'PERMISSION_DENIED';
  if (
    (incoming.bestScore as number) < (existing.bestScore as number) ||
    (incoming.completedLevelsCount as number) < (existing.completedLevelsCount as number) ||
    (incoming.specialtiesCount as number) < (existing.specialtiesCount as number)
  ) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

const verifiedUser: AuthContext = { uid: 'player_1', emailVerified: true };
const unverifiedUser: AuthContext = { uid: 'player_1', emailVerified: false };
const otherUser: AuthContext = { uid: 'player_2', emailVerified: true };

const validDoc: LeaderboardPayload = {
  uid: 'player_1',
  playerName: 'Lucas',
  unit: 'Leões',
  bestScore: 28,
  completedLevelsCount: 6,
  specialtiesCount: 4,
  excellenceUnlocked: false,
  visibility: 'public',
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

// Positive baseline
assert.equal(evaluateCreate('leaderboard', 'player_1', validDoc, verifiedUser), 'ALLOW');
assert.equal(
  evaluateUpdate(
    'leaderboard',
    'player_1',
    validDoc,
    { ...validDoc, unit: 'Águias', bestScore: 55, excellenceUnlocked: true, updatedAt: REQUEST_TIME },
    verifiedUser
  ),
  'ALLOW'
);
assert.equal(
  evaluateCreate('leaderboard', 'player_1', { ...validDoc, unit: 'Diretoria' }, verifiedUser),
  'ALLOW',
  'Positive: Diretoria is allowed'
);

// Dirty Dozen (all 12 MUST return PERMISSION_DENIED)
assert.equal(evaluateCreate('leaderboard', 'player_1', validDoc, null), 'PERMISSION_DENIED', '1. Unauthenticated');
assert.equal(evaluateCreate('leaderboard', 'player_1', validDoc, unverifiedUser), 'PERMISSION_DENIED', '2. Unverified email');
assert.equal(evaluateCreate('leaderboard', 'player_2', { ...validDoc, uid: 'player_2' }, verifiedUser), 'PERMISSION_DENIED', '3. Path spoofing');
assert.equal(evaluateCreate('leaderboard', 'player_1', { ...validDoc, uid: 'player_2' }, verifiedUser), 'PERMISSION_DENIED', '4. Field UID spoofing');
assert.equal(evaluateCreate('leaderboard', 'player_1', { ...validDoc, isAdmin: true }, verifiedUser), 'PERMISSION_DENIED', '5. Shadow field');
assert.equal(evaluateCreate('leaderboard', 'player_1', { ...validDoc, unit: 'Dragões' }, verifiedUser), 'PERMISSION_DENIED', '6. Invalid unit');
assert.equal(evaluateCreate('leaderboard', 'player_1', { ...validDoc, playerName: 'A'.repeat(200) }, verifiedUser), 'PERMISSION_DENIED', '7. Oversized string');
assert.equal(evaluateCreate('leaderboard', 'player_1', { ...validDoc, bestScore: 9999999 }, verifiedUser), 'PERMISSION_DENIED', '8. Score tampering');
assert.equal(evaluateCreate('leaderboard', 'player_1', { ...validDoc, createdAt: 12345 }, verifiedUser), 'PERMISSION_DENIED', '9. Forged timestamp');
assert.equal(evaluateUpdate('leaderboard', 'player_1', validDoc, { ...validDoc, createdAt: REQUEST_TIME + 1 }, verifiedUser), 'PERMISSION_DENIED', '10. Immutable createdAt');
assert.equal(evaluateUpdate('leaderboard', 'player_1', validDoc, { ...validDoc, bestScore: 40 }, otherUser), 'PERMISSION_DENIED', '11. Cross-user update');
assert.equal(evaluateCreate('admins', 'player_1', validDoc, verifiedUser), 'PERMISSION_DENIED', '12. Unauthorized collection');
assert.equal(evaluateUpdate('leaderboard', 'player_1', validDoc, { ...validDoc, bestScore: 5 }, verifiedUser), 'PERMISSION_DENIED', '12b. Score regression');

console.log('ALL 12+ DIRTY DOZEN SECURITY SPEC TESTS PASSED');
