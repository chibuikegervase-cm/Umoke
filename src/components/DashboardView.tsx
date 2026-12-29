import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Crown,
  Eye,
  FileText,
  Flag,
  Handshake,
  LayoutGrid,
  Play,
  Shield,
  ShieldAlert,
  Trophy,
  UserMinus,
  Users,
} from 'lucide-react';
import type { GameState, Match, PlayMode } from '../types/game';
import { getCrestDataUri } from '../assets/offline/crests';
import { getFlagDataUri } from '../assets/offline/flags';
import { SPONSOR_OFFERS_CATALOG } from '../data/competitionsSeed';
import { formatMoney } from '../engine/currency';
import { getBannedPlayersList, getClubTakeoverPrice, isUserClubOwner, resolveMatchSides } from '../engine/simulation';

interface DashboardViewProps {
  state: GameState;
  nextMatch: Match | null;
  onPlayMatch3D: (match: Match, mode: PlayMode) => void;
  onQuickSimMatch: (match: Match) => void;
  onAdvanceDay: () => void;
  onAdvanceMatchday: () => void;
  onQuickSimSeason: () => void;
  onBuyClub?: (clubId: string) => void;
  onSackManager?: (clubId: string) => void;
  onSignSponsor?: (clubId: string, offerId: string) => void;
  onRenewContract?: (playerId: string) => void;
  onUpgradeStadium?: (clubId: string) => void;
  onRetireCareer?: () => void;
  onOpenClub: (clubId: string) => void;
  onOpenPlayer: (playerId: string) => void;
  onOpenManager?: (coachId: string) => void;
  onNavigate: (tab: string) => void;
}

