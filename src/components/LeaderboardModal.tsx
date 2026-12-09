import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Crown,
  LogIn,
  LogOut,
  Shield,
  Trophy,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { signInWithGoogle, signOutUser } from '../firebase';
import {
  CLUB_FULL_NAME,
  CLUB_UNITS,
  ClubUnitName,
  computeUnitStandings,
  getClubUnitInfo,
  LeaderboardRecord,
  PLAYER_NAME_MAX_LENGTH,
  PlayerProfile,
  validatePlayerName,
} from '../game/clubUnits';
import { CampaignProgress } from '../game/levels';
import {
  subscribeClubLeaderboard,
  syncPlayerToLeaderboard,
} from '../services/leaderboardService';
import { UnitMascotAvatar } from './UnitMascotAvatar';

type ModalTab = 'units' | 'players' | 'profile';

interface LeaderboardModalProps {
  isOpen: boolean;
  initialTab?: ModalTab;
  user: User | null;
  authReady: boolean;
  profile: PlayerProfile | null;
  selectedUnit: ClubUnitName;
  progress: CampaignProgress;
  onSaveProfile: (profile: PlayerProfile) => void;
  onClose: () => void;
}

function getRankBadgeStyle(rank: number): string {
  if (rank === 1) return 'border-[#92400E] bg-[#FACC15] text-[#422006]';
  if (rank === 2) return 'border-[#475569] bg-[#E2E8F0] text-[#1E293B]';
  if (rank === 3) return 'border-[#9A3412] bg-[#FDBA74] text-[#431407]';
  return 'border-[#143326]/20 bg-emerald-50 text-[#143326]';
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isOpen,
  initialTab = 'units',
  user,
  authReady,
  profile,
  selectedUnit,
  progress,
  onSaveProfile,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>(profile ? initialTab : 'profile');
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<ClubUnitName | 'ALL'>('ALL');
  const [records, setRecords] = useState<LeaderboardRecord[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(false);
  const [listError, setListError] = useState<string | null>(null);

  const [nameInput, setNameInput] = useState<string>(profile?.playerName ?? '');
  const [unitInput, setUnitInput] = useState<ClubUnitName>(profile?.unit ?? selectedUnit);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  // Sync local form state when modal opens or profile updates
  useEffect(() => {
    if (!isOpen) return;
    setNameInput(profile?.playerName ?? user?.displayName?.slice(0, PLAYER_NAME_MAX_LENGTH) ?? '');
    setUnitInput(profile?.unit ?? selectedUnit);
    setFormError(null);
    setStatusMessage(null);
    setActiveTab(profile ? initialTab : 'profile');
  }, [initialTab, isOpen, profile, selectedUnit, user]);

  // Live Firestore subscription ONLY when modal is open and user is authenticated (quota-efficient)
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!isOpen || !authReady || !uid) {
      setLoadingList(false);
      return;
    }

    setLoadingList(true);
    setListError(null);

    const unsubscribe = subscribeClubLeaderboard(
      (nextRecords) => {
        setRecords(nextRecords);
        setLoadingList(false);
      },
      (err) => {
        setLoadingList(false);
        setListError(
          err.message.includes('Quota exceeded')
            ? 'Limite diário do ranking atingido. Tente novamente amanhã.'
            : 'Não foi possível carregar o ranking agora. Tente novamente.'
        );
      }
    );

    return unsubscribe;
  }, [authReady, isOpen, uid]);

  const unitStandings = useMemo(() => computeUnitStandings(records), [records]);

  const filteredPlayers = useMemo(() => {
    if (selectedUnitFilter === 'ALL') return records;
    return records.filter((r) => r.unit === selectedUnitFilter);
  }, [records, selectedUnitFilter]);

  if (!isOpen) return null;

  const currentStats = {
    bestScore: Math.max(progress.bestRunScore, progress.endlessBestScore),
    completedLevelsCount: progress.completedLevels.length,
    specialtiesCount: progress.collectedSpecialties.length,
    excellenceUnlocked: progress.excellenceInsigniaUnlocked,
  };

  const handleSaveAndSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    const check = validatePlayerName(nameInput);
    if (!check.valid) {
      setFormError(check.error || 'Nome inválido.');
      return;
    }

    const nextProfile: PlayerProfile = {
      playerName: check.sanitized,
      unit: unitInput,
    };

    setIsSaving(true);
    try {
      onSaveProfile(nextProfile);

      if (user) {
        await syncPlayerToLeaderboard(user, nextProfile, currentStats);
        setStatusMessage(`Perfil salvo e publicado no ranking do ${CLUB_FULL_NAME}!`);
        setActiveTab('units');
      } else {
        setStatusMessage('Nome e unidade salvos! Entre com Google abaixo para aparecer no ranking.');
      }
    } catch {
      setFormError('Não foi possível sincronizar agora. Verifique sua conexão e tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setStatusMessage(null);
    setIsSigningIn(true);
    try {
      const signedInUser = await signInWithGoogle();
      const check = validatePlayerName(
        nameInput || profile?.playerName || signedInUser.displayName || ''
      );
      if (check.valid) {
        const nextProfile: PlayerProfile = {
          playerName: check.sanitized,
          unit: unitInput,
        };
        setNameInput(check.sanitized);
        onSaveProfile(nextProfile);
        await syncPlayerToLeaderboard(signedInUser, nextProfile, currentStats);
        setStatusMessage('Conectado e sincronizado no ranking!');
        setActiveTab('units');
      } else {
        setStatusMessage('Conectado! Agora digite seu nome e escolha sua unidade.');
        setActiveTab('profile');
      }
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const msg = err instanceof Error ? err.message : '';
      const lowerMsg = msg.toLowerCase();
      if (
        code === 'auth/popup-closed-by-user' ||
        lowerMsg.includes('popup-closed-by-user') ||
        lowerMsg.includes('canceled') ||
        lowerMsg.includes('cancelled') ||
        lowerMsg.includes('12501')
      ) {
        // User intentionally canceled sign-in
      } else if (code === 'auth/unauthorized-domain') {
        setFormError(
          'Este domínio ainda não está autorizado no Firebase Authentication.'
        );
      } else {
        setFormError('Não foi possível entrar com o Google. Tente novamente.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setRecords([]);
      setStatusMessage('Você saiu da conta do ranking.');
    } catch {
      setFormError('Erro ao sair da conta.');
    }
  };

  const handleSelectUnitCard = (unitName: ClubUnitName) => {
    setSelectedUnitFilter(unitName);
    setActiveTab('players');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F291E]/70 p-3 sm:p-5"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border-[3px] border-[#143326] bg-[#FFFDF2] shadow-[0_8px_0_#143326]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#143326]/12 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#143326] bg-[#FACC15] text-[#143326] shadow-[0_2px_0_#143326]">
              <Trophy className="h-5 w-5" />
            </span>
            <div className="text-left">
              <h2 className="font-display text-xl font-bold leading-tight text-[#143326] sm:text-2xl">
                {CLUB_FULL_NAME}
              </h2>
              <p className="text-xs font-semibold text-emerald-900/75">
                {profile
                  ? profile.unit === 'Diretoria'
                    ? `${profile.playerName} · Diretoria`
                    : `${profile.playerName} · Unidade ${profile.unit}`
                  : 'Classificação das Unidades · Escolha nome e unidade'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar classificação"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#143326]/20 bg-emerald-50 text-[#143326] hover:bg-emerald-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-[#143326]/10 bg-[#FEF9C3]/45 p-2">
          <button
            type="button"
            onClick={() => setActiveTab('units')}
            className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-1.5 text-xs font-bold transition-colors sm:text-sm ${
              activeTab === 'units'
                ? 'border-[#143326] bg-[#FACC15] text-[#143326] shadow-[0_2px_0_#143326]'
                : 'border-transparent text-[#143326]/75 hover:bg-white/70'
            }`}
          >
            <Shield className="h-4 w-4 shrink-0" />
            <span>Unidades</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('players')}
            className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-1.5 text-xs font-bold transition-colors sm:text-sm ${
              activeTab === 'players'
                ? 'border-[#143326] bg-[#FACC15] text-[#143326] shadow-[0_2px_0_#143326]'
                : 'border-transparent text-[#143326]/75 hover:bg-white/70'
            }`}
          >
            <Users className="h-4 w-4 shrink-0" />
            <span>Jogadores</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-1.5 text-xs font-bold transition-colors sm:text-sm ${
              activeTab === 'profile'
                ? 'border-[#143326] bg-[#FACC15] text-[#143326] shadow-[0_2px_0_#143326]'
                : 'border-transparent text-[#143326]/75 hover:bg-white/70'
            }`}
          >
            <UserIcon className="h-4 w-4 shrink-0" />
            <span>Meu Perfil</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {statusMessage && (
            <div className="mb-3 rounded-xl border-2 border-emerald-700/30 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900">
              {statusMessage}
            </div>
          )}

          {formError && (
            <div className="mb-3 rounded-xl border-2 border-red-600/30 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-800">
              {formError}
            </div>
          )}

          {/* TAB 1: UNIT STANDINGS */}
          {activeTab === 'units' && (
            <div className="space-y-3">
              {!user ? (
                <div className="rounded-2xl border-2 border-[#143326]/20 bg-[#FEF9C3]/65 p-5 text-center">
                  <Trophy className="mx-auto h-10 w-10 text-amber-600" />
                  <h3 className="font-display mt-2 text-lg font-bold text-[#143326]">
                    Entre para ver o ranking ao vivo
                  </h3>
                  <p className="mt-1 text-xs font-medium text-emerald-900/80 sm:text-sm">
                    Conecte-se com sua conta Google para somar pontos para a sua unidade e acompanhar a classificação do {CLUB_FULL_NAME} em tempo real.
                  </p>
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={handleGoogleSignIn}
                    className="font-display mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-[3px] border-[#143326] bg-[#FACC15] px-5 py-2.5 text-base font-bold text-[#143326] shadow-[0_4px_0_#143326] hover:bg-[#FDE047] active:translate-y-0.5 disabled:opacity-60"
                  >
                    <LogIn className="h-5 w-5" />
                    <span>{isSigningIn ? 'Conectando...' : 'Entrar com Google'}</span>
                  </button>
                </div>
              ) : listError ? (
                <div className="rounded-2xl border-2 border-red-600/25 bg-red-50 p-4 text-center text-xs font-semibold text-red-800">
                  {listError}
                </div>
              ) : loadingList ? (
                <div className="py-10 text-center text-sm font-semibold text-emerald-900/70">
                  Carregando classificação das unidades...
                </div>
              ) : (
                <>
                  <p className="text-xs font-semibold text-emerald-900/75">
                    Pontuação total somada dos melhores voos de cada unidade. Toque em uma unidade para ver seus membros.
                  </p>

                  <div className="space-y-2.5">
                    {unitStandings.map((standing, idx) => {
                      const rank = idx + 1;
                      const isMyUnit = profile?.unit === standing.unit.name;
                      return (
                        <button
                          key={standing.unit.name}
                          type="button"
                          onClick={() => handleSelectUnitCard(standing.unit.name)}
                          className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition-transform duration-150 hover:-translate-y-0.5 ${
                            isMyUnit
                              ? 'border-[#143326] bg-[#FEF9C3]/80 shadow-[0_3px_0_#143326]'
                              : 'border-[#143326]/20 bg-white hover:border-[#143326]/45'
                          }`}
                        >
                          <span
                            className={`font-display inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 text-base font-bold tabular-nums ${getRankBadgeStyle(
                              rank
                            )}`}
                          >
                            {rank === 1 ? <Crown className="h-4 w-4" /> : `${rank}º`}
                          </span>

                          <UnitMascotAvatar unit={standing.unit.name} size={42} />

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-display truncate text-base font-bold text-[#143326]">
                                {standing.unit.name}
                              </span>
                              {isMyUnit && (
                                <span className="rounded-md bg-[#143326] px-1.5 py-0.5 text-[10px] font-bold text-[#FEF08A]">
                                  {standing.unit.name === 'Diretoria' ? 'Seu grupo' : 'Sua unidade'}
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[11px] font-semibold text-emerald-900/70 tabular-nums">
                              {standing.memberCount === 0
                                ? 'Nenhum membro no ranking ainda'
                                : `${standing.memberCount} ${
                                    standing.memberCount === 1 ? 'desbravador' : 'desbravadores'
                                  } · Destaque: ${standing.topPlayerName} (${standing.topScore})`}
                            </p>
                          </div>

                          <div className="shrink-0 text-right">
                            <div className="font-display text-xl font-bold leading-none text-[#143326] tabular-nums">
                              {standing.totalPoints}
                            </div>
                            <span className="text-[10px] font-bold text-emerald-900/65">
                              pts
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 2: INDIVIDUAL PLAYERS */}
          {activeTab === 'players' && (
            <div className="space-y-3">
              {/* Unit Filter Strip */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedUnitFilter('ALL')}
                  className={`rounded-xl border-2 px-2.5 py-1 text-xs font-bold transition-colors ${
                    selectedUnitFilter === 'ALL'
                      ? 'border-[#143326] bg-[#143326] text-[#FEF08A]'
                      : 'border-[#143326]/20 bg-white text-[#143326] hover:bg-emerald-50'
                  }`}
                >
                  Todas
                </button>
                {CLUB_UNITS.map((u) => (
                  <button
                    key={u.name}
                    type="button"
                    onClick={() => setSelectedUnitFilter(u.name)}
                    className={`rounded-xl border-2 px-2.5 py-1 text-xs font-bold transition-colors ${
                      selectedUnitFilter === u.name
                        ? 'border-[#143326] bg-[#FACC15] text-[#143326]'
                        : 'border-[#143326]/20 bg-white text-[#143326] hover:bg-emerald-50'
                    }`}
                  >
                    {u.name}
                  </button>
                ))}
              </div>

              {!user ? (
                <div className="rounded-2xl border-2 border-[#143326]/20 bg-[#FEF9C3]/65 p-5 text-center">
                  <p className="text-xs font-semibold text-emerald-900/80 sm:text-sm">
                    Entre com sua conta Google para visualizar e participar do ranking individual do {CLUB_FULL_NAME}.
                  </p>
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={handleGoogleSignIn}
                    className="font-display mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-[#143326] bg-[#FACC15] px-5 py-2 text-sm font-bold text-[#143326] shadow-[0_3px_0_#143326]"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{isSigningIn ? 'Conectando...' : 'Entrar com Google'}</span>
                  </button>
                </div>
              ) : loadingList ? (
                <div className="py-10 text-center text-sm font-semibold text-emerald-900/70">
                  Carregando jogadores...
                </div>
              ) : filteredPlayers.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-[#143326]/20 bg-white p-6 text-center">
                  <p className="text-sm font-bold text-[#143326]">
                    {selectedUnitFilter === 'ALL'
                      ? 'Nenhum jogador cadastrado no ranking ainda.'
                      : selectedUnitFilter === 'Diretoria'
                        ? 'Nenhum membro da Diretoria no ranking ainda.'
                        : `Nenhum jogador da unidade ${selectedUnitFilter} no ranking ainda.`}
                  </p>
                  <p className="mt-1 text-xs font-medium text-emerald-900/70">
                    Configure seu nome e unidade na aba Meu Perfil para estrear o placar!
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredPlayers.map((rec, idx) => {
                    const rank = idx + 1;
                    const unitInfo = getClubUnitInfo(rec.unit);
                    const isMe = rec.uid === user.uid;

                    return (
                      <div
                        key={rec.uid}
                        className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5 ${
                          isMe
                            ? 'border-[#143326] bg-[#FEF9C3]/85 shadow-[0_3px_0_#143326]'
                            : 'border-[#143326]/15 bg-white'
                        }`}
                      >
                        <span
                          className={`font-display inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 text-xs font-bold tabular-nums ${getRankBadgeStyle(
                            rank
                          )}`}
                        >
                          {rank}º
                        </span>

                        <div className="min-w-0 flex-1 text-left">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-[#143326]">
                              {rec.playerName}
                            </span>
                            {rec.excellenceUnlocked && (
                              <span
                                title="Insígnia de Excelência"
                                className="text-xs font-bold text-amber-600"
                              >
                                ★
                              </span>
                            )}
                            {isMe && (
                              <span className="rounded-md bg-[#143326] px-1.5 py-0.5 text-[10px] font-bold text-[#FEF08A]">
                                Você
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-emerald-900/75 tabular-nums">
                            <span
                              className="rounded-md border px-1.5 py-0.2 font-bold"
                              style={{
                                backgroundColor: unitInfo.bgColor,
                                borderColor: unitInfo.borderColor,
                                color: unitInfo.accentColor,
                              }}
                            >
                              {rec.unit}
                            </span>
                            <span>{rec.completedLevelsCount}/10 fases</span>
                            {rec.specialtiesCount > 0 && (
                              <span>· {rec.specialtiesCount} bottons</span>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div className="font-display text-lg font-bold leading-none text-[#143326] tabular-nums">
                            {rec.bestScore}
                          </div>
                          <span className="text-[10px] font-bold text-emerald-900/65">pts</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PLAYER NAME & CLUB UNIT PROFILE */}
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveAndSync} className="space-y-4 text-left">
              <div>
                <label
                  htmlFor="club-player-name"
                  className="block text-xs font-bold text-[#143326] sm:text-sm"
                >
                  Seu nome no ranking
                </label>
                <input
                  id="club-player-name"
                  type="text"
                  maxLength={PLAYER_NAME_MAX_LENGTH}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Ex: Lucas Silva"
                  autoComplete="nickname"
                  className="mt-1.5 w-full rounded-xl border-2 border-[#143326] bg-white px-3.5 py-2.5 text-sm font-bold text-[#143326] placeholder:font-medium placeholder:text-emerald-900/40 focus:border-[#D97706] focus:outline-none"
                />
                <p className="mt-1 text-[11px] font-medium text-emerald-900/65">
                  Entre 2 e {PLAYER_NAME_MAX_LENGTH} caracteres. Aparecerá para o {CLUB_FULL_NAME} na tabela da sua unidade.
                </p>
              </div>

              <div>
                <span className="block text-xs font-bold text-[#143326] sm:text-sm">
                  Sua unidade ou Diretoria no {CLUB_FULL_NAME}
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CLUB_UNITS.map((unit) => {
                    const selected = unitInput === unit.name;
                    const isDiretoria = unit.name === 'Diretoria';
                    return (
                      <button
                        key={unit.name}
                        type="button"
                        onClick={() => setUnitInput(unit.name)}
                        className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-left transition-transform duration-150 ${
                          isDiretoria ? 'col-span-2 sm:col-span-3' : ''
                        } ${
                          selected
                            ? 'border-[#143326] bg-[#FEF9C3] shadow-[0_3px_0_#143326]'
                            : 'border-[#143326]/20 bg-white hover:border-[#143326]/45'
                        }`}
                      >
                        <UnitMascotAvatar unit={unit.name} size={34} className="rounded-lg" />
                        <span className="min-w-0 flex-1 truncate text-xs font-bold text-[#143326] sm:text-sm">
                          {unit.name}
                        </span>
                        {selected && <Check className="h-4 w-4 shrink-0 text-[#143326]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[#143326]/15 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-semibold text-[#143326] tabular-nums">
                Sua pontuação atual: <strong>{currentStats.bestScore} pts</strong> ·{' '}
                {currentStats.completedLevelsCount}/10 fases · {currentStats.specialtiesCount}{' '}
                bottons
              </div>

              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="font-display inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-[3px] border-[#143326] bg-[#FACC15] px-5 py-2.5 text-lg font-bold text-[#143326] shadow-[0_4px_0_#143326] hover:bg-[#FDE047] active:translate-y-0.5 disabled:opacity-60"
                >
                  <Check className="h-5 w-5" />
                  <span>
                    {isSaving
                      ? 'Salvando...'
                      : user
                        ? 'Salvar e Atualizar Ranking'
                        : 'Salvar Nome e Unidade'}
                  </span>
                </button>

                {!user ? (
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={handleGoogleSignIn}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#143326] bg-white px-4 py-2 text-sm font-bold text-[#143326] shadow-[0_3px_0_#143326] hover:bg-emerald-50 disabled:opacity-60"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>
                      {isSigningIn
                        ? 'Conectando...'
                        : 'Entrar com Google para Publicar no Ranking'}
                    </span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between rounded-xl border border-[#143326]/15 bg-white px-3.5 py-2 text-xs">
                    <span className="font-semibold text-emerald-900/80">
                      Conectado ao ranking do {CLUB_FULL_NAME}
                    </span>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex items-center gap-1 font-bold text-[#DC2626] hover:underline"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sair</span>
                    </button>
                  </div>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
