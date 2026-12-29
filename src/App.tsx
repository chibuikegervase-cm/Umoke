import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  BarChart3,
  Bell,
  Calendar,
  Eye,
  Flag,
  Globe,
  Home,
  LayoutDashboard,
  ListOrdered,
  Lock,
  Menu,
  MessageSquare,
  Moon,
  Play,
  PlusCircle,
  Settings,
  Shield,
  Star,
  Sun,
  TrendingUp,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { CurrencyCode, FormationId, GameState, LiveMatchCardEvent, Match, PlayMode, TacticalStyle } from './types/game';
import { createInitialGameState } from './data/worldSeed';
import {
  advanceOneDay,
  advanceToNextMatchday,
  applyJsonDatapack,
  appointNationalTeamCoach,
  approveTransferRequest,
  autoSimulateOtherMatches,
  buyClub,
  callUpPlayersForInternationalWindow,
  createCustomPlayer,
  executeTransfer,
  exportJsonDatapack,
  getNextUserMatch,
  hireCoach,
  isEditorLocked,
  isOwnerDelegatedClub,
  promoteYouthPlayer,
  quickSimEntireSeason,
  recruitTargetedYouth,
  refreshPlayerRankings,
  refreshYouthScoutBatch,
  releasePlayer,
  renewPlayerContract,
  resolveMatchSides,
  resolveTransferRequestTalks,
  retireUserCareer,
  sackClubManager,
  sanitizeGameState,
  signClubSponsor,
  signScoutProspect,
  simulateMarketDay,
  simulateMatch,
  snapshotRankingBaseline,
  switchActiveClub,
  triggerPlayerTransferRequest,
  updateClubCustomLogo,
  updateCompetitionCustomLogo,
  updateTeamTactics,
  upgradeClubAcademy,
  upgradeClubStadium,
} from './engine/simulation';
import { loadGameState, saveGameState } from './engine/storage';
import { playUiChime, setAudioEnabled } from './engine/audio';
import { getCrestDataUri } from './assets/offline/crests';
import { getFlagDataUri } from './assets/offline/flags';
import { DashboardView } from './components/DashboardView';
import { SquadView } from './components/SquadView';
import { YouthAcademyView } from './components/YouthAcademyView';
import { StandingsDossierView } from './components/StandingsDossierView';
import { LeaderboardsView } from './components/LeaderboardsView';
import { AwardsGalaView } from './components/AwardsGalaView';
import { TransfersDealsView } from './components/TransfersDealsView';
import { SocialFeedView } from './components/SocialFeedView';
import { EditorSettingsView } from './components/EditorSettingsView';
import { Match3DView } from './components/Match3DView';
import { PlayerModal } from './components/PlayerModal';
import { ClubModal } from './components/ClubModal';
import { CompetitionsView } from './components/CompetitionsView';
import { CalendarView } from './components/CalendarView';
import { PlayersRatingsView } from './components/PlayersRatingsView';
import { ManagerModal } from './components/ManagerModal';
import { CreatePlayerView } from './components/CreatePlayerView';
import { NationalTeamView } from './components/NationalTeamView';
import { NewSaveModal } from './components/NewSaveModal';
import { MainMenuView } from './components/MainMenuView';

type NavTab =
  | 'dashboard'
  | 'calendar'
  | 'squad'
  | 'players'
  | 'createPlayer'
  | 'academy'
  | 'standings'
  | 'competitions'
  | 'nationalTeams'
  | 'perfRankings'
  | 'ratingRankings'
  | 'leaderboards'
  | 'awards'
  | 'transfers'
  | 'social'
  | 'editor';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Club Home', icon: LayoutDashboard },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'squad', label: 'Squad & Tactics', icon: Shield },
  { id: 'players', label: 'All Players', icon: ListOrdered },
  { id: 'createPlayer', label: 'Create Player', icon: UserPlus },
  { id: 'academy', label: 'Youth & Scouts', icon: Users },
  { id: 'standings', label: 'World Leagues', icon: Globe },
  { id: 'competitions', label: 'Cups & Global', icon: Trophy },
  { id: 'nationalTeams', label: 'National Teams', icon: Flag },
  { id: 'perfRankings', label: 'Performance Rank', icon: TrendingUp },
  { id: 'ratingRankings', label: 'Rating Rank', icon: Star },
  { id: 'leaderboards', label: 'Stat Leaderboards', icon: BarChart3 },
  { id: 'awards', label: 'Awards Gala', icon: Award },
  { id: 'transfers', label: 'Transfer Deals', icon: ArrowLeftRight },
  { id: 'social', label: 'TerraceTalk', icon: MessageSquare },
  { id: 'editor', label: 'Editor & Saves', icon: Settings },
];

