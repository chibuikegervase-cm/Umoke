import { useMemo, useState } from 'react';
import { Award, BarChart3, BellRing, Flag, Play, Shield, Trophy, UserCheck } from 'lucide-react';
import type { Club, CompetitionLeader, FormationId, GameState, Match, Player, PlayMode, TacticalStyle } from '../types/game';
import { getFlagDataUri } from '../assets/offline/flags';
import { getCrestDataUri } from '../assets/offline/crests';
import { getCompetitionLogoUri } from '../assets/offline/trophies';
import { FORMATION_LIST, FORMATIONS, TACTICAL_STYLE_LIST, TACTICAL_STYLES } from '../engine/formations';
import { getCompetitionCardRules, nationalTeamToClubFacade } from '../engine/simulation';
import { formatMoney } from '../engine/currency';
import { getNextDueSeasonLabel, isInternationalCompetitionDue } from '../data/competitionsSeed';
import { TacticsBoardMini } from './TacticsBoardMini';

interface NationalTeamViewProps {
  state: GameState;
  onUpdateTactics: (nationId: string, tacticId: FormationId, mentality: Club['tacticMentality'], tacticalStyle?: TacticalStyle) => void;
  onAppointNationalCoach: (nationId: string, coachId: string) => void;
  onTakeChargeNationalTeam: (nationId: string) => void;
  onRunCallUps: () => void;
  onPlayMatch: (match: Match, mode: PlayMode) => void;
  onQuickSimMatch: (match: Match) => void;
  onOpenPlayer: (playerId: string) => void;
  onOpenManager: (coachId: string) => void;
  onOpenClub?: (clubId: string) => void;
}

