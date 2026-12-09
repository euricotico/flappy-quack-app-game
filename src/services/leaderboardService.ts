import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  isValidClubUnit,
  LEADERBOARD_MAX_LEVELS,
  LEADERBOARD_MAX_SCORE,
  LEADERBOARD_MAX_SPECIALTIES,
  LeaderboardRecord,
  PLAYER_NAME_MIN_LENGTH,
  PlayerProfile,
  sanitizePlayerName,
  sortLeaderboardRecords,
} from '../game/clubUnits';

const LEADERBOARD_COLLECTION = 'leaderboard';

export interface PlayerProgressStats {
  bestScore: number;
  completedLevelsCount: number;
  specialtiesCount: number;
  excellenceUnlocked: boolean;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

function parseRecord(raw: Record<string, unknown>, docId: string): LeaderboardRecord | null {
  const playerName = typeof raw.playerName === 'string' ? sanitizePlayerName(raw.playerName) : '';
  if (playerName.length < PLAYER_NAME_MIN_LENGTH || !isValidClubUnit(raw.unit)) {
    return null;
  }
  return {
    uid: typeof raw.uid === 'string' ? raw.uid : docId,
    playerName,
    unit: raw.unit,
    bestScore: clampInt(Number(raw.bestScore ?? 0), 0, LEADERBOARD_MAX_SCORE),
    completedLevelsCount: clampInt(
      Number(raw.completedLevelsCount ?? 0),
      0,
      LEADERBOARD_MAX_LEVELS
    ),
    specialtiesCount: clampInt(
      Number(raw.specialtiesCount ?? 0),
      0,
      LEADERBOARD_MAX_SPECIALTIES
    ),
    excellenceUnlocked: Boolean(raw.excellenceUnlocked),
    visibility: 'public',
  };
}

export async function fetchMyLeaderboardEntry(uid: string): Promise<LeaderboardRecord | null> {
  const path = `${LEADERBOARD_COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, LEADERBOARD_COLLECTION, uid));
    if (!snap.exists()) return null;
    return parseRecord(snap.data() as Record<string, unknown>, snap.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeClubLeaderboard(
  onUpdate: (records: LeaderboardRecord[]) => void,
  onError?: (error: Error) => void
): () => void {
  const q = query(
    collection(db, LEADERBOARD_COLLECTION),
    where('visibility', '==', 'public'),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: LeaderboardRecord[] = [];
      snapshot.forEach((docSnap) => {
        const rec = parseRecord(docSnap.data() as Record<string, unknown>, docSnap.id);
        if (rec) parsed.push(rec);
      });
      onUpdate(sortLeaderboardRecords(parsed));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, LEADERBOARD_COLLECTION);
      } catch (wrapped) {
        if (onError) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );
}

/**
 * Creates or updates the authenticated player's single leaderboard document.
 * Guarantees schema conformance, monotonic best-score preservation, and skips no-op writes.
 */
export async function syncPlayerToLeaderboard(
  user: User,
  profile: PlayerProfile,
  stats: PlayerProgressStats
): Promise<LeaderboardRecord | null> {
  if (!user.emailVerified) {
    return null;
  }

  const sanitizedName = sanitizePlayerName(profile.playerName);
  if (sanitizedName.length < PLAYER_NAME_MIN_LENGTH || !isValidClubUnit(profile.unit)) {
    return null;
  }

  const uid = user.uid;
  const docRef = doc(db, LEADERBOARD_COLLECTION, uid);
  const path = `${LEADERBOARD_COLLECTION}/${uid}`;

  const existing = await fetchMyLeaderboardEntry(uid);

  const nextBestScore = clampInt(
    Math.max(stats.bestScore, existing?.bestScore ?? 0),
    0,
    LEADERBOARD_MAX_SCORE
  );
  const nextCompletedLevels = clampInt(
    Math.max(stats.completedLevelsCount, existing?.completedLevelsCount ?? 0),
    0,
    LEADERBOARD_MAX_LEVELS
  );
  const nextSpecialties = clampInt(
    Math.max(stats.specialtiesCount, existing?.specialtiesCount ?? 0),
    0,
    LEADERBOARD_MAX_SPECIALTIES
  );
  const nextExcellence = Boolean(stats.excellenceUnlocked || existing?.excellenceUnlocked);

  if (!existing) {
    const createPayload = {
      uid,
      playerName: sanitizedName,
      unit: profile.unit,
      bestScore: nextBestScore,
      completedLevelsCount: nextCompletedLevels,
      specialtiesCount: nextSpecialties,
      excellenceUnlocked: nextExcellence,
      visibility: 'public' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(docRef, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }

    return {
      uid,
      playerName: sanitizedName,
      unit: profile.unit,
      bestScore: nextBestScore,
      completedLevelsCount: nextCompletedLevels,
      specialtiesCount: nextSpecialties,
      excellenceUnlocked: nextExcellence,
      visibility: 'public',
    };
  }

  const profileChanged =
    existing.playerName !== sanitizedName || existing.unit !== profile.unit;
  const statsChanged =
    nextBestScore !== existing.bestScore ||
    nextCompletedLevels !== existing.completedLevelsCount ||
    nextSpecialties !== existing.specialtiesCount ||
    nextExcellence !== existing.excellenceUnlocked;

  // Skip no-op writes for Firestore quota efficiency
  if (!profileChanged && !statsChanged) {
    return existing;
  }

  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (profileChanged) {
    updatePayload.playerName = sanitizedName;
    updatePayload.unit = profile.unit;
  }
  if (statsChanged) {
    updatePayload.bestScore = nextBestScore;
    updatePayload.completedLevelsCount = nextCompletedLevels;
    updatePayload.specialtiesCount = nextSpecialties;
    updatePayload.excellenceUnlocked = nextExcellence;
  }

  try {
    await updateDoc(docRef, updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return {
    uid,
    playerName: sanitizedName,
    unit: profile.unit,
    bestScore: nextBestScore,
    completedLevelsCount: nextCompletedLevels,
    specialtiesCount: nextSpecialties,
    excellenceUnlocked: nextExcellence,
    visibility: 'public',
  };
}

export async function removePlayerFromLeaderboard(uid: string): Promise<void> {
  const path = `${LEADERBOARD_COLLECTION}/${uid}`;
  try {
    await deleteDoc(doc(db, LEADERBOARD_COLLECTION, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