export function DashboardView({
  state,
  nextMatch,
  onPlayMatch3D,
  onQuickSimMatch,
  onAdvanceDay,
  onAdvanceMatchday,
  onQuickSimSeason,
  onBuyClub,
  onSackManager,
  onSignSponsor,
  onRenewContract,
  onUpgradeStadium,
  onRetireCareer,
  onOpenClub,
  onOpenPlayer,
  onOpenManager,
  onNavigate,
}: DashboardViewProps) {
  const [sponsorDrawerOpen, setSponsorDrawerOpen] = useState(false);
  const [confirmRetire, setConfirmRetire] = useState(false);
  const [spectateMatchId, setSpectateMatchId] = useState<string>('');

  const club = state.clubs[state.userClubId];
  const coach = club.coachId ? state.coaches[club.coachId] : undefined;
  const userOwned = isUserClubOwner(state, club.id);
  const takeoverPrice = getClubTakeoverPrice(state, club.id);
  const personalFunds = state.userPersonalFundsUsd ?? 500_000_000;
  const league = state.leagues.find((l) => l.id === club.leagueId);
  const myRow = league?.table.find((r) => r.clubId === club.id);
  const myRank = league ? league.table.findIndex((r) => r.clubId === club.id) + 1 : 0;
  const squad = club.rosterIds.map((id) => state.players[id]).filter(Boolean);
  const squadValue = squad.reduce((s, p) => s + p.value, 0);
  const expiringPlayers = squad
    .filter((p) => !p.isRetired && p.contractYears <= 1)
    .sort((a, b) => a.contractYears - b.contractYears || b.ovr - a.ovr);
  const { currency, exchangeRates } = state.settings;

  const upcomingGlobalFixtures = state.fixtures
    .filter((f) => !f.played)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 24);
  const featuredSpectateMatch =
    upcomingGlobalFixtures.find((f) => f.id === spectateMatchId) ?? upcomingGlobalFixtures[0] ?? null;

  const activeMatch = state.isUserRetired ? featuredSpectateMatch : nextMatch;
  const resolvedNext = activeMatch ? resolveMatchSides(state, activeMatch) : null;
  const homeSide = resolvedNext?.homeClub;
  const awaySide = resolvedNext?.awayClub;

  const userNt = state.userNationalTeamId ? state.nationalTeams?.[state.userNationalTeamId] : undefined;
  const latestCallUp = state.internationalCallUps?.[0];
  const calledFromMyClub = (state.internationalCallUps ?? [])
    .slice(0, 40)
    .reduce((acc, cu) => acc + cu.userClubPlayerIds.length, 0);

  const recentRetirees = state.retirementAnnouncements.slice(0, 6);
  const activeSponsors = club.sponsors ?? [];
  const totalSponsorIncome = activeSponsors.reduce((s, d) => s + d.annualValueUsd, 0);
  const myClubBans = getBannedPlayersList(state, { clubId: club.id });
  const globalBans = getBannedPlayersList(state, { limit: 12 }).filter((b) => b.club?.id !== club.id);

  return (
    <div className="space-y-6">
      {/* Retired Career & World Spectator HUD */}
      {state.isUserRetired && (
        <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Eye className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                  World Spectator Mode · Retired Legend ({state.userCoachName})
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 mt-0.5">
                  You stepped away from active touchline duties in {state.retiredCareerSummary?.retiredSeason ?? state.settings.seasonLabel}. Watch transfers, Ballon d&apos;Or galas, youth breakthroughs, and live 3D/2D/Text matches unfold anywhere in the world.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-mono tabular-nums">
              <div className="rounded-lg border border-amber-500/30 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5">
                <div className="text-[10px] text-slate-500">Seasons</div>
                <div className="font-bold">{state.retiredCareerSummary?.seasonsManaged ?? state.settings.seasonNumber}</div>
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5">
                <div className="text-[10px] text-slate-500">Trophies</div>
                <div className="font-bold text-amber-600 dark:text-amber-400">{state.retiredCareerSummary?.trophiesWon ?? 0}</div>
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5">
                <div className="text-[10px] text-slate-500">Clubs Managed</div>
                <div className="font-bold">{state.retiredCareerSummary?.clubsManaged.length ?? 1}</div>
              </div>
            </div>
          </div>

          {upcomingGlobalFixtures.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-amber-500/25 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Pick Any World Match to Spectate:</span>
              <select
                value={featuredSpectateMatch?.id ?? ''}
                onChange={(e) => setSpectateMatchId(e.target.value)}
                className="flex-1 min-w-[220px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
              >
                {upcomingGlobalFixtures.map((fx) => {
                  const sides = resolveMatchSides(state, fx);
                  if (!sides) return null;
                  return (
                    <option key={fx.id} value={fx.id}>
                      {fx.date} · {fx.competitionName} — {sides.homeClub.shortName} vs {sides.awayClub.shortName}
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>
      )}

      {/* National Team Manager Banner (when managing a National Team or Dual Career) */}
      {!state.isUserRetired && userNt && (
        <div className="rounded-xl border border-sky-500/35 bg-sky-500/8 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src={getFlagDataUri(userNt.code)} alt={userNt.name} className="h-7 w-10 rounded-[2px] object-cover shrink-0 shadow-sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-300">
                <Flag className="h-3.5 w-3.5 shrink-0" />
                <span>National Team Head Coach · {userNt.name}</span>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-mono tabular-nums">
                FIFA Rank #{userNt.fifaRanking} · {userNt.tacticId} ({userNt.tacticMentality}) · {userNt.squadIds.length}-Man Call-Up Squad
              </div>
            </div>
          </div>
          <button
            onClick={() => onNavigate('nationalTeams')}
            className="flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
          >
            National Team & Call-Ups <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Season-Start Retirement Roll Call Banner (ALL Clubs) */}
      {state.retirementAnnouncements.length > 0 && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/8 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                Class of {state.settings.seasonLabel} · Global Retirement Roll Call
              </div>
              <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-200">
                <strong>{state.retirementAnnouncements.length}</strong> players across all global clubs announced their final season (ages 33–35). Retirees can become managers or buy clubs.
              </p>
            </div>
            <button
              onClick={() => onNavigate('awards')}
              className="flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0"
            >
              View Gala Tribute <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-3">
            {recentRetirees.map((r) => {
              const p = state.players[r.playerId];
              const rc = state.clubs[r.clubId];
              if (!p || !rc) return null;
              return (
                <button
                  key={r.playerId}
                  onClick={() => onOpenPlayer(p.id)}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] px-2.5 py-1.5 text-xs hover:border-amber-500/60 transition-colors"
                >
                  <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px]" />
                  <span className="font-medium">{p.name}</span>
                  <span className="text-slate-400">({rc.shortName}, {p.age})</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Split: Next Matchday / Spectator Launcher + Calendar Actions */}
      <div className="grid lg:grid-cols-3 gap-5 items-stretch">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium">
                {activeMatch ? activeMatch.competitionName : 'Season Complete'}
                {activeMatch?.stageLabel ? ` · ${activeMatch.stageLabel}` : ''}
                {state.isUserRetired && activeMatch ? ' · Spectating' : ''}
              </span>
              {activeMatch && <span className="font-mono tabular-nums">Round {activeMatch.round} · {activeMatch.date}</span>}
            </div>

            {activeMatch && homeSide && awaySide ? (
              <div className="mt-5 flex items-center justify-around gap-4 py-2">
                <button
                  onClick={() => !activeMatch.isInternational && state.clubs[homeSide.id] && onOpenClub(homeSide.id)}
                  className={`flex flex-col items-center gap-2 group ${activeMatch.isInternational ? 'cursor-default' : ''}`}
                >
                  {activeMatch.isInternational ? (
                    <img
                      src={getFlagDataUri(activeMatch.homeFlagCode ?? homeSide.countryCode)}
                      alt={homeSide.name}
                      className="h-14 w-20 rounded object-cover shadow-sm"
                    />
                  ) : (
                    <img src={getCrestDataUri(homeSide)} alt={homeSide.name} className="h-16 w-16 object-contain transition-transform group-hover:scale-105" />
                  )}
                  <span className="font-bold text-sm text-center group-hover:text-emerald-600 dark:group-hover:text-emerald-400">{homeSide.name}</span>
                  <span className="text-xs text-slate-500">
                    {activeMatch.neutralVenue ?? homeSide.stadium.name}
                    {activeMatch.neutralVenueCapacity
                      ? ` (${activeMatch.neutralVenueCapacity.toLocaleString()})`
                      : ` (${homeSide.stadium.capacity.toLocaleString()})`}
                  </span>
                </button>
                <div className="text-center">
                  <div className="font-mono text-xs text-slate-400">VS</div>
                  <div className="mt-1 text-lg font-bold tracking-tight">
                    {state.isUserRetired ? 'Watch Live' : activeMatch.isInternational ? 'International' : 'Matchday'}
                  </div>
                </div>
                <button
                  onClick={() => !activeMatch.isInternational && state.clubs[awaySide.id] && onOpenClub(awaySide.id)}
                  className={`flex flex-col items-center gap-2 group ${activeMatch.isInternational ? 'cursor-default' : ''}`}
                >
                  {activeMatch.isInternational ? (
                    <img
                      src={getFlagDataUri(activeMatch.awayFlagCode ?? awaySide.countryCode)}
                      alt={awaySide.name}
                      className="h-14 w-20 rounded object-cover shadow-sm"
                    />
                  ) : (
                    <img src={getCrestDataUri(awaySide)} alt={awaySide.name} className="h-16 w-16 object-contain transition-transform group-hover:scale-105" />
                  )}
                  <span className="font-bold text-sm text-center group-hover:text-emerald-600 dark:group-hover:text-emerald-400">{awaySide.name}</span>
                  <span className="text-xs text-slate-500">{awaySide.shortName}</span>
                </button>
              </div>
            ) : (
              <div className="py-8 text-center text-sm text-slate-500">All scheduled matches completed. Advance to roll into next season.</div>
            )}

            {activeMatch && homeSide && awaySide && (
              <div className="mt-3 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/75 dark:bg-rose-950/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-2 font-mono">
                  <span className="font-bold text-rose-700 dark:text-rose-300">
                    {homeSide.shortName} {homeSide.tacticId}
                  </span>
                  <span className="text-slate-400">({homeSide.tacticalStyle ?? 'balanced'})</span>
                  <span className="text-slate-400">vs</span>
                  <span className="font-bold text-rose-700 dark:text-rose-300">
                    {awaySide.shortName} {awaySide.tacticId}
                  </span>
                  <span className="text-slate-400">({awaySide.tacticalStyle ?? 'balanced'})</span>
                </div>
                <span className="text-slate-600 dark:text-slate-300">
                  Cards: 5Y = 1m ban · 2Y Red = 1m · Red = 2m · Full lineups &amp; roles open before kickoff
                </span>
              </div>
            )}
          </div>

          {activeMatch && (
            <div className="mt-5 flex flex-wrap items-center gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => onPlayMatch3D(activeMatch, state.isUserRetired ? 'manage3D' : 'playable3D')}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" /> {state.isUserRetired ? 'Watch 3D Match' : 'Play 3D'}
              </button>
              <button
                onClick={() => onPlayMatch3D(activeMatch, 'sim2D')}
                className="flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <LayoutGrid className="h-3.5 w-3.5" /> 2D Pitch Sim
              </button>
              <button
                onClick={() => onPlayMatch3D(activeMatch, 'simText')}
                className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <FileText className="h-3.5 w-3.5" /> Text Sim
              </button>
              {!state.isUserRetired && (
                <button
                  onClick={() => onPlayMatch3D(activeMatch, 'manage3D')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Manage 3D
                </button>
              )}
              <button
                onClick={() => onQuickSimMatch(activeMatch)}
                className="ml-auto rounded-lg border border-emerald-500/40 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 whitespace-nowrap shrink-0"
              >
                Quick Sim
              </button>
            </div>
          )}
        </div>

        {/* Calendar Progression Panel */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Calendar className="h-3.5 w-3.5" />
              Season {state.settings.seasonLabel}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{state.settings.currentDate}</div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {league?.name} · Rank <span className="font-mono font-bold text-slate-900 dark:text-white">#{myRank}</span>
            </p>
            {latestCallUp && (
              <button
                onClick={() => onNavigate('nationalTeams')}
                className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
              >
                <Flag className="h-3 w-3" />
                {calledFromMyClub > 0
                  ? `${calledFromMyClub} ${club.shortName} call-ups logged · View Call-Ups`
                  : `Latest Call-Up: ${latestCallUp.nationName} (${latestCallUp.date})`}
              </button>
            )}
          </div>
          <div className="space-y-2">
            <button
              onClick={onAdvanceDay}
              className="w-full rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 py-2 text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Advance 1 Day
            </button>
            <button
              onClick={onAdvanceMatchday}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {state.isUserRetired ? 'Sim to Next World Matchday' : 'Sim to Next Matchday'}
            </button>
            <button
              onClick={onQuickSimSeason}
              className="w-full rounded-lg border border-amber-500/40 text-amber-700 dark:text-amber-400 py-2 text-xs font-semibold hover:bg-amber-500/10"
            >
              Quick Sim Full Season → Gala
            </button>
          </div>
        </div>
      </div>

      {/* Ownership, Manager Authority & Career Retirement Bar */}
      {!state.isUserRetired && (
        <div className={`rounded-xl border px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
          userOwned
            ? 'border-amber-500/40 bg-amber-500/8'
            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821]'
        }`}>
          <div className="flex items-center gap-3 min-w-0 text-xs">
            <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
              userOwned ? 'bg-amber-500/20 text-amber-500' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
            }`}>
              <Crown className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm truncate">
                {userOwned ? `Owner Mode: You (${state.userCoachName})` : `Club Owner: ${club.ownerName}`}
                {' · '}
                {coach ? (
                  <button
                    onClick={() => onOpenManager && onOpenManager(coach.id)}
                    className="font-medium text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Head Coach: {coach.name}
                  </button>
                ) : (
                  <span className="font-normal text-slate-500 dark:text-slate-400">Head Coach: Vacant</span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {userOwned
                  ? `Wealth: ${formatMoney(personalFunds, currency, exchangeRates)} · Head Coach manages senior team, tactics & deals; you handle Player Roles, Youth Academy & Manager Hire/Sack.`
                  : `Your Wealth: ${formatMoney(personalFunds, currency, exchangeRates)} · Buy ${club.shortName} for ${formatMoney(takeoverPrice, currency, exchangeRates)} to transition into Club Owner.`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!userOwned && onBuyClub && (
              <button
                onClick={() => onBuyClub(club.id)}
                disabled={personalFunds < takeoverPrice}
                className="flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-45 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
              >
                <Crown className="h-3.5 w-3.5" />
                Buy {club.shortName} ({formatMoney(takeoverPrice, currency, exchangeRates)})
              </button>
            )}
            {userOwned && coach && onSackManager && (
              <button
                onClick={() => onSackManager(club.id)}
                className="flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 px-3.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400 whitespace-nowrap shrink-0 transition-colors"
              >
                <UserMinus className="h-3.5 w-3.5" />
                Sack Manager ({coach.name})
              </button>
            )}
            {userOwned && !coach && (
              <button
                onClick={() => onNavigate('transfers')}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                Appoint Free-Agent Manager
              </button>
            )}
            {onRetireCareer && !confirmRetire && (
              <button
                onClick={() => setConfirmRetire(true)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Eye className="h-3.5 w-3.5 text-amber-500" />
                Retire &amp; Watch World
              </button>
            )}
            {onRetireCareer && confirmRetire && (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => { setConfirmRetire(false); onRetireCareer(); }}
                  className="flex items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" /> Confirm Retire
                </button>
                <button
                  onClick={() => setConfirmRetire(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4-Column Club KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button onClick={() => onOpenClub(club.id)} className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 hover:border-emerald-500/50 transition-colors">
          <div className="text-xs text-slate-500 dark:text-slate-400">Club Money</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatMoney(club.budget, currency, exchangeRates)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Owner: {userOwned ? `You (${state.userCoachName})` : club.ownerName}</div>
        </button>

        <button onClick={() => onOpenClub(club.id)} className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 hover:border-emerald-500/50 transition-colors">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Squad Value</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">
            {formatMoney(squadValue, currency, exchangeRates)}
          </div>
          <div className="mt-1 text-xs text-slate-500">{squad.length} seniors · {club.youthIds.length} youth</div>
        </button>

        <button onClick={() => onNavigate('standings')} className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 hover:border-emerald-500/50 transition-colors">
          <div className="text-xs text-slate-500 dark:text-slate-400">Record (W / D / L)</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">
            <span className="text-emerald-600 dark:text-emerald-400">{myRow?.won ?? 0}</span>
            <span className="text-slate-400"> / </span>
            <span>{myRow?.drawn ?? 0}</span>
            <span className="text-slate-400"> / </span>
            <span className="text-red-600 dark:text-red-400">{myRow?.lost ?? 0}</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">{myRow?.points ?? 0} pts · {myRow?.zone === 'championsLeague' ? 'UCL Spot' : myRow?.zone ?? 'Safe'}</div>
        </button>

        <button onClick={() => onNavigate('academy')} className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 hover:border-emerald-500/50 transition-colors">
          <div className="text-xs text-slate-500 dark:text-slate-400">Stadium & Academy</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">
            {club.stadium.capacity.toLocaleString()} / Lv {club.youthAcademy.level}
          </div>
          <div className="mt-1 text-xs text-slate-500 truncate">{club.stadium.name}</div>
        </button>
      </div>

      {/* Stadium Expansion, Commercial Sponsors & Expiring Contracts Row */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Club Stadium & Expansion Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Building2 className="h-4 w-4 text-sky-500" />
                {club.stadium.name}
              </h3>
              <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">Lv {club.stadium.level}/5</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900/70 p-2.5">
                <div className="text-[11px] text-slate-500">Capacity / Max</div>
                <div className="font-mono font-bold tabular-nums text-sm">{club.stadium.capacity.toLocaleString()} / 100,000</div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900/70 p-2.5">
                <div className="text-[11px] text-slate-500">Roof &amp; Pitch</div>
                <div className="font-medium capitalize">{club.stadium.roofType} · {club.stadium.pitchCondition}%</div>
              </div>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-500 rounded-full transition-all"
                style={{ width: `${Math.min(100, Math.round((club.stadium.capacity / 100_000) * 100))}%` }}
              />
            </div>
          </div>
          {!state.isUserRetired && onUpgradeStadium && (
            <button
              onClick={() => onUpgradeStadium(club.id)}
              disabled={club.stadium.capacity >= 100_000 || club.budget < club.stadium.upgradeCostUsd}
              className="w-full rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 disabled:opacity-45 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 transition-colors"
            >
              {club.stadium.capacity >= 100_000
                ? 'Stadium Full Capacity (100,000)'
                : `Expand (+${Math.min(10_000, 100_000 - club.stadium.capacity).toLocaleString()} Seats · ${formatMoney(club.stadium.upgradeCostUsd, currency, exchangeRates)})`}
            </button>
          )}
        </div>

        {/* Commercial Sponsors Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Handshake className="h-4 w-4 text-emerald-500" />
                Club Sponsors ({activeSponsors.length})
              </h3>
              <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatMoney(totalSponsorIncome, currency, exchangeRates)}/yr
              </span>
            </div>
            <div className="mt-2.5 space-y-1.5 text-xs max-h-28 overflow-y-auto pr-1">
              {activeSponsors.length === 0 ? (
                <div className="text-slate-400 italic">No active commercial deals. Sign a sponsor below.</div>
              ) : (
                activeSponsors.map((sp) => (
                  <div key={sp.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-900/70 px-2.5 py-1.5">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{sp.name}</div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {(sp.category ?? 'shirt').toUpperCase()} · {sp.yearsRemaining}y left · {sp.bonusCondition}
                      </div>
                    </div>
                    <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                      {formatMoney(sp.annualValueUsd, currency, exchangeRates)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {!state.isUserRetired && onSignSponsor && (
            <button
              onClick={() => setSponsorDrawerOpen((v) => !v)}
              className="w-full rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition-colors"
            >
              {sponsorDrawerOpen ? 'Hide Sponsor Offers' : 'Sign / Upgrade Sponsor Deal'}
            </button>
          )}
        </div>

        {/* Expiring Contracts Alert Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <AlertTriangle className={`h-4 w-4 ${expiringPlayers.length > 0 ? 'text-amber-500' : 'text-slate-400'}`} />
                Expiring Contracts ({expiringPlayers.length})
              </h3>
              <span className="text-[11px] text-slate-500">{club.shortName} Squad</span>
            </div>
            <div className="mt-2.5 space-y-1.5 text-xs max-h-36 overflow-y-auto pr-1">
              {expiringPlayers.length === 0 ? (
                <div className="text-slate-400 italic py-2">All senior players are locked onto multi-year deals.</div>
              ) : (
                expiringPlayers.slice(0, 6).map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 px-2.5 py-1.5">
                    <button onClick={() => onOpenPlayer(p.id)} className="flex items-center gap-1.5 min-w-0 text-left hover:underline">
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400 shrink-0">{p.ovr}</span>
                      <span className="font-semibold truncate">{p.name}</span>
                      <span className="text-[10px] text-red-500 font-mono shrink-0">
                        {p.contractYears <= 0 ? 'EXP' : '1y'}
                      </span>
                    </button>
                    {!state.isUserRetired && onRenewContract && (
                      <button
                        onClick={() => onRenewContract(p.id)}
                        className="rounded bg-emerald-600 hover:bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white shrink-0"
                      >
                        Renew +3y
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Sponsor Catalog Drawer */}
      {sponsorDrawerOpen && !state.isUserRetired && onSignSponsor && (
        <div className="rounded-xl border border-emerald-500/35 bg-white dark:bg-[#121821] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Available Commercial Sponsor Offers ({club.name} · Rep {club.reputation})</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Signing pays 35% upfront advance immediately into Club Money and pays full annual value + bonuses at season end.
              </p>
            </div>
            <button onClick={() => setSponsorDrawerOpen(false)} className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white">
              Close
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {SPONSOR_OFFERS_CATALOG.map((offer) => {
              const eligible = club.reputation >= offer.minReputation;
              const alreadySigned = activeSponsors.some((s) => s.name === offer.name);
              const scaledAnnual = Math.round(offer.baseAnnualUsd * Math.max(0.65, club.reputation / 84));
              return (
                <div key={offer.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm">{offer.name}</span>
                      <span className="font-mono text-[10px] uppercase text-sky-600 dark:text-sky-400">{offer.category}</span>
                    </div>
                    <div className="mt-1 font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatMoney(scaledAnnual, currency, exchangeRates)}/yr · {offer.years} yrs
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      Bonus: {offer.bonusCondition} · Min Rep {offer.minReputation}
                    </div>
                  </div>
                  <button
                    disabled={!eligible || alreadySigned}
                    onClick={() => onSignSponsor(club.id, offer.id)}
                    className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 py-1.5 font-semibold text-white transition-colors"
                  >
                    {alreadySigned ? 'Active Partner' : eligible ? 'Sign Sponsor Deal' : `Requires Rep ${offer.minReputation}+`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Banned & Suspended Players Report (Your Club + Global) */}
      {(myClubBans.length > 0 || globalBans.length > 0) && (
        <div className="rounded-xl border border-red-300 dark:border-red-900/60 bg-red-50/90 dark:bg-red-950/25 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-red-700 dark:text-red-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Banned &amp; Suspended Players ({myClubBans.length + globalBans.length})
            </h3>
            <span className="text-[11px] text-slate-600 dark:text-slate-400">
              League: 5Y/3R · Continental: 3Y/2R · Cup &amp; Int&apos;l: 2Y/2-3R
            </span>
          </div>
          {myClubBans.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-red-700/80 dark:text-red-300/80">
                Your Club ({club.shortName})
              </div>
              <div className="flex flex-wrap gap-2">
                {myClubBans.map((b, i) => (
                  <button
                    key={`my_${b.player.id}_${b.compType}_${i}`}
                    onClick={() => onOpenPlayer(b.player.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-[#230e14] px-2.5 py-1 text-xs hover:border-red-500 transition-colors"
                  >
                    <strong className="font-semibold">{b.player.name}</strong>
                    <span className="font-mono font-bold text-red-600 dark:text-red-400">BAN {b.matches}m</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{b.compName} · {b.reason}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {globalBans.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Other Clubs (Latest Suspensions)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {globalBans.map((b, i) => (
                  <button
                    key={`gl_${b.player.id}_${b.compType}_${i}`}
                    onClick={() => onOpenPlayer(b.player.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-white/85 dark:bg-[#1f0e13] px-2 py-1 text-[11px] hover:border-red-400 transition-colors"
                  >
                    <span className="font-semibold">{b.player.name}</span>
                    {b.club && <span className="text-slate-400">({b.club.shortName})</span>}
                    <span className="font-mono font-bold text-red-600 dark:text-red-400">{b.matches}m</span>
                    <span className="text-[10px] text-slate-500">{b.compName}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Split: League Snapshot + Latest TerraceTalk Feed */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Shield className="h-4 w-4 text-emerald-500" />
              {league?.shortName} Snapshot
            </h3>
            <button onClick={() => onNavigate('standings')} className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline">
              Full Table & Fixtures
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {league?.table.slice(0, 6).map((row, i) => {
              const rc = state.clubs[row.clubId];
              return (
                <div
                  key={row.clubId}
                  onClick={() => onOpenClub(row.clubId)}
                  className="flex items-center justify-between py-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 px-1.5 rounded"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono w-4 text-slate-500 tabular-nums">{i + 1}</span>
                    <img src={getCrestDataUri(rc)} alt={rc.name} className="h-5 w-5 shrink-0" />
                    <span className={`truncate font-medium ${row.clubId === club.id ? 'text-emerald-600 dark:text-emerald-400 font-bold' : ''}`}>
                      {rc.name}
                    </span>
                    {row.zone === 'championsLeague' && <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400">UCL</span>}
                    {row.zone === 'champion' && <Trophy className="h-3 w-3 text-amber-500" />}
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                    <span className="text-slate-500">{row.won}-{row.drawn}-{row.lost}</span>
                    <span className="font-bold w-6 text-right">{row.points}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Users className="h-4 w-4 text-amber-500" />
              Latest TerraceTalk Wire
            </h3>
            <button onClick={() => onNavigate('social')} className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline">
              Open Feed
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {state.socialFeed.slice(0, 4).map((post) => {
              const pClub = post.clubId ? state.clubs[post.clubId] : undefined;
              const pAuthorPlayer = state.players[post.authorId];
              const pAuthorCoach = state.coaches[post.authorId];
              const pAuthorClub = state.clubs[post.authorId];
              const canAuthorClick = Boolean(pAuthorPlayer || (pAuthorCoach && onOpenManager) || pAuthorClub);
              return (
                <div key={post.id} className="py-2.5 first:pt-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {canAuthorClick ? (
                      <button
                        onClick={() => {
                          if (pAuthorPlayer) onOpenPlayer(pAuthorPlayer.id);
                          else if (pAuthorCoach && onOpenManager) onOpenManager(pAuthorCoach.id);
                          else if (pAuthorClub) onOpenClub(pAuthorClub.id);
                        }}
                        className="font-semibold text-slate-700 dark:text-slate-300 hover:underline text-left"
                      >
                        {post.authorName}
                      </button>
                    ) : (
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{post.authorName}</span>
                    )}
                    {pClub && !pAuthorClub && (
                      <>
                        <span>·</span>
                        <button onClick={() => onOpenClub(pClub.id)} className="text-sky-600 dark:text-sky-400 hover:underline font-medium">
                          {pClub.shortName}
                        </button>
                      </>
                    )}
                    <span>·</span>
                    <span>{post.date}</span>
                    {post.context === 'takeover' && <span className="text-amber-600 dark:text-amber-400 font-semibold">· Club Takeover</span>}
                    {post.context === 'callUp' && <span className="text-sky-600 dark:text-sky-400 font-semibold">· International Call-Up</span>}
                    {post.context === 'blockbusterTransfer' && <span className="text-emerald-600 dark:text-emerald-400 font-semibold">· $50M+ Deal</span>}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold leading-snug">{post.headline}</div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{post.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