export function NationalTeamView({
  state,
  onUpdateTactics,
  onAppointNationalCoach,
  onTakeChargeNationalTeam,
  onRunCallUps,
  onPlayMatch,
  onQuickSimMatch,
  onOpenPlayer,
  onOpenManager,
  onOpenClub,
}: NationalTeamViewProps) {
  const nations = useMemo(
    () =>
      Object.values(state.nationalTeams ?? {}).sort(
        (a, b) => a.fifaRanking - b.fifaRanking
      ),
    [state.nationalTeams]
  );

  const [selectedNationId, setSelectedNationId] = useState<string>(
    state.userNationalTeamId ?? nations[0]?.id ?? 'nt_GB-ENG'
  );
  const [confedFilter, setConfedFilter] = useState<'ALL' | 'UEFA' | 'CAF' | 'CONMEBOL' | 'AFC' | 'CONCACAF'>('ALL');
  const [subTab, setSubTab] = useState<'squad' | 'callups' | 'coaches' | 'rules'>('squad');
  const [appointCoachId, setAppointCoachId] = useState<string>('');
  const ntCompetitions = useMemo(
    () => (state.competitions ?? []).filter((c) => c.category === 'nationalTeam'),
    [state.competitions]
  );
  const [selectedCompId, setSelectedCompId] = useState<string>(ntCompetitions[0]?.id ?? 'comp_world_cup');
  const [ntLeaderMode, setNtLeaderMode] = useState<'topScorers' | 'topAssists' | 'bestGk' | 'topMvps'>('topScorers');

  const filteredNations = useMemo(
    () => nations.filter((n) => confedFilter === 'ALL' || n.confederation === confedFilter),
    [nations, confedFilter]
  );

  const activeNation =
    (state.nationalTeams && state.nationalTeams[selectedNationId]) ??
    filteredNations[0] ??
    nations[0];

  const availableCoaches = useMemo(
    () =>
      Object.values(state.coaches)
        .filter((c) => !c.isRetired && c.status !== 'retired')
        .sort((a, b) => b.reputation - a.reputation),
    [state.coaches]
  );

  if (!activeNation) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-8 text-center text-sm text-slate-500">
        No national teams seeded.
      </div>
    );
  }

  const isUserNation = state.userNationalTeamId === activeNation.id;
  const activeCoach = activeNation.coachId ? state.coaches[activeNation.coachId] : undefined;
  const squadPlayers = activeNation.squadIds
    .map((id) => state.players[id])
    .filter((p) => Boolean(p && !p.isRetired));

  const nationFixtures = state.fixtures
    .filter((f) => f.isInternational && (f.homeId === activeNation.id || f.awayId === activeNation.id))
    .sort((a, b) => a.date.localeCompare(b.date));

  const startingXI: Player[] = (() => {
    const picked = activeNation.lineupIds
      .map((id) => state.players[id])
      .filter((p): p is Player => Boolean(p && !p.isRetired));
    for (const p of squadPlayers) {
      if (picked.length >= 11) break;
      if (!picked.some((x) => x.id === p.id)) picked.push(p);
    }
    return picked.slice(0, 11);
  })();

  const activeNationFacade = nationalTeamToClubFacade(activeNation);
  const intlCardRules = getCompetitionCardRules('international', activeNation.name);
  const activeNtComp = ntCompetitions.find((c) => c.id === selectedCompId) ?? ntCompetitions[0];
  const { currency, exchangeRates } = state.settings;
  const startYear = parseInt(state.settings.seasonLabel.slice(0, 4), 10) || 2026;

  const callUpFeed = state.internationalCallUps ?? [];

  return (
    <div className="space-y-5">
      {/* Header & Global International Call-Up Trigger */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-sky-600/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Flag className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight">National Teams & International Call-Ups</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage national squads, adjust tactics & formations, appoint national managers, and call up players for FIFA windows.
            </p>
          </div>
        </div>
        <button
          onClick={onRunCallUps}
          className="flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
        >
          <BellRing className="h-3.5 w-3.5" />
          Announce FIFA Call-Ups
        </button>
      </div>

      {/* Confederation Filter + Nation Strip */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1 w-fit">
          {(['ALL', 'UEFA', 'CAF', 'CONMEBOL', 'AFC', 'CONCACAF'] as const).map((c) => (
            <button
              key={c}
              onClick={() => setConfedFilter(c)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                confedFilter === c ? 'bg-white dark:bg-slate-900 shadow-sm font-semibold' : 'text-slate-500'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {filteredNations.map((nt) => {
            const isSelected = nt.id === activeNation.id;
            const isUser = nt.id === state.userNationalTeamId;
            return (
              <button
                key={nt.id}
                onClick={() => setSelectedNationId(nt.id)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isSelected
                    ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                    : isUser
                    ? 'border-emerald-500/50 bg-emerald-500/8'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <img src={getFlagDataUri(nt.code)} alt={nt.name} className="h-3 w-4 rounded-[1px]" />
                <span>{nt.name}</span>
                <span className="font-mono text-[10px] text-slate-400">#{nt.fifaRanking}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Nation Dossier */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={getFlagDataUri(activeNation.code)}
              alt={activeNation.name}
              className="h-12 w-18 rounded object-cover shadow-sm shrink-0"
            />
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{activeNation.confederation}</span>
                <span>·</span>
                <span className="font-mono tabular-nums">FIFA Rank #{activeNation.fifaRanking}</span>
                <span>·</span>
                <span className="font-mono tabular-nums">Rating {activeNation.reputation}</span>
              </div>
              <h3 className="text-xl font-bold mt-0.5">{activeNation.name}</h3>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2">
                <span>Head Coach:</span>
                {activeCoach ? (
                  <button
                    onClick={() => onOpenManager(activeCoach.id)}
                    className="font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    {activeCoach.name}
                  </button>
                ) : (
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">Vacant</span>
                )}
                {isUserNation && (
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">· Your National Team</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isUserNation && (
              <button
                onClick={() => onTakeChargeNationalTeam(activeNation.id)}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Coach {activeNation.name}
              </button>
            )}
          </div>
        </div>

        {/* National Team Head Coach Dossier Card (Managed Clubs & Trophies) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 flex flex-wrap items-start justify-between gap-4 text-xs">
          {activeCoach ? (
            <>
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] uppercase tracking-wide font-semibold text-slate-500">National Coach</span>
                  <img src={getFlagDataUri(activeCoach.nationality)} alt={activeCoach.nationality} className="h-3 w-4 rounded-[1px]" />
                  <button
                    onClick={() => onOpenManager(activeCoach.id)}
                    className="text-sm font-bold text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    {activeCoach.name}
                  </button>
                  <span className="text-slate-500">· {activeCoach.tacticalStyle} · {activeCoach.preferredFormation} · Rep {activeCoach.reputation}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span className="text-slate-500">Clubs Managed:</span>
                  {activeCoach.clubId && state.clubs[activeCoach.clubId] && (
                    <button
                      onClick={() => onOpenClub?.(activeCoach.clubId!)}
                      className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
                    >
                      <img src={getCrestDataUri(state.clubs[activeCoach.clubId])} alt={state.clubs[activeCoach.clubId].shortName} className="h-3.5 w-3.5 object-contain" />
                      {state.clubs[activeCoach.clubId].name} (Current)
                    </button>
                  )}
                  {activeCoach.pastClubs.map((pc, idx) => {
                    const pastClubObj = state.clubs[pc.clubId];
                    return pastClubObj ? (
                      <button
                        key={`${pc.clubId}_${idx}`}
                        onClick={() => onOpenClub?.(pastClubObj.id)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 hover:underline"
                      >
                        <img src={getCrestDataUri(pastClubObj)} alt={pastClubObj.shortName} className="h-3 w-3 object-contain" />
                        {pc.clubName} ({pc.fromSeason})
                      </button>
                    ) : (
                      <span key={`${pc.clubId}_${idx}`} className="text-slate-500">
                        {pc.clubName} ({pc.fromSeason})
                      </span>
                    );
                  })}
                  {!activeCoach.clubId && activeCoach.pastClubs.length === 0 && (
                    <span className="text-slate-400">National Team Specialist</span>
                  )}
                </div>
              </div>
              <div className="space-y-1 max-w-md">
                <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                  Coach Trophies ({activeCoach.trophies.length})
                </div>
                {activeCoach.trophies.length === 0 ? (
                  <div className="text-[11px] text-slate-400">No trophies won yet.</div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {activeCoach.trophies.slice(0, 6).map((tr, i) => (
                      <span key={i} className="rounded bg-amber-500/12 border border-amber-500/30 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-200">
                        {tr}
                      </span>
                    ))}
                    {activeCoach.trophies.length > 6 && (
                      <button onClick={() => onOpenManager(activeCoach.id)} className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline">
                        +{activeCoach.trophies.length - 6} more
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="text-amber-600 dark:text-amber-400 font-semibold">
              Head Coach position currently vacant for {activeNation.name}. Appoint a manager below.
            </div>
          )}
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap gap-1.5 pt-3 border-t border-slate-200 dark:border-slate-800">
          {[
            { id: 'squad', label: `Squad & Tactics (${squadPlayers.length})` },
            { id: 'coaches', label: `All Nations & Tactics (${nations.length})` },
            { id: 'rules', label: `Tournament Rules & Top 10 (${ntCompetitions.length})` },
            { id: 'callups', label: `Call-Up Feed (${callUpFeed.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as 'squad' | 'callups' | 'coaches' | 'rules')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === t.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {subTab === 'squad' && (
          <div className="space-y-5">
            {/* Live Formation, Tactical Style & Mentality Bar + Call Up Coach */}
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-emerald-500" /> Formation
                </span>
                <select
                  value={activeNation.tacticId}
                  onChange={(e) => onUpdateTactics(activeNation.id, e.target.value as FormationId, activeNation.tacticMentality, activeNation.tacticalStyle)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                >
                  {FORMATION_LIST.map((f) => (
                    <option key={f} value={f}>{FORMATIONS[f].label} ({FORMATIONS[f].style})</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Tactical Style</span>
                <select
                  value={activeNation.tacticalStyle ?? 'balanced'}
                  onChange={(e) => onUpdateTactics(activeNation.id, activeNation.tacticId, activeNation.tacticMentality, e.target.value as TacticalStyle)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                >
                  {TACTICAL_STYLE_LIST.map((ts) => (
                    <option key={ts} value={ts}>{TACTICAL_STYLES[ts].label}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Mentality</span>
                <select
                  value={activeNation.tacticMentality}
                  onChange={(e) => onUpdateTactics(activeNation.id, activeNation.tacticId, e.target.value as Club['tacticMentality'], activeNation.tacticalStyle)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 capitalize"
                >
                  <option value="defensive">Defensive</option>
                  <option value="balanced">Balanced</option>
                  <option value="attacking">Attacking</option>
                  <option value="allOut">All-Out Attack</option>
                </select>
              </label>

              <div className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Call Up Manager for {activeNation.name}</span>
                <div className="flex gap-1.5">
                  <select
                    value={appointCoachId || activeNation.coachId}
                    onChange={(e) => setAppointCoachId(e.target.value)}
                    className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                  >
                    {availableCoaches.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.nationality}, Rep {c.reputation})
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => {
                      const targetId = appointCoachId || availableCoaches[0]?.id;
                      if (targetId) onAppointNationalCoach(activeNation.id, targetId);
                    }}
                    className="rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 font-semibold text-white whitespace-nowrap shrink-0"
                  >
                    Call Up
                  </button>
                </div>
              </div>
            </div>

            {/* Visual Formation & Tactics Pitch + International Card Rules */}
            <div className="grid lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-7">
                <TacticsBoardMini
                  club={activeNationFacade}
                  lineup={startingXI}
                  onOpenPlayer={onOpenPlayer}
                  title={`${activeNation.name} Starting XI & Formation`}
                />
              </div>
              <div className="lg:col-span-5 space-y-3">
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/25 p-4 text-xs space-y-2">
                  <div className="font-bold flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                    <Shield className="h-3.5 w-3.5" /> Real-World International Card Rules
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-mono text-center">
                    <div className="rounded-lg border border-yellow-400/40 bg-yellow-400/10 py-1.5 px-1">
                      <div className="text-[10px] font-sans text-slate-500">Yellow Ban</div>
                      <div className="font-bold text-amber-700 dark:text-amber-300">{intlCardRules.yellowBanThreshold}Y = 1m</div>
                    </div>
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 py-1.5 px-1">
                      <div className="text-[10px] font-sans text-slate-500">2nd Yellow</div>
                      <div className="font-bold text-amber-700 dark:text-amber-300">{intlCardRules.doubleYellowBanMatches}m Ban</div>
                    </div>
                    <div className="rounded-lg border border-red-500/40 bg-red-500/10 py-1.5 px-1">
                      <div className="text-[10px] font-sans text-slate-500">Straight Red</div>
                      <div className="font-bold text-red-600 dark:text-red-400">{intlCardRules.straightRedBanMatches}m Ban</div>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">{intlCardRules.resetNote}</div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 text-xs space-y-2">
                  <div className="font-bold text-slate-700 dark:text-slate-200">Tactical Identity</div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                    <span>Formation: <strong className="font-mono text-emerald-600 dark:text-emerald-400">{FORMATIONS[activeNation.tacticId]?.label ?? activeNation.tacticId}</strong></span>
                    <span>Style: <strong>{TACTICAL_STYLES[activeNation.tacticalStyle ?? 'balanced']?.label ?? 'Balanced'}</strong></span>
                    <span className="capitalize">Mentality: <strong>{activeNation.tacticMentality}</strong></span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Called-up players retain their live club links, fitness, injuries, and international card bans.
                  </div>
                </div>
              </div>
            </div>

            {/* International Fixtures for Active Nation */}
            {nationFixtures.length > 0 && (
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Scheduled International Matches</h4>
                <div className="grid md:grid-cols-2 gap-3">
                  {nationFixtures.map((m) => {
                    const homeNt = state.nationalTeams?.[m.homeId];
                    const awayNt = state.nationalTeams?.[m.awayId];
                    if (!homeNt || !awayNt) return null;
                    return (
                      <div key={m.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-semibold">{m.competitionName}</span>
                          <span className="font-mono tabular-nums">{m.date}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs font-bold">
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            <img src={getFlagDataUri(homeNt.code)} alt={homeNt.name} className="h-3.5 w-5 rounded-[2px] shrink-0" />
                            <span className="truncate">{homeNt.name}</span>
                          </div>
                          <span className="font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 tabular-nums shrink-0">
                            {m.played ? `${m.homeGoals} – ${m.awayGoals}` : 'vs'}
                          </span>
                          <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1 text-right">
                            <span className="truncate">{awayNt.name}</span>
                            <img src={getFlagDataUri(awayNt.code)} alt={awayNt.name} className="h-3.5 w-5 rounded-[2px] shrink-0" />
                          </div>
                        </div>
                        {!m.played && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button
                              onClick={() => onPlayMatch(m, 'simText')}
                              className="rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Text
                            </button>
                            <button
                              onClick={() => onPlayMatch(m, 'sim2D')}
                              className="rounded border border-sky-500/40 px-2 py-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/10"
                            >
                              2D
                            </button>
                            <button
                              onClick={() => onPlayMatch(m, 'playable3D')}
                              className="flex items-center gap-1 rounded bg-emerald-600 hover:bg-emerald-500 px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              <Play className="h-2.5 w-2.5" /> 3D
                            </button>
                            <button
                              onClick={() => onQuickSimMatch(m)}
                              className="ml-auto rounded border border-emerald-500/40 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10"
                            >
                              Quick Sim
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Called-Up National Squad Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">Role</th>
                    <th className="px-3 py-2.5 text-left font-medium">Player</th>
                    <th className="px-3 py-2.5 text-left font-medium">Pos</th>
                    <th className="px-3 py-2.5 text-left font-medium">Club</th>
                    <th className="px-3 py-2.5 text-right font-medium">OVR</th>
                    <th className="px-3 py-2.5 text-right font-medium">Int. Caps</th>
                    <th className="px-4 py-2.5 text-right font-medium">Int. Goals</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {squadPlayers.map((p) => {
                    const isStarter = activeNation.lineupIds.includes(p.id);
                    const pClub = p.clubId ? state.clubs[p.clubId] : undefined;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => onOpenPlayer(p.id)}
                        className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-2.5 font-mono text-[11px]">
                          {isStarter ? (
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">XI</span>
                          ) : (
                            <span className="text-slate-400">SUB</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-semibold">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px]" />
                            <span>{p.name}</span>
                            {p.clubId === state.userClubId && (
                              <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400">· Your Club</span>
                            )}
                            {(p.suspendedMatches ?? 0) > 0 && (
                              <span className="rounded bg-red-600 text-white px-1 py-[1px] text-[9px] font-mono font-bold">
                                BAN {p.suspendedMatches}m
                              </span>
                            )}
                            {(p.injuryDays ?? 0) > 0 && (
                              <span className="rounded bg-amber-500 text-slate-950 px-1 py-[1px] text-[9px] font-mono font-bold">
                                INJ {p.injuryDays}d
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-500">{p.pos}</td>
                        <td className="px-3 py-2.5">
                          {pClub ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenClub?.(pClub.id);
                              }}
                              className="flex items-center gap-1.5 hover:underline text-left font-medium"
                            >
                              <img src={getCrestDataUri(pClub)} alt={pClub.name} className="h-4 w-4 object-contain shrink-0" />
                              <span className="truncate">{pClub.name}</span>
                            </button>
                          ) : (
                            <span className="text-slate-400">Free Agent</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">{p.ovr}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{p.internationalCaps ?? 0}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.internationalGoals ?? 0}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {subTab === 'callups' && (
          <div className="space-y-3">
            {callUpFeed.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No FIFA call-up announcements yet. Click "Announce FIFA Call-Ups" above or advance to the September international break.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-3">
                {callUpFeed.slice(0, 36).map((cu) => (
                  <div
                    key={cu.id}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      cu.isUserNationalTeam || cu.userClubPlayerIds.length > 0
                        ? 'border-sky-500/40 bg-sky-500/6'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-semibold">{cu.competitionName}</span>
                      <span className="font-mono tabular-nums">{cu.date}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <img src={getFlagDataUri(cu.nationCode)} alt={cu.nationName} className="h-4 w-6 rounded-[2px]" />
                      <div className="min-w-0">
                        <button
                          onClick={() => {
                            setSelectedNationId(cu.nationId);
                            setSubTab('squad');
                          }}
                          className="text-sm font-bold truncate hover:underline text-left block"
                        >
                          {cu.nationName}
                        </button>
                        <div className="text-[11px] text-slate-500 truncate">
                          Manager:{' '}
                          {state.coaches[cu.coachId] ? (
                            <button onClick={() => onOpenManager(cu.coachId)} className="font-semibold text-sky-600 dark:text-sky-400 hover:underline">
                              {cu.coachName}
                            </button>
                          ) : (
                            <span className="font-semibold">{cu.coachName}</span>
                          )}{' '}
                          · {cu.playerIds.length} Players Called Up
                        </div>
                      </div>
                    </div>
                    {cu.userClubPlayerIds.length > 0 && (
                      <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap gap-1.5">
                        {cu.userClubPlayerIds.map((pid) => {
                          const p = state.players[pid];
                          if (!p) return null;
                          return (
                            <button
                              key={pid}
                              onClick={() => onOpenPlayer(pid)}
                              className="rounded border border-sky-500/40 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:underline"
                            >
                              {p.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {subTab === 'coaches' && (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">FIFA</th>
                  <th className="px-3 py-2.5 text-left font-medium">National Team</th>
                  <th className="px-3 py-2.5 text-left font-medium">Formation &amp; Tactics</th>
                  <th className="px-3 py-2.5 text-left font-medium">Squad Stars &amp; Clubs</th>
                  <th className="px-3 py-2.5 text-left font-medium">Manager &amp; Trophies</th>
                  <th className="px-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {nations.map((nt) => {
                  const mgr = nt.coachId ? state.coaches[nt.coachId] : undefined;
                  const mgrClub = mgr?.clubId ? state.clubs[mgr.clubId] : undefined;
                  const ntStyle = TACTICAL_STYLES[nt.tacticalStyle ?? 'balanced']?.label ?? 'Balanced';
                  const topStars = nt.squadIds
                    .map((id) => state.players[id])
                    .filter((p): p is Player => Boolean(p && !p.isRetired))
                    .sort((a, b) => b.ovr - a.ovr)
                    .slice(0, 3);
                  return (
                    <tr key={nt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 align-top">
                      <td className="px-4 py-2.5 font-mono font-bold tabular-nums text-slate-500">#{nt.fifaRanking}</td>
                      <td className="px-3 py-2.5">
                        <button
                          onClick={() => {
                            setSelectedNationId(nt.id);
                            setSubTab('squad');
                          }}
                          className="flex items-center gap-2 font-semibold hover:underline text-left"
                        >
                          <img src={getFlagDataUri(nt.code)} alt={nt.name} className="h-3.5 w-5 rounded-[2px]" />
                          <span>{nt.name}</span>
                        </button>
                        <div className="text-[10px] text-slate-400 mt-0.5">{nt.confederation} · {nt.squadIds.length} Called Up</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{nt.tacticId}</div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300">{ntStyle}</div>
                        <div className="text-[10px] text-slate-400 capitalize">{nt.tacticMentality}</div>
                      </td>
                      <td className="px-3 py-2.5 min-w-[200px]">
                        <div className="space-y-1">
                          {topStars.map((sp) => {
                            const sClub = sp.clubId ? state.clubs[sp.clubId] : undefined;
                            return (
                              <div key={sp.id} className="flex items-center justify-between gap-2 text-[11px]">
                                <button onClick={() => onOpenPlayer(sp.id)} className="font-semibold hover:underline truncate text-left">
                                  {sp.name} <span className="font-mono text-slate-400">({sp.ovr})</span>
                                </button>
                                {sClub ? (
                                  <button
                                    onClick={() => onOpenClub?.(sClub.id)}
                                    className="inline-flex items-center gap-1 text-slate-500 hover:underline shrink-0"
                                    title={sClub.name}
                                  >
                                    <img src={getCrestDataUri(sClub)} alt={sClub.shortName} className="h-3.5 w-3.5 object-contain" />
                                    <span className="text-[10px]">{sClub.shortName}</span>
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-slate-400 shrink-0">FA</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        {mgr ? (
                          <div className="space-y-0.5">
                            <button onClick={() => onOpenManager(mgr.id)} className="font-semibold text-sky-600 dark:text-sky-400 hover:underline block text-left">
                              {mgr.name}
                            </button>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {mgrClub && (
                                <button
                                  onClick={() => onOpenClub?.(mgrClub.id)}
                                  className="inline-flex items-center gap-1 font-medium hover:underline text-[11px]"
                                >
                                  <img src={getCrestDataUri(mgrClub)} alt={mgrClub.shortName} className="h-3 w-3 object-contain" />
                                  <span>{mgrClub.shortName}</span>
                                </button>
                              )}
                              {mgr.pastClubs.length > 0 && (
                                <span className="text-[10px] text-slate-500">
                                  {mgrClub ? '· ' : ''}Past: {mgr.pastClubs.map((pc) => pc.clubName).slice(0, 2).join(', ')}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                              {mgr.trophies.length} {mgr.trophies.length === 1 ? 'Trophy' : 'Trophies'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-amber-500">Vacant</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedNationId(nt.id);
                              setSubTab('squad');
                            }}
                            className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Squad
                          </button>
                          {state.userNationalTeamId !== nt.id && (
                            <button
                              onClick={() => onTakeChargeNationalTeam(nt.id)}
                              className="rounded bg-sky-600 hover:bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Coach
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {subTab === 'rules' && activeNtComp && (
          <div className="space-y-4">
            {/* Tournament Selector */}
            <div className="flex flex-wrap gap-2">
              {ntCompetitions.map((comp) => {
                const due = isInternationalCompetitionDue(comp.id, startYear);
                return (
                  <button
                    key={comp.id}
                    onClick={() => setSelectedCompId(comp.id)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      activeNtComp.id === comp.id
                        ? 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <img src={getCompetitionLogoUri(comp)} alt={comp.name} className="h-5 w-5 object-contain shrink-0" />
                    <span>{comp.shortName}</span>
                    <span className={`text-[10px] font-mono ${due ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                      {due ? 'DUE' : comp.nextDueSeason ?? getNextDueSeasonLabel(comp.id, startYear)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Real-World Tournament Rules Card */}
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src={getCompetitionLogoUri(activeNtComp)} alt={activeNtComp.name} className="h-12 w-12 object-contain shrink-0" />
                  <div>
                    <h4 className="text-base font-bold">{activeNtComp.name} — Real-World Rules</h4>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{activeNtComp.formatSummary}</div>
                  </div>
                </div>
                <div className="text-right text-[11px] font-mono">
                  <div className="font-bold text-emerald-600 dark:text-emerald-400">
                    {isInternationalCompetitionDue(activeNtComp.id, startYear)
                      ? `Finals in ${state.settings.seasonLabel}`
                      : `Next Finals: ${activeNtComp.nextDueSeason ?? getNextDueSeasonLabel(activeNtComp.id, startYear)}`}
                  </div>
                  <div className="text-slate-500">{activeNtComp.teamCount} Nations · Every {activeNtComp.cycleIntervalYears ?? 4} Years</div>
                </div>
              </div>

              {activeNtComp.prizeMoney && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums rounded-lg border border-emerald-500/30 bg-emerald-500/8 p-3">
                  <div>
                    <div className="text-[10px] font-sans text-slate-500">Champion</div>
                    <div className="font-bold text-emerald-600 dark:text-emerald-400">{formatMoney(activeNtComp.prizeMoney.winnerUsd, currency, exchangeRates)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-slate-500">Runner-Up</div>
                    <div className="font-bold">{formatMoney(activeNtComp.prizeMoney.runnerUpUsd, currency, exchangeRates)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-slate-500">Semi-Final</div>
                    <div className="font-bold">{formatMoney(activeNtComp.prizeMoney.semiFinalistUsd, currency, exchangeRates)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-slate-500">Participation</div>
                    <div className="font-bold">{formatMoney(activeNtComp.prizeMoney.participationUsd, currency, exchangeRates)}</div>
                  </div>
                </div>
              )}

              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                {activeNtComp.rules.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>

            {/* Top 10 Leaderboard for Selected National Tournament */}
            {(() => {
              const leaders = activeNtComp.leaders;
              const gaById = new Map<string, number>();
              for (const g of leaders?.goalsConceded ?? []) {
                gaById.set(g.playerId ?? g.playerName, g.value);
              }
              let rows: (CompetitionLeader & { ga?: number })[] = [];
              if (ntLeaderMode === 'topScorers') rows = (leaders?.topScorers ?? []).slice(0, 10);
              else if (ntLeaderMode === 'topAssists') rows = (leaders?.topAssists ?? []).slice(0, 10);
              else if (ntLeaderMode === 'topMvps') rows = (leaders?.topMvps ?? []).slice(0, 10);
              else {
                const gkMap = new Map<string, CompetitionLeader & { ga: number }>();
                for (const cs of (leaders?.topCleanSheets ?? []).filter((x) => !x.note || x.note === 'GK')) {
                  const key = cs.playerId ?? cs.playerName;
                  gkMap.set(key, { ...cs, ga: gaById.get(key) ?? 0 });
                }
                for (const ga of leaders?.goalsConceded ?? []) {
                  const key = ga.playerId ?? ga.playerName;
                  if (!gkMap.has(key)) gkMap.set(key, { ...ga, value: 0, ga: ga.value });
                }
                rows = [...gkMap.values()]
                  .sort((a, b) => b.value - a.value || a.ga - b.ga || b.apps - a.apps)
                  .slice(0, 10);
              }

              const colTitle =
                ntLeaderMode === 'topScorers'
                  ? 'Goals'
                  : ntLeaderMode === 'topAssists'
                  ? 'Assists'
                  : ntLeaderMode === 'topMvps'
                  ? 'MVPs'
                  : 'Clean Sheets';

              return (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <BarChart3 className="h-4 w-4 text-emerald-500" />
                      {activeNtComp.shortName} Top 10 Leaders
                    </div>
                    <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                      {([
                        ['topScorers', 'Top 10 Scorers'],
                        ['topAssists', 'Top 10 Assists'],
                        ['bestGk', 'Top 10 GKs'],
                        ['topMvps', 'Top 10 MVPs'],
                      ] as const).map(([mode, lbl]) => (
                        <button
                          key={mode}
                          onClick={() => setNtLeaderMode(mode)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                            ntLeaderMode === mode
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                        <tr>
                          <th className="px-4 py-2 text-left font-medium">#</th>
                          <th className="px-3 py-2 text-left font-medium">Player</th>
                          <th className="px-3 py-2 text-left font-medium">Nation</th>
                          <th className="px-3 py-2 text-left font-medium">Club</th>
                          <th className="px-3 py-2 text-right font-medium">Apps</th>
                          {ntLeaderMode === 'bestGk' && <th className="px-3 py-2 text-right font-medium">GA</th>}
                          <th className="px-4 py-2 text-right font-medium">{colTitle}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {rows.map((row, idx) => {
                          const pObj = row.playerId ? state.players[row.playerId] : undefined;
                          const pClub = pObj?.clubId ? state.clubs[pObj.clubId] : undefined;
                          const nationObj = row.clubId ? state.nationalTeams?.[row.clubId] : undefined;
                          return (
                            <tr key={`${ntLeaderMode}_${row.playerId ?? row.playerName}_${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                              <td className={`px-4 py-2 font-mono font-bold tabular-nums ${idx < 3 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'}`}>
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2 font-semibold">
                                <div className="flex items-center gap-2">
                                  <img src={getFlagDataUri(row.nationality)} alt={row.nationality} className="h-3 w-4 rounded-[1px]" />
                                  {row.playerId ? (
                                    <button onClick={() => onOpenPlayer(row.playerId!)} className="hover:underline text-left">
                                      {row.playerName}
                                    </button>
                                  ) : (
                                    <span>{row.playerName}</span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                                  {nationObj && <img src={getFlagDataUri(nationObj.code)} alt={nationObj.name} className="h-3 w-4 rounded-[1px]" />}
                                  <span>{row.clubName}</span>
                                </div>
                              </td>
                              <td className="px-3 py-2">
                                {pClub ? (
                                  <button onClick={() => onOpenClub?.(pClub.id)} className="inline-flex items-center gap-1 text-slate-500 hover:underline">
                                    <img src={getCrestDataUri(pClub)} alt={pClub.shortName} className="h-3.5 w-3.5 object-contain" />
                                    <span>{pClub.shortName}</span>
                                  </button>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">{row.apps}</td>
                              {ntLeaderMode === 'bestGk' && (
                                <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">{row.ga ?? 0}</td>
                              )}
                              <td className="px-4 py-2 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                                {ntLeaderMode === 'topMvps' && <Award className="inline h-3 w-3 mr-1 text-amber-500" />}
                                {row.value}
                              </td>
                            </tr>
                          );
                        })}
                        {rows.length === 0 && (
                          <tr>
                            <td colSpan={ntLeaderMode === 'bestGk' ? 7 : 6} className="px-4 py-8 text-center text-slate-500">
                              <Trophy className="h-4 w-4 mx-auto mb-1 text-slate-400" />
                              No stats recorded yet for {activeNtComp.name}. Play or simulate tournament matches to populate the Top 10!
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {rows.length > 0 && rows.length < 10 && (
                    <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                      Showing {rows.length} of 10 ranked spots recorded so far.
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