export default function App() {
  const [state, setState] = useState<GameState>(() => createInitialGameState('ars', 'Alex Mercer'));
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mainMenuOpen, setMainMenuOpen] = useState(false);
  const [activeSlotId, setActiveSlotId] = useState<string>('slot_1');
  const [pendingNewSlotId, setPendingNewSlotId] = useState<string | null>(null);
  const [newSaveOpen, setNewSaveOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [openPlayerId, setOpenPlayerId] = useState<string | null>(null);
  const [openClubId, setOpenClubId] = useState<string | null>(null);
  const [openManagerId, setOpenManagerId] = useState<string | null>(null);
  const [editorPlayerId, setEditorPlayerId] = useState<string | undefined>(undefined);
  const [active3DMatch, setActive3DMatch] = useState<{ match: Match; mode: PlayMode } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const stateRef = useRef<GameState>(state);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Hydrate offline IndexedDB autosave on mount
  useEffect(() => {
    let mounted = true;
    loadGameState('autosave')
      .then((saved) => {
        if (mounted && saved && saved.version >= 9 && saved.clubs && saved.players && saved.competitions) {
          const clean = sanitizeGameState(saved);
          stateRef.current = clean;
          setState(clean);
        }
        hydratedRef.current = true;
      })
      .catch(() => {
        hydratedRef.current = true;
      });
    return () => {
      mounted = false;
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync Tailwind dark class, lightBlue background class & audio flag
  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove('dark', 'theme-light-blue');
    if (state.settings.theme === 'cleanDark') html.classList.add('dark');
    else if (state.settings.theme === 'lightBlue') html.classList.add('theme-light-blue');
    setAudioEnabled(state.settings.audioEnabled);
  }, [state.settings.theme, state.settings.audioEnabled]);

  const showToast = (msg: string) => {
    if (!msg) return;
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
      toastTimerRef.current = null;
    }, 3400);
  };

  // Synchronous draft mutation helper (avoids React 19 async-updater closures & nested setState)
  const mutateGame = <T = void>(fn: (draft: GameState) => T, msg?: string): T => {
    const next: GameState = structuredClone(stateRef.current);
    const result = fn(next);
    stateRef.current = next;
    setState(next);
    if (next.settings.autoSaveEnabled && hydratedRef.current) {
      saveGameState(next, 'autosave').catch(() => {});
    }
    if (msg) showToast(msg);
    return result;
  };

  const replaceGame = (ns: GameState, msg?: string) => {
    const clean = sanitizeGameState(ns);
    stateRef.current = clean;
    setState(clean);
    if (clean.settings.autoSaveEnabled && hydratedRef.current) {
      saveGameState(clean, 'autosave').catch(() => {});
    }
    if (msg) showToast(msg);
  };

  const userClub = state.clubs[state.userClubId];
  const userNt = state.userNationalTeamId ? state.nationalTeams?.[state.userNationalTeamId] : undefined;
  const nextMatch = getNextUserMatch(state);
  const editorLocked = isEditorLocked(state);
  const ownerDelegated = isOwnerDelegatedClub(state, state.userClubId);

  const handleAdvanceDay = () => {
    playUiChime();
    const msg = mutateGame((draft) => {
      const res = advanceOneDay(draft);
      if (res.seasonRolled) return `Season Complete! Gala awards handed out. Welcome to ${draft.settings.seasonLabel}.`;
      if (res.playedUserMatch) {
        const sides = resolveMatchSides(draft, res.playedUserMatch);
        if (sides) {
          const isUserHome =
            res.playedUserMatch.homeId === draft.userClubId ||
            res.playedUserMatch.homeId === draft.userNationalTeamId;
          const opp = isUserHome ? sides.awayClub : sides.homeClub;
          return `Matchday arrived! Ready to play vs ${opp.name}.`;
        }
        return 'Matchday arrived!';
      }
      return 'Advanced 1 day.';
    });
    showToast(msg);
  };

  const handleAdvanceMatchday = () => {
    playUiChime();
    mutateGame((draft) => {
      advanceToNextMatchday(draft);
    }, 'Simulated to next matchday.');
  };

  const handleQuickSimSeason = () => {
    playUiChime();
    mutateGame((draft) => {
      quickSimEntireSeason(draft);
    }, 'Season completed! Check Awards Gala & Retirement Roll Call.');
  };

  const handleFinish3DMatch = (
    homeGoals: number,
    awayGoals: number,
    mode: PlayMode,
    liveCards?: LiveMatchCardEvent[]
  ) => {
    if (!active3DMatch) return;
    const matchId = active3DMatch.match.id;
    const matchDate = active3DMatch.match.date;
    const cardsList = liveCards ?? [];
    const yCount = cardsList.filter((c) => c.type === 'yellow').length;
    const rCount = cardsList.filter((c) => c.type === 'red').length;
    setActive3DMatch(null);
    const toastMsg = mutateGame((draft) => {
      snapshotRankingBaseline(draft);
      simulateMatch(draft, matchId, {
        playMode: mode,
        forcedHomeGoals: homeGoals,
        forcedAwayGoals: awayGoals,
        forcedCards: cardsList,
        emitSocial: true,
      });
      const auto = autoSimulateOtherMatches(draft, matchDate, matchId);
      refreshPlayerRankings(draft);
      return `Full-time (${homeGoals}–${awayGoals})${cardsList.length > 0 ? ` · ${yCount}Y / ${rCount}R` : ''}${auto.simulatedCount > 0 ? ` · ${auto.simulatedCount} other matches simulated` : ''}${auto.seasonRolled ? ' · Season Complete!' : '!'}`;
    });
    if (toastMsg) showToast(toastMsg);
  };

  const handleQuickSimMatch = (match: Match) => {
    playUiChime();
    const msg = mutateGame((draft) => {
      snapshotRankingBaseline(draft);
      const played = simulateMatch(draft, match.id, { emitSocial: true });
      const auto = autoSimulateOtherMatches(draft, match.date, match.id);
      refreshPlayerRankings(draft);
      if (played) {
        const sides = resolveMatchSides(draft, played);
        if (sides) {
          return `Full Time: ${sides.homeClub.shortName} ${played.homeGoals}–${played.awayGoals} ${sides.awayClub.shortName}${auto.simulatedCount > 0 ? ` · ${auto.simulatedCount} other matches simulated` : ''}${auto.seasonRolled ? ' · Season Complete!' : ''}`;
        }
      }
      return '';
    });
    if (msg) showToast(msg);
  };

  const handleExecuteTransfer = (playerId: string, feeUsd: number, type: 'permanent' | 'loan') => {
    if (isOwnerDelegatedClub(stateRef.current, stateRef.current.userClubId)) {
      showToast('Head Coach manages senior signings in Owner Mode.');
      return;
    }
    const res = mutateGame((draft) => executeTransfer(draft, playerId, draft.userClubId, feeUsd, type));
    showToast(res.msg);
  };

  const openedPlayer = openPlayerId ? state.players[openPlayerId] : undefined;
  const openedClub = openClubId ? state.clubs[openClubId] : undefined;
  const openedManager = openManagerId ? state.coaches[openManagerId] : undefined;
  const resolvedActiveMatch = active3DMatch ? resolveMatchSides(state, active3DMatch.match) : null;

  const openMainMenu = () => {
    saveGameState(stateRef.current, 'autosave').catch(() => {});
    setMobileMenuOpen(false);
    setMainMenuOpen(true);
  };

  if (mainMenuOpen) {
    return (
      <>
        <MainMenuView
          currentState={state}
          activeSlotId={activeSlotId}
          onResumeCurrent={() => setMainMenuOpen(false)}
          onLoadSave={(loadedState, slotId) => {
            setActiveSlotId(slotId);
            replaceGame(loadedState, `Loaded ${slotId.replace('_', ' ')} (${loadedState.clubs[loadedState.userClubId]?.shortName ?? 'Career'})!`);
            setActiveTab(loadedState.careerMode === 'nationalTeam' ? 'nationalTeams' : 'dashboard');
            setMainMenuOpen(false);
          }}
          onStartNewCareer={(targetSlotId) => {
            setPendingNewSlotId(targetSlotId);
            setNewSaveOpen(true);
          }}
          onNotify={(m) => showToast(m)}
        />
        {newSaveOpen && (
          <NewSaveModal
            currentState={state}
            onStartCareer={(freshState, msg) => {
              const slotToUse = pendingNewSlotId ?? activeSlotId;
              setActiveSlotId(slotToUse);
              saveGameState(freshState, slotToUse).catch(() => {});
              replaceGame(freshState, msg);
              setActiveTab(freshState.careerMode === 'nationalTeam' ? 'nationalTeams' : 'dashboard');
              setPendingNewSlotId(null);
              setMainMenuOpen(false);
            }}
            onClose={() => {
              setPendingNewSlotId(null);
              setNewSaveOpen(false);
            }}
          />
        )}
      </>
    );
  }

  return (
    <div
      className={`min-h-screen flex text-slate-900 dark:text-slate-100 ${
        state.settings.theme === 'lightBlue'
          ? 'bg-[#e6f2ff]'
          : 'bg-[#fdf2f2] dark:bg-[#160b0e]'
      }`}
    >
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col w-60 shrink-0 border-r sticky top-0 h-screen ${
          state.settings.theme === 'lightBlue'
            ? 'border-sky-200 bg-[#f0f7ff]'
            : 'border-rose-200 dark:border-rose-900/50 bg-[#fff7f7] dark:bg-[#1d0f13]'
        }`}
      >
        <div
          className={`flex items-center gap-3 px-5 py-4 border-b ${
            state.settings.theme === 'lightBlue'
              ? 'border-sky-200'
              : 'border-rose-200 dark:border-rose-900/50'
          }`}
        >
          {state.careerMode === 'nationalTeam' && userNt ? (
            <img src={getFlagDataUri(userNt.code)} alt={userNt.name} className="h-6 w-9 rounded-[2px] object-cover shrink-0" />
          ) : (
            <img src={getCrestDataUri(userClub)} alt={userClub.name} className="h-8 w-8 object-contain shrink-0" />
          )}
          <div className="min-w-0">
            <div className="font-display font-bold text-base tracking-tight truncate">PitchCrown</div>
            <div className="text-[11px] text-slate-500 truncate">
              {state.careerMode === 'nationalTeam' && userNt
                ? userNt.name
                : state.careerMode === 'dual' && userNt
                ? `${userClub.shortName} + ${userNt.code.replace('GB-', '')}`
                : userClub.name}
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => { setActiveTab(id); playUiChime(); }}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate flex-1 text-left">{label}</span>
                {(id === 'editor' || id === 'createPlayer') && editorLocked && <Lock className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
              </button>
            );
          })}
        </nav>

        <div
          className={`p-3 border-t space-y-2 ${
            state.settings.theme === 'lightBlue'
              ? 'border-sky-200'
              : 'border-rose-200 dark:border-rose-900/50'
          }`}
        >
          <button
            onClick={openMainMenu}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 px-3 py-1.5 text-xs font-semibold transition-colors"
          >
            <Home className="h-3.5 w-3.5 shrink-0" /> Main Menu (6 Saves)
          </button>
          <button
            onClick={() => setNewSaveOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 px-3 py-1.5 text-xs font-semibold transition-colors"
          >
            <PlusCircle className="h-3.5 w-3.5 shrink-0" /> New Career Save
          </button>
          <div className="px-1 text-[11px] text-slate-500 space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span>Season</span>
              <span>{state.settings.seasonLabel}</span>
            </div>
            <div className="flex justify-between font-mono tabular-nums">
              <span>Leagues</span>
              <span>{state.leagues.length} Global</span>
            </div>
            <div className="flex justify-between font-mono tabular-nums">
              <span>Clubs</span>
              <span>{Object.keys(state.clubs).length}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
          <div
            className={`relative z-10 w-64 border-r flex flex-col ${
              state.settings.theme === 'lightBlue'
                ? 'bg-[#f0f7ff] border-sky-200'
                : 'bg-white dark:bg-[#0E131B] border-slate-200 dark:border-slate-800'
            }`}
          >
            <div
              className={`flex items-center justify-between px-4 py-3.5 border-b ${
                state.settings.theme === 'lightBlue'
                  ? 'border-sky-200'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <span className="font-bold text-base">PitchCrown</span>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1"><X className="h-5 w-5" /></button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => { setActiveTab(id); setMobileMenuOpen(false); }}
                  className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                    activeTab === id ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1 text-left">{label}</span>
                  {(id === 'editor' || id === 'createPlayer') && editorLocked && <Lock className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                </button>
              ))}
            </nav>
            <div className="p-3 border-t border-rose-200 dark:border-rose-900/50 space-y-2">
              <button
                onClick={openMainMenu}
                className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 text-white px-3 py-2 text-xs font-semibold"
              >
                <Home className="h-3.5 w-3.5" /> Main Menu (6 Saves)
              </button>
              <button
                onClick={() => { setMobileMenuOpen(false); setNewSaveOpen(true); }}
                className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 text-white px-3 py-2 text-xs font-semibold"
              >
                <PlusCircle className="h-3.5 w-3.5" /> New Career Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Top Bar Contract */}
        <header
          className={`sticky top-0 z-30 flex items-center justify-between gap-4 border-b backdrop-blur px-4 sm:px-6 py-3 ${
            state.settings.theme === 'lightBlue'
              ? 'border-sky-200 bg-[#f0f7ff]/95'
              : 'border-rose-200 dark:border-rose-900/50 bg-[#fff7f7]/95 dark:bg-[#1a0d11]/95'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-1.5 rounded-lg border border-rose-200 dark:border-rose-900" aria-label="Menu">
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </h1>
            <span className="hidden md:inline text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
              {state.settings.currentDate}
            </span>
            {state.isUserRetired && (
              <span className="hidden sm:inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/12 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                <Eye className="h-3 w-3" /> Spectator Mode
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              onClick={openMainMenu}
              className="hidden sm:flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-500/10 text-rose-700 dark:text-rose-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-rose-500/20 whitespace-nowrap"
            >
              <Home className="h-3.5 w-3.5" />
              Main Menu
            </button>
            <button
              onClick={() => setNewSaveOpen(true)}
              className="hidden md:flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900 px-2.5 py-1.5 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/40 whitespace-nowrap"
            >
              <PlusCircle className="h-3.5 w-3.5 text-sky-500" />
              New Career
            </button>

            <button
              onClick={() => setNotificationsOpen((v) => !v)}
              aria-label="Notifications"
              className="relative rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell className="h-4 w-4" />
              {state.urgentAlerts.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-[10px] font-bold text-slate-950 flex items-center justify-center font-mono tabular-nums">
                  {state.urgentAlerts.length > 99 ? '99+' : state.urgentAlerts.length}
                </span>
              )}
            </button>

            <select
              aria-label="Currency"
              value={state.settings.currency}
              onChange={(e) => mutateGame((d) => { d.settings.currency = e.target.value as CurrencyCode; })}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs font-mono font-semibold"
            >
              {(['USD', 'EUR', 'GBP', 'NGN', 'JPY', 'SAR'] as CurrencyCode[]).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              aria-label="Background Theme"
              value={state.settings.theme}
              onChange={(e) => mutateGame((d) => { d.settings.theme = e.target.value as GameState['settings']['theme']; })}
              className="hidden sm:block rounded-lg border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900 px-2 py-1.5 text-xs font-semibold"
              title="Switch Background Theme"
            >
              <option value="cleanLight">Light Red</option>
              <option value="lightBlue">Light Blue</option>
              <option value="cleanDark">Dark</option>
            </select>

            <button
              onClick={() =>
                mutateGame((d) => {
                  d.settings.theme =
                    d.settings.theme === 'cleanDark'
                      ? 'cleanLight'
                      : d.settings.theme === 'cleanLight'
                      ? 'lightBlue'
                      : 'cleanDark';
                })
              }
              aria-label="Cycle theme"
              title="Cycle Theme (Light Red / Light Blue / Dark)"
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {state.settings.theme === 'cleanDark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              onClick={handleAdvanceDay}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              Advance Day
            </button>

            {notificationsOpen && (
              <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-11 z-50 w-[min(92vw,390px)] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-xs font-bold">Notifications &amp; Club Wire ({state.urgentAlerts.length})</span>
                  <div className="flex items-center gap-2">
                    {state.urgentAlerts.length > 0 && (
                      <button
                        onClick={() => mutateGame((d) => { d.urgentAlerts = []; })}
                        className="text-[11px] text-slate-500 hover:text-red-500"
                      >
                        Clear All
                      </button>
                    )}
                    <button onClick={() => setNotificationsOpen(false)} className="p-0.5 text-slate-500 hover:text-slate-900 dark:hover:text-white">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="max-h-96 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {state.urgentAlerts.length === 0 ? (
                    <div className="p-6 text-center text-slate-500">
                      No urgent alerts yet. Youth promotions, stadium expansions, expiring contracts, and prize money payouts appear here.
                    </div>
                  ) : (
                    state.urgentAlerts.slice(0, 40).map((al) => (
                      <button
                        key={al.id}
                        onClick={() => {
                          setNotificationsOpen(false);
                          if (al.relatedId && state.players[al.relatedId]) {
                            setOpenPlayerId(al.relatedId);
                          } else if (al.relatedId && state.clubs[al.relatedId]) {
                            setOpenClubId(al.relatedId);
                          } else if (al.relatedId && state.competitions.some((c) => c.id === al.relatedId)) {
                            setActiveTab('competitions');
                          } else if (al.type === 'international') {
                            setActiveTab('nationalTeams');
                          }
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors block"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{al.title}</span>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">{al.date}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{al.body}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto pb-20 lg:pb-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              nextMatch={nextMatch}
              onPlayMatch3D={(match, mode) => setActive3DMatch({ match, mode })}
              onQuickSimMatch={handleQuickSimMatch}
              onAdvanceDay={handleAdvanceDay}
              onAdvanceMatchday={handleAdvanceMatchday}
              onQuickSimSeason={handleQuickSimSeason}
              onBuyClub={(cid) => showToast(mutateGame((d) => buyClub(d, cid)).msg)}
              onSackManager={(cid) => showToast(mutateGame((d) => sackClubManager(d, cid)).msg)}
              onSignSponsor={(cid, offerId) => showToast(mutateGame((d) => signClubSponsor(d, cid, offerId)).msg)}
              onRenewContract={(pid) => showToast(mutateGame((d) => renewPlayerContract(d, pid, 3)).msg)}
              onUpgradeStadium={(cid) => showToast(mutateGame((d) => upgradeClubStadium(d, cid)).msg)}
              onRetireCareer={() => showToast(mutateGame((d) => retireUserCareer(d)).msg)}
              onOpenClub={setOpenClubId}
              onOpenPlayer={setOpenPlayerId}
              onOpenManager={setOpenManagerId}
              onNavigate={(tab) => setActiveTab(tab as NavTab)}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              state={state}
              onAdvanceDay={handleAdvanceDay}
              onAdvanceToMatchday={handleAdvanceMatchday}
              onOpenPlayer={setOpenPlayerId}
              onOpenClub={setOpenClubId}
            />
          )}

          {activeTab === 'squad' && (
            <SquadView
              state={state}
              onChangeFormation={(f: FormationId) => {
                if (ownerDelegated) {
                  showToast('Head Coach controls senior formations in Owner Mode.');
                  return;
                }
                mutateGame((d) => { d.clubs[d.userClubId].tacticId = f; }, `Formation changed to ${f}.`);
              }}
              onChangeMentality={(m) => {
                if (ownerDelegated) {
                  showToast('Head Coach controls senior mentality in Owner Mode.');
                  return;
                }
                mutateGame((d) => { d.clubs[d.userClubId].tacticMentality = m; });
              }}
              onChangeTacticalStyle={(s: TacticalStyle) => {
                if (ownerDelegated) {
                  showToast('Head Coach controls senior tactical playstyle in Owner Mode.');
                  return;
                }
                mutateGame(
                  (d) => updateTeamTactics(d, d.userClubId, d.clubs[d.userClubId].tacticId, d.clubs[d.userClubId].tacticMentality, s),
                  `Tactical style set to ${s}.`
                );
              }}
              onUpdateRoles={(roles) => mutateGame((d) => { d.clubs[d.userClubId].roles = roles; }, 'Club roles updated.')}
              onOpenPlayer={setOpenPlayerId}
              onRenewContract={(pid) => showToast(mutateGame((d) => renewPlayerContract(d, pid, 3)).msg)}
              onReleasePlayer={(pid) => {
                if (ownerDelegated) {
                  showToast('Head Coach handles senior squad releases in Owner Mode.');
                  return;
                }
                showToast(mutateGame((d) => releasePlayer(d, pid)).msg);
              }}
            />
          )}

          {activeTab === 'players' && (
            <PlayersRatingsView
              state={state}
              onOpenPlayer={setOpenPlayerId}
              onOpenClub={setOpenClubId}
            />
          )}

          {activeTab === 'createPlayer' && (
            <CreatePlayerView
              state={state}
              onCreatePlayer={(input) => {
                const res = mutateGame((d) => createCustomPlayer(d, input));
                showToast(res.msg);
                if (res.ok && res.playerId) setOpenPlayerId(res.playerId);
              }}
              onOpenPlayer={setOpenPlayerId}
            />
          )}

          {activeTab === 'academy' && (
            <YouthAcademyView
              state={state}
              onRefreshScout={(filter) =>
                mutateGame(
                  (d) => {
                    refreshYouthScoutBatch(d, d.userClubId, filter);
                  },
                  `Scouted 8 prospects (${filter?.countryCode && filter.countryCode !== 'ALL' ? filter.countryCode : 'World'} · ${filter?.position && filter.position !== 'ALL' ? filter.position : 'All Pos'})!`
                )
              }
              onRecruitTargetedYouth={(countryCode, position) =>
                showToast(mutateGame((d) => recruitTargetedYouth(d, d.userClubId, countryCode, position)).msg)
              }
              onSignProspect={(pid) => showToast(mutateGame((d) => signScoutProspect(d, d.userClubId, pid)).msg)}
              onPromoteYouth={(pid) => showToast(mutateGame((d) => promoteYouthPlayer(d, d.userClubId, pid)).msg)}
              onUpgradeAcademy={() => showToast(mutateGame((d) => upgradeClubAcademy(d, d.userClubId)).msg)}
              onUpgradeStadium={() => showToast(mutateGame((d) => upgradeClubStadium(d, d.userClubId)).msg)}
              onOpenPlayer={setOpenPlayerId}
            />
          )}

          {activeTab === 'standings' && (
            <StandingsDossierView
              state={state}
              onOpenClub={setOpenClubId}
              onOpenPlayer={setOpenPlayerId}
              onPlayMatch={(match, mode) => setActive3DMatch({ match, mode })}
              onQuickSimMatch={handleQuickSimMatch}
            />
          )}

          {activeTab === 'competitions' && (
            <CompetitionsView
              state={state}
              onOpenClub={setOpenClubId}
              onOpenPlayer={setOpenPlayerId}
              onPlayMatch={(match, mode) => setActive3DMatch({ match, mode })}
              onQuickSimMatch={handleQuickSimMatch}
            />
          )}

          {activeTab === 'nationalTeams' && (
            <NationalTeamView
              state={state}
              onUpdateTactics={(nationId, tacticId, mentality, tacticalStyle) =>
                mutateGame(
                  (d) => updateTeamTactics(d, nationId, tacticId, mentality, tacticalStyle),
                  `Updated national team tactics (${tacticId} · ${mentality}).`
                )
              }
              onAppointNationalCoach={(nationId, coachId) =>
                showToast(mutateGame((d) => appointNationalTeamCoach(d, nationId, coachId)).msg)
              }
              onTakeChargeNationalTeam={(nationId) =>
                mutateGame((d) => {
                  d.userNationalTeamId = nationId;
                  if (!d.careerMode || d.careerMode === 'club') d.careerMode = 'dual';
                  const nt = d.nationalTeams?.[nationId];
                  if (nt) {
                    const userCoachId = `co_nt_user_${nt.code}`;
                    if (!d.coaches[userCoachId]) {
                      d.coaches[userCoachId] = {
                        id: userCoachId,
                        name: d.userCoachName,
                        age: 37,
                        retirementAge: 68,
                        nationality: nt.code,
                        clubId: null,
                        nationalTeamId: nt.id,
                        reputation: nt.reputation,
                        tacticalStyle: 'Gegenpress',
                        preferredFormation: nt.tacticId,
                        stats: { coaching: 85, tactics: 86, manManagement: 86, youthDev: 82 },
                        boardConfidence: 90,
                        isFormerPlayer: false,
                        pastClubs: [],
                        trophies: [],
                        awards: [],
                        status: 'active',
                      };
                    }
                    appointNationalTeamCoach(d, nationId, userCoachId);
                  }
                }, `Appointed as head coach of ${state.nationalTeams?.[nationId]?.name ?? 'National Team'}!`)
              }
              onRunCallUps={() => {
                const res = mutateGame((d) => callUpPlayersForInternationalWindow(d, 'FIFA International Window'));
                showToast(`FIFA Call-Ups announced for ${res.count} nations (${res.userClubCalledCount} from your club)!`);
              }}
              onPlayMatch={(match, mode) => setActive3DMatch({ match, mode })}
              onQuickSimMatch={handleQuickSimMatch}
              onOpenPlayer={setOpenPlayerId}
              onOpenManager={setOpenManagerId}
              onOpenClub={setOpenClubId}
            />
          )}

          {activeTab === 'perfRankings' && (
            <LeaderboardsView state={state} forcedTab="performance" onOpenPlayer={setOpenPlayerId} onOpenClub={setOpenClubId} />
          )}

          {activeTab === 'ratingRankings' && (
            <LeaderboardsView state={state} forcedTab="rating" onOpenPlayer={setOpenPlayerId} onOpenClub={setOpenClubId} />
          )}

          {activeTab === 'leaderboards' && (
            <LeaderboardsView state={state} forcedTab="stats" onOpenPlayer={setOpenPlayerId} onOpenClub={setOpenClubId} />
          )}

          {activeTab === 'awards' && (
            <AwardsGalaView
              state={state}
              onOpenPlayer={setOpenPlayerId}
              onOpenClub={setOpenClubId}
              onOpenManager={setOpenManagerId}
            />
          )}

          {activeTab === 'transfers' && (
            <TransfersDealsView
              state={state}
              onExecuteTransfer={handleExecuteTransfer}
              onRespondOffer={(offerId, accept) => {
                if (isOwnerDelegatedClub(stateRef.current, stateRef.current.userClubId)) {
                  showToast('Head Coach handles incoming bids in Owner Mode.');
                  return;
                }
                const msg = mutateGame((d) => {
                  const off = d.transferOffers.find((o) => o.id === offerId);
                  if (!off) return '';
                  if (accept) {
                    const res = executeTransfer(d, off.playerId, off.toClubId, off.feeUsd, off.type);
                    off.status = res.refused ? 'refusedByPlayer' : 'accepted';
                    return res.msg;
                  }
                  off.status = 'rejected';
                  return 'Transfer offer rejected.';
                });
                if (msg) showToast(msg);
              }}
              onHireCoach={(coachId, targetClubId) => showToast(mutateGame((d) => hireCoach(d, targetClubId ?? d.userClubId, coachId)).msg)}
              onSackManager={(clubId) => showToast(mutateGame((d) => sackClubManager(d, clubId)).msg)}
              onSimulateMarketDay={() => {
                const res = mutateGame((d) => simulateMarketDay(d));
                showToast(`Market day complete: ${res.dealsCount} AI deal(s) & ${res.bidsCount} new bid(s).`);
              }}
              onOpenPlayer={setOpenPlayerId}
              onOpenClub={setOpenClubId}
              onOpenManager={setOpenManagerId}
            />
          )}

          {activeTab === 'social' && (
            <SocialFeedView
              state={state}
              onLikePost={(id) =>
                mutateGame((d) => {
                  const post = d.socialFeed.find((p) => p.id === id);
                  if (!post) return;
                  post.likedByUser = !post.likedByUser;
                  post.likes += post.likedByUser ? 1 : -1;
                })
              }
              onOpenClub={setOpenClubId}
              onOpenPlayer={setOpenPlayerId}
              onOpenManager={setOpenManagerId}
            />
          )}

          {activeTab === 'editor' && (
            <EditorSettingsView
              state={state}
              initialEditPlayerId={editorPlayerId}
              onUpdateState={mutateGame}
              onReplaceState={replaceGame}
              onUpdateClubLogo={(clubId, dataUri) =>
                showToast(mutateGame((d) => updateClubCustomLogo(d, clubId, dataUri)).msg)
              }
              onUpdateCompLogo={(compId, dataUri) =>
                showToast(mutateGame((d) => updateCompetitionCustomLogo(d, compId, dataUri)).msg)
              }
              onExportDatapack={() => exportJsonDatapack(state)}
              onImportDatapack={(raw) => {
                const res = mutateGame((d) => applyJsonDatapack(d, raw));
                showToast(res.msg);
                return res;
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav (Portrait friendly, ≤ 15% height!) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0E131B]/95 py-2 px-1">
        {NAV_ITEMS.slice(0, 5).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex flex-col items-center gap-0.5 text-[10px] font-medium px-2 ${
              activeTab === id ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span className="truncate max-w-[60px]">{label.split(' ')[0]}</span>
          </button>
        ))}
      </nav>

      {/* Global Toast */}
      {toast && (
        <div className="fixed bottom-16 lg:bottom-6 right-4 z-50 rounded-lg border border-emerald-500/40 bg-slate-900 text-white px-4 py-2.5 text-xs font-medium shadow-lg max-w-sm">
          {toast}
        </div>
      )}

      {/* Unified Text / 2D / 3D Match Engine Overlay (placed before Dossier Modals so tapped clubs/players render on top) */}
      {active3DMatch && resolvedActiveMatch && (
        <Match3DView
          match={active3DMatch.match}
          homeClub={resolvedActiveMatch.homeClub}
          awayClub={resolvedActiveMatch.awayClub}
          homeLineup={resolvedActiveMatch.homeLineup}
          awayLineup={resolvedActiveMatch.awayLineup}
          homeSuspended={resolvedActiveMatch.homeSuspended}
          awaySuspended={resolvedActiveMatch.awaySuspended}
          userSide={
            active3DMatch.match.awayId === state.userClubId ||
            active3DMatch.match.awayId === state.userNationalTeamId
              ? 'away'
              : 'home'
          }
          initialMode={active3DMatch.mode}
          tacticsLockedByOwner={!active3DMatch.match.isInternational && ownerDelegated}
          coachName={userClub.coachId ? state.coaches[userClub.coachId]?.name : undefined}
          onUpdateTactics={(teamId, tacticId, mentality, tacticalStyle) =>
            mutateGame((d) => updateTeamTactics(d, teamId, tacticId, mentality, tacticalStyle))
          }
          onOpenClub={setOpenClubId}
          onOpenPlayer={setOpenPlayerId}
          onFinish={handleFinish3DMatch}
          onClose={() => setActive3DMatch(null)}
        />
      )}

      {/* Global Player Dossier Modal */}
      {openedPlayer && (
        <PlayerModal
          player={openedPlayer}
          state={state}
          onClose={() => setOpenPlayerId(null)}
          onOpenClub={(cid) => setOpenClubId(cid)}
          onOpenPlayer={(pid) => setOpenPlayerId(pid)}
          onOfferTransfer={(pid) => {
            const p = state.players[pid];
            handleExecuteTransfer(pid, p?.clubId ? p.value : 0, 'permanent');
            setOpenPlayerId(null);
          }}
          onRenewContract={(pid) => showToast(mutateGame((d) => renewPlayerContract(d, pid, 3)).msg)}
          onRelease={(pid) => {
            if (ownerDelegated) {
              showToast('Head Coach handles senior releases in Owner Mode.');
              return;
            }
            showToast(mutateGame((d) => releasePlayer(d, pid)).msg);
          }}
          onApproveTransferRequest={(pid) => {
            if (ownerDelegated) {
              showToast('Head Coach manages transfer requests in Owner Mode.');
              return;
            }
            showToast(mutateGame((d) => approveTransferRequest(d, pid)).msg);
          }}
          onHoldTalks={(pid) => {
            if (ownerDelegated) {
              showToast('Head Coach manages transfer talks in Owner Mode.');
              return;
            }
            showToast(mutateGame((d) => resolveTransferRequestTalks(d, pid)).msg);
          }}
          onRequestExit={(pid) => {
            if (ownerDelegated) {
              showToast('Head Coach manages exit talks in Owner Mode.');
              return;
            }
            showToast(mutateGame((d) => triggerPlayerTransferRequest(d, pid)).msg);
          }}
          onEdit={
            editorLocked
              ? undefined
              : (pid) => {
                  setEditorPlayerId(pid);
                  setActiveTab('editor');
                }
          }
        />
      )}

      {/* Global Club Dossier Modal */}
      {openedClub && (
        <ClubModal
          club={openedClub}
          state={state}
          onClose={() => setOpenClubId(null)}
          onOpenPlayer={(pid) => setOpenPlayerId(pid)}
          onOpenClub={(cid) => setOpenClubId(cid)}
          onOpenManager={(mid) => setOpenManagerId(mid)}
          onBuyClub={(cid) => showToast(mutateGame((d) => buyClub(d, cid)).msg)}
          onSackManager={(cid) => showToast(mutateGame((d) => sackClubManager(d, cid)).msg)}
          onHireCoachForClub={(cid, coachId) => showToast(mutateGame((d) => hireCoach(d, cid, coachId)).msg)}
          onSwitchClub={(cid) => showToast(mutateGame((d) => switchActiveClub(d, cid)).msg)}
          onUpgradeStadium={(cid) => showToast(mutateGame((d) => upgradeClubStadium(d, cid)).msg)}
          onSignSponsor={(cid, oid) => showToast(mutateGame((d) => signClubSponsor(d, cid, oid)).msg)}
        />
      )}

      {/* Global Manager Dossier Modal */}
      {openedManager && (
        <ManagerModal
          coach={openedManager}
          state={state}
          onClose={() => setOpenManagerId(null)}
          onOpenClub={(cid) => setOpenClubId(cid)}
          onOpenManager={(cid) => setOpenManagerId(cid)}
          onHireCoach={(coachId, targetClubId) => showToast(mutateGame((d) => hireCoach(d, targetClubId ?? d.userClubId, coachId)).msg)}
          onSackManager={(cid) => showToast(mutateGame((d) => sackClubManager(d, cid)).msg)}
        />
      )}

      {/* New Career Setup Modal (opened via button only) */}
      {newSaveOpen && (
        <NewSaveModal
          currentState={state}
          onStartCareer={(freshState, msg) => {
            replaceGame(freshState, msg);
            setActiveTab(freshState.careerMode === 'nationalTeam' ? 'nationalTeams' : 'dashboard');
          }}
          onClose={() => setNewSaveOpen(false)}
        />
      )}
    </div>
  );
}
