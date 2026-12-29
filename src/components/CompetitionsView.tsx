import { useEffect, useMemo, useState } from 'react';
import { Award, BarChart3, Globe, Play, Shield, Trophy } from 'lucide-react';
import type { CompetitionCategory, CompetitionLeader, GameState, Match, PlayMode } from '../types/game';
import { getCompetitionLogoUri } from '../assets/offline/trophies';
import { COUNTRY_NAMES, getFlagDataUri } from '../assets/offline/flags';
import { getCrestDataUri } from '../assets/offline/crests';
import { getCompetitionCardRules, resolveMatchSides } from '../engine/simulation';
import { formatMoney } from '../engine/currency';
import { getNextDueSeasonLabel, isInternationalCompetitionDue } from '../data/competitionsSeed';

const COUNTRY_CODE_BY_NAME: Record<string, string> = Object.fromEntries(
  Object.entries(COUNTRY_NAMES).map(([code, name]) => [name, code])
);

interface CompetitionsViewProps {
  state: GameState;
  onOpenClub: (clubId: string) => void;
  onOpenPlayer?: (playerId: string) => void;
  onPlayMatch?: (match: Match, mode: PlayMode) => void;
  onQuickSimMatch?: (match: Match) => void;
}

type DetailTab = 'matches' | 'history' | 'leaders' | 'table' | 'knockouts' | 'rules';
type LeaderMetric = 'topScorers' | 'topAssists' | 'bestGk' | 'topMvps' | 'topRatings' | 'goalsConceded';

const CATEGORY_TABS: { id: 'all' | CompetitionCategory; label: string }[] = [
  { id: 'all', label: 'All Competitions' },
  { id: 'uefaClub', label: 'European Comps (4/3/3)' },
  { id: 'continentalClub', label: 'Libertadores & Global' },
  { id: 'nationalTeam', label: 'National Teams' },
  { id: 'superCup', label: 'UEFA Super Cup' },
  { id: 'clubWorldCup', label: 'Club World Cup' },
  { id: 'domesticCup', label: 'Domestic Cups' },
  { id: 'domesticSuperCup', label: 'Domestic Super Cups' },
];

export function CompetitionsView({
  state,
  onOpenClub,
  onOpenPlayer,
  onPlayMatch,
  onQuickSimMatch,
}: CompetitionsViewProps) {
  const [category, setCategory] = useState<'all' | CompetitionCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(state.competitions?.[0]?.id ?? 'comp_ucl');
  const [detailTab, setDetailTab] = useState<DetailTab>('matches');
  const [leaderMode, setLeaderMode] = useState<LeaderMetric>('topScorers');
  const [fixtureFilter, setFixtureFilter] = useState<'all' | 'upcoming' | 'played'>('all');

  const list = (state.competitions ?? []).filter((c) => category === 'all' || c.category === category);
  const active = list.find((c) => c.id === selectedId) ?? list[0];

  useEffect(() => {
    if (!active) return;
    if (detailTab === 'table' && (!active.liveTable || active.liveTable.length === 0)) {
      setDetailTab('matches');
    } else if (detailTab === 'knockouts' && (!active.knockoutStage || active.knockoutStage.length === 0)) {
      setDetailTab('matches');
    }
  }, [active, detailTab]);

  const scheduledFixtures = useMemo(() => {
    if (!active) return [];
    return state.fixtures
      .filter((f) => f.competitionId === active.id)
      .filter((f) => {
        if (fixtureFilter === 'upcoming') return !f.played;
        if (fixtureFilter === 'played') return f.played;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.round - b.round);
  }, [state.fixtures, active, fixtureFilter]);

  if (!active) return null;

  const { currency, exchangeRates } = state.settings;
  const startYear = parseInt(state.settings.seasonLabel.slice(0, 4), 10) || 2026;
  const isNtDue = active.category === 'nationalTeam' ? isInternationalCompetitionDue(active.id, startYear) : true;
  const nextNtDue = active.nextDueSeason ?? getNextDueSeasonLabel(active.id, startYear);
  const compAwards = state.awardsHistory.filter(
    (a) => a.awardId.startsWith('aw_comp_') && a.competition === active.name && !a.isHistorical
  );
  const findPlayerByName = (name?: string) =>
    name ? Object.values(state.players).find((p) => p.name === name) : undefined;

  const gaLookup = new Map<string, number>();
  for (const g of active.leaders?.goalsConceded ?? []) {
    gaLookup.set(g.playerId ?? g.playerName, g.value);
  }
  const leaderRows: (CompetitionLeader & { ga?: number })[] = (() => {
    if (leaderMode === 'bestGk') {
      const gkMap = new Map<string, CompetitionLeader & { ga: number }>();
      for (const cs of (active.leaders?.topCleanSheets ?? []).filter((x) => !x.note || x.note === 'GK')) {
        const key = cs.playerId ?? cs.playerName;
        gkMap.set(key, { ...cs, ga: gaLookup.get(key) ?? 0 });
      }
      for (const ga of active.leaders?.goalsConceded ?? []) {
        const key = ga.playerId ?? ga.playerName;
        if (!gkMap.has(key)) gkMap.set(key, { ...ga, value: 0, ga: ga.value });
      }
      return [...gkMap.values()]
        .sort((a, b) => b.value - a.value || a.ga - b.ga || b.apps - a.apps)
        .slice(0, 10);
    }
    if (leaderMode === 'goalsConceded') {
      return [...(active.leaders?.goalsConceded ?? [])].sort((a, b) => a.value - b.value || b.apps - a.apps).slice(0, 10);
    }
    return [...(active.leaders?.[leaderMode] ?? [])].slice(0, 10);
  })();

  const compCardRulesType: Match['competitionType'] =
    active.category === 'nationalTeam'
      ? 'international'
      : active.category === 'domesticCup'
      ? 'cup'
      : active.category === 'superCup' || active.category === 'domesticSuperCup'
      ? 'superCup'
      : 'continental';
  const activeCardRules = getCompetitionCardRules(compCardRulesType, active.name);

  const availableTabs: { id: DetailTab; label: string }[] = [
    { id: 'matches', label: `Fixtures & Details (${scheduledFixtures.length})` },
    { id: 'history', label: `Past Winners (${active.history.length})` },
    { id: 'leaders', label: 'Top 10 Leaders' },
    ...(active.liveTable && active.liveTable.length > 0 ? [{ id: 'table' as DetailTab, label: 'League Phase (36)' }] : []),
    ...(active.knockoutStage && active.knockoutStage.length > 0 ? [{ id: 'knockouts' as DetailTab, label: 'Knockouts' }] : []),
    { id: 'rules', label: 'Official Rules' },
  ];

  const metricColLabel: Record<LeaderMetric, string> = {
    topScorers: 'Goals',
    topAssists: 'Assists',
    bestGk: 'Clean Sheets',
    topMvps: 'MVPs',
    topRatings: 'Avg Rating',
    goalsConceded: 'Goals Conceded',
  };

  return (
    <div className="space-y-5">
      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-1.5 w-fit">
        {CATEGORY_TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setCategory(t.id);
              const first = (state.competitions ?? []).find((c) => t.id === 'all' || c.category === t.id);
              if (first) setSelectedId(first.id);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              category === t.id
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* European Slot Banner */}
      <div className="rounded-xl border border-sky-500/30 bg-sky-500/8 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-sky-700 dark:text-sky-300">
          <Globe className="h-4 w-4 shrink-0" />
          <span>European League Qualification Standard (Every European Tier 1 League)</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono font-bold tabular-nums">
          <span className="text-sky-600 dark:text-sky-400">4 UCL</span>
          <span className="text-amber-600 dark:text-amber-400">3 UEL</span>
          <span className="text-emerald-600 dark:text-emerald-400">3 UECL</span>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Competition Selector Rail */}
        <div className="lg:col-span-4 space-y-2">
          {list.map((comp) => {
            const isActive = comp.id === active.id;
            const compDue = comp.category === 'nationalTeam' ? isInternationalCompetitionDue(comp.id, startYear) : true;
            const compNext = comp.nextDueSeason ?? getNextDueSeasonLabel(comp.id, startYear);
            return (
              <button
                key={comp.id}
                onClick={() => setSelectedId(comp.id)}
                className={`w-full flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  isActive
                    ? 'border-sky-500 bg-sky-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <img src={getCompetitionLogoUri(comp)} alt={comp.name} className="h-10 w-10 object-contain shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {comp.countryCode && (
                      <img src={getFlagDataUri(comp.countryCode)} alt={comp.countryCode} className="h-3 w-4 rounded-[1px]" />
                    )}
                    <span className="text-sm font-bold truncate">{comp.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {comp.teamCount} {comp.category === 'nationalTeam' ? 'Nations' : 'Teams'} ·{' '}
                    {comp.category === 'nationalTeam'
                      ? compDue
                        ? `Due ${state.settings.seasonLabel}`
                        : `Next: ${compNext}`
                      : comp.history[0]?.winnerName
                      ? `${comp.history[0].winnerName} (Holder)`
                      : 'Starts 2026/27'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Competition Detail Panel */}
        <div className="lg:col-span-8 space-y-4">
          {/* Header Card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5">
            <div className="flex flex-wrap items-start gap-4">
              <img src={getCompetitionLogoUri(active)} alt={active.name} className="h-16 w-16 object-contain shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <span>
                    {active.confederation} · {active.teamCount} {active.category === 'nationalTeam' ? 'Nations' : 'Clubs'}
                    {active.slotsPerLeague?.ucl ? ' · 4 Slots/League' : ''}
                    {active.slotsPerLeague?.uel ? ' · 3 Slots/League' : ''}
                    {active.slotsPerLeague?.uecl ? ' · 3 Slots/League' : ''}
                  </span>
                  {active.category === 'nationalTeam' && (
                    <span className={`font-semibold normal-case ${isNtDue ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      · {isNtDue ? `Finals Played in ${state.settings.seasonLabel}` : `Qualifiers Now · Finals in ${nextNtDue}`}
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-bold mt-0.5">{active.name}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{active.formatSummary}</p>
                {active.prizeMoney && (
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    <span>Winner Prize: {formatMoney(active.prizeMoney.winnerUsd, currency, exchangeRates)}</span>
                    <span>· Runner-Up: {formatMoney(active.prizeMoney.runnerUpUsd, currency, exchangeRates)}</span>
                    <span>· Semi-Final: {formatMoney(active.prizeMoney.semiFinalistUsd, currency, exchangeRates)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Sub-View Tabs */}
            <div className="mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
              {availableTabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setDetailTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    detailTab === tab.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800/70 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Matches, Scheduled Fixtures & Match Details */}
          {detailTab === 'matches' && (
            <div className="space-y-4">
              {/* End-of-Competition Individual Awards Strip */}
              {compAwards.length > 0 && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.05] p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5" /> {active.shortName} End-of-Tournament Awards ({compAwards[0].season})
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                    {compAwards.slice(0, 4).map((aw) => {
                      const wid = aw.winnerIds[0];
                      const cid = aw.clubIds[0];
                      const c = cid ? state.clubs[cid] : undefined;
                      return (
                        <div key={aw.id} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] px-3 py-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{aw.title.replace(`${active.shortName} `, '').replace(`${active.name} `, '')}</div>
                          {wid && state.players[wid] && onOpenPlayer ? (
                            <button onClick={() => onOpenPlayer(wid)} className="font-bold hover:underline truncate block text-left mt-0.5">
                              {aw.winnerNames.join(', ')}
                            </button>
                          ) : (
                            <div className="font-bold truncate mt-0.5">{aw.winnerNames.join(', ')}</div>
                          )}
                          <div className="flex items-center justify-between gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                            <span className="truncate">{aw.statsSnapshot}</span>
                            {c && (
                              <button onClick={() => onOpenClub(c.id)} className="shrink-0" title={c.name}>
                                <img src={getCrestDataUri(c)} alt={c.shortName} className="h-3.5 w-3.5 object-contain" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {/* Scheduled & Played Competition Fixtures */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">{active.shortName} Fixture Calendar ({state.settings.seasonLabel})</h3>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                    {(['all', 'upcoming', 'played'] as const).map((ff) => (
                      <button
                        key={ff}
                        onClick={() => setFixtureFilter(ff)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize ${
                          fixtureFilter === ff ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                        }`}
                      >
                        {ff}
                      </button>
                    ))}
                  </div>
                </div>

                {scheduledFixtures.length > 0 ? (
                  <div className="grid md:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto pr-1">
                    {scheduledFixtures.slice(0, 80).map((m) => {
                      const sides = resolveMatchSides(state, m);
                      if (!sides) return null;
                      const { homeClub, awayClub } = sides;
                      const isClubH = !m.isInternational && Boolean(state.clubs[homeClub.id]);
                      const isClubA = !m.isInternational && Boolean(state.clubs[awayClub.id]);
                      const isUserInvolvement =
                        homeClub.id === state.userClubId ||
                        awayClub.id === state.userClubId ||
                        homeClub.id === state.userNationalTeamId ||
                        awayClub.id === state.userNationalTeamId;

                      return (
                        <div
                          key={m.id}
                          className={`rounded-xl border p-3.5 space-y-2.5 ${
                            isUserInvolvement
                              ? 'border-emerald-500/45 bg-emerald-500/5'
                              : 'border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span className="font-semibold uppercase tracking-wide">
                              {m.stageLabel ?? `Matchday ${m.round}`}
                            </span>
                            <span className="font-mono tabular-nums">{m.date}</span>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-xs">
                            <button
                              onClick={() => isClubH && onOpenClub(homeClub.id)}
                              className={`flex items-center gap-1.5 min-w-0 flex-1 text-left font-bold ${isClubH ? 'hover:underline' : 'cursor-default'}`}
                            >
                              {m.isInternational ? (
                                <img
                                  src={getFlagDataUri(m.homeFlagCode ?? homeClub.countryCode)}
                                  alt={homeClub.name}
                                  className="h-3.5 w-5 rounded-[2px] object-cover shrink-0"
                                />
                              ) : (
                                <img src={getCrestDataUri(homeClub)} alt={homeClub.name} className="h-5 w-5 object-contain shrink-0" />
                              )}
                              <span className="truncate">{homeClub.name}</span>
                            </button>

                            <span className="font-mono font-bold text-sm px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 tabular-nums shrink-0">
                              {m.played ? `${m.homeGoals} – ${m.awayGoals}` : 'vs'}
                            </span>

                            <button
                              onClick={() => isClubA && onOpenClub(awayClub.id)}
                              className={`flex items-center justify-end gap-1.5 min-w-0 flex-1 text-right font-bold ${isClubA ? 'hover:underline' : 'cursor-default'}`}
                            >
                              <span className="truncate">{awayClub.name}</span>
                              {m.isInternational ? (
                                <img
                                  src={getFlagDataUri(m.awayFlagCode ?? awayClub.countryCode)}
                                  alt={awayClub.name}
                                  className="h-3.5 w-5 rounded-[2px] object-cover shrink-0"
                                />
                              ) : (
                                <img src={getCrestDataUri(awayClub)} alt={awayClub.name} className="h-5 w-5 object-contain shrink-0" />
                              )}
                            </button>
                          </div>

                          <div className="text-[11px] text-slate-500 flex items-center justify-between gap-2">
                            <span className="truncate">
                              {m.stageLabel === 'Final' && m.neutralVenue ? `Final Stadium: ${m.neutralVenue}` : (m.neutralVenue ?? homeClub.stadium.name)}
                              {` · ${(m.neutralVenueCapacity ?? homeClub.stadium.capacity).toLocaleString()} seats`}
                            </span>
                          </div>

                          {!m.played && (onPlayMatch || onQuickSimMatch) && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/70">
                              {onPlayMatch && (
                                <>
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
                                </>
                              )}
                              {onQuickSimMatch && (
                                <button
                                  onClick={() => onQuickSimMatch(m)}
                                  className="ml-auto rounded border border-emerald-500/40 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10"
                                >
                                  Quick Sim
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-6 text-center text-xs text-slate-500">
                    No fixtures matching filter for {active.name}.
                  </div>
                )}
              </div>

              {/* Match Reports & Highlights */}
              {active.recentMatches && active.recentMatches.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">{active.shortName} Played Reports & MVPs</h3>
                    <span className="text-[11px] text-slate-500">{active.recentMatches.length} Reports</span>
                  </div>
                  <div className="grid md:grid-cols-2 gap-3">
                    {active.recentMatches.map((m) => {
                      const homeClub = m.homeId ? state.clubs[m.homeId] : undefined;
                      const awayClub = m.awayId ? state.clubs[m.awayId] : undefined;
                      return (
                        <div key={m.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span className="font-semibold uppercase tracking-wide">{m.round}</span>
                            <span className="font-mono tabular-nums">{m.date}</span>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-xs">
                            <button
                              onClick={() => homeClub && onOpenClub(homeClub.id)}
                              className={`flex items-center gap-1.5 min-w-0 flex-1 text-left font-bold ${homeClub ? 'hover:underline' : 'cursor-default'}`}
                            >
                              {homeClub ? (
                                <img src={getCrestDataUri(homeClub)} alt={homeClub.name} className="h-5 w-5 object-contain shrink-0" />
                              ) : COUNTRY_CODE_BY_NAME[m.homeName] ? (
                                <img src={getFlagDataUri(COUNTRY_CODE_BY_NAME[m.homeName])} alt={m.homeName} className="h-3.5 w-5 rounded-[2px] object-cover shrink-0" />
                              ) : null}
                              <span className="truncate">{m.homeName}</span>
                            </button>

                            <span className="font-mono font-bold text-sm px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 tabular-nums shrink-0">
                              {m.homeGoals} – {m.awayGoals}
                            </span>

                            <button
                              onClick={() => awayClub && onOpenClub(awayClub.id)}
                              className={`flex items-center justify-end gap-1.5 min-w-0 flex-1 text-right font-bold ${awayClub ? 'hover:underline' : 'cursor-default'}`}
                            >
                              <span className="truncate">{m.awayName}</span>
                              {awayClub ? (
                                <img src={getCrestDataUri(awayClub)} alt={awayClub.name} className="h-5 w-5 object-contain shrink-0" />
                              ) : COUNTRY_CODE_BY_NAME[m.awayName] ? (
                                <img src={getFlagDataUri(COUNTRY_CODE_BY_NAME[m.awayName])} alt={m.awayName} className="h-3.5 w-5 rounded-[2px] object-cover shrink-0" />
                              ) : null}
                            </button>
                          </div>

                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800/70">
                            <span className="truncate">{m.venue} · {m.attendance} att.</span>
                            <span className="flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                              <Award className="h-3 w-3 shrink-0" />
                              {m.mvpPlayerId && onOpenPlayer ? (
                                <button onClick={() => onOpenPlayer(m.mvpPlayerId!)} className="hover:underline">
                                  MVP: {m.mvpName}
                                </button>
                              ) : (
                                <span>MVP: {m.mvpName}</span>
                              )}
                            </span>
                          </div>

                          {m.highlights.length > 0 && (
                            <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-0.5">
                              {m.highlights.slice(0, 4).map((hl, idx) => (
                                <div key={idx} className="truncate font-mono">{hl}</div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Past Winners, Runner-Ups, Match Details & Final MVP */}
          {detailTab === 'history' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-sm font-bold">
                <Trophy className="h-4 w-4 text-amber-500" />
                Past Winners, Runner-Ups & Final MVPs
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-medium">Season</th>
                      <th className="px-3 py-2.5 text-left font-medium">Winner</th>
                      <th className="px-3 py-2.5 text-left font-medium">Score</th>
                      <th className="px-3 py-2.5 text-left font-medium">Runner-Up</th>
                      <th className="px-3 py-2.5 text-left font-medium">Final MVP</th>
                      <th className="px-4 py-2.5 text-left font-medium hidden md:table-cell">Match Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {active.history.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-500">
                          Starts in 2026/27 — complete the inaugural {state.settings.seasonLabel} tournament to crown the first winner.
                        </td>
                      </tr>
                    ) : (
                      active.history.map((h, i) => {
                        const winClub = h.winnerId ? state.clubs[h.winnerId] : undefined;
                        const ruClub = h.runnerUpId ? state.clubs[h.runnerUpId] : undefined;
                        const winFlag = !winClub ? COUNTRY_CODE_BY_NAME[h.winnerName] : undefined;
                        const ruFlag = !ruClub ? COUNTRY_CODE_BY_NAME[h.runnerUpName] : undefined;
                        return (
                          <tr key={`${h.season}_${i}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 align-top">
                            <td className="px-4 py-2.5 font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap tabular-nums">
                              {h.season}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-2">
                                {winClub ? (
                                  <img src={getCrestDataUri(winClub)} alt={winClub.name} className="h-5 w-5 object-contain shrink-0" />
                                ) : winFlag ? (
                                  <img src={getFlagDataUri(winFlag)} alt={h.winnerName} className="h-3.5 w-5 rounded-[2px] object-cover shrink-0" />
                                ) : null}
                                {winClub ? (
                                  <button onClick={() => onOpenClub(winClub.id)} className="font-bold hover:underline text-left">
                                    {h.winnerName}
                                  </button>
                                ) : (
                                  <span className="font-bold">{h.winnerName}</span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 font-mono whitespace-nowrap tabular-nums">{h.score}</td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-1.5">
                                {ruClub ? (
                                  <img src={getCrestDataUri(ruClub)} alt={ruClub.name} className="h-4 w-4 object-contain shrink-0" />
                                ) : ruFlag ? (
                                  <img src={getFlagDataUri(ruFlag)} alt={h.runnerUpName} className="h-3 w-4 rounded-[1px] object-cover shrink-0" />
                                ) : null}
                                {ruClub ? (
                                  <button onClick={() => onOpenClub(ruClub.id)} className="text-slate-600 dark:text-slate-300 hover:underline text-left">
                                    {h.runnerUpName}
                                  </button>
                                ) : (
                                  <span className="text-slate-500">{h.runnerUpName}</span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                              {(() => {
                                const mvpName = h.mvp ?? h.bestPlayer;
                                const mvpP = findPlayerByName(mvpName);
                                if (mvpP && onOpenPlayer) {
                                  return (
                                    <button onClick={() => onOpenPlayer(mvpP.id)} className="hover:underline text-left">
                                      {mvpName}
                                    </button>
                                  );
                                }
                                return mvpName ?? '—';
                              })()}
                            </td>
                            <td className="px-4 py-2.5 text-[11px] text-slate-500 hidden md:table-cell">
                              <div className="font-medium text-slate-700 dark:text-slate-300">
                                {h.venue}{h.attendance ? ` · ${h.attendance}` : ''}
                              </div>
                              {h.matchSummary && <div className="mt-0.5">{h.matchSummary}</div>}
                              {(h.topScorer || h.topAssister || h.bestGk) && (
                                <div className="mt-0.5 text-slate-400 flex flex-wrap gap-x-2">
                                  {([
                                    ['Scorer', h.topScorer],
                                    ['Assister', h.topAssister],
                                    ['Best GK', h.bestGk],
                                  ] as const).map(([lbl, nm]) => {
                                    if (!nm) return null;
                                    const pObj = findPlayerByName(nm.split(' (')[0]);
                                    return pObj && onOpenPlayer ? (
                                      <button key={lbl} onClick={() => onOpenPlayer(pObj.id)} className="hover:underline">
                                        {lbl}: {nm}
                                      </button>
                                    ) : (
                                      <span key={lbl}>{lbl}: {nm}</span>
                                    );
                                  })}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Top 10 Scorers, Assists, Best Goalkeepers, MVPs, Avg Rating & Fewest Goals Conceded */}
          {detailTab === 'leaders' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <BarChart3 className="h-4 w-4 text-emerald-500" />
                  {active.shortName} Top 10 Leaders
                </div>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                  {([
                    ['topScorers', 'Top Scorers'],
                    ['topAssists', 'Top Assists'],
                    ['bestGk', 'Best GKs'],
                    ['topMvps', 'MVPs'],
                    ['topRatings', 'Avg Rating'],
                    ['goalsConceded', 'Fewest GA'],
                  ] as const).map(([mode, label]) => (
                    <button
                      key={mode}
                      onClick={() => setLeaderMode(mode)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        leaderMode === mode
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-medium">#</th>
                      <th className="px-3 py-2.5 text-left font-medium">Player</th>
                      <th className="px-3 py-2.5 text-left font-medium">{active.category === 'nationalTeam' ? 'Nation' : 'Club'}</th>
                      <th className="px-3 py-2.5 text-left font-medium">Pos</th>
                      <th className="px-3 py-2.5 text-right font-medium">Apps</th>
                      {leaderMode === 'bestGk' && <th className="px-3 py-2.5 text-right font-medium">GA</th>}
                      <th className="px-4 py-2.5 text-right font-medium">{metricColLabel[leaderMode]}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {leaderRows.map((row, idx) => {
                      const club = row.clubId ? state.clubs[row.clubId] : undefined;
                      const nation = row.clubId ? state.nationalTeams?.[row.clubId] : undefined;
                      return (
                        <tr key={`${leaderMode}_${row.playerId ?? row.playerName}_${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className={`px-4 py-2.5 font-mono font-bold tabular-nums ${idx < 3 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'}`}>
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <img src={getFlagDataUri(row.nationality)} alt={row.nationality} className="h-3 w-4 rounded-[1px]" />
                              {row.playerId && onOpenPlayer ? (
                                <button onClick={() => onOpenPlayer(row.playerId!)} className="font-semibold hover:underline text-left">
                                  {row.playerName}
                                </button>
                              ) : (
                                <span className="font-semibold">{row.playerName}</span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5">
                              {club && <img src={getCrestDataUri(club)} alt={club.name} className="h-4 w-4 object-contain shrink-0" />}
                              {!club && nation && (
                                <img src={getFlagDataUri(nation.code)} alt={nation.name} className="h-3 w-4 rounded-[1px] shrink-0" />
                              )}
                              {club ? (
                                <button onClick={() => onOpenClub(club.id)} className="text-slate-600 dark:text-slate-300 hover:underline text-left">
                                  {row.clubName}
                                </button>
                              ) : (
                                <span className="text-slate-500">{row.clubName}</span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-500">{row.note ?? '—'}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.apps}</td>
                          {leaderMode === 'bestGk' && (
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">{row.ga ?? 0}</td>
                          )}
                          <td className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${
                            leaderMode === 'goalsConceded'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}>
                            {leaderMode === 'topMvps' && <Award className="inline h-3 w-3 mr-1 text-amber-500" />}
                            {leaderMode === 'topRatings' ? row.value.toFixed(2) : row.value}
                          </td>
                        </tr>
                      );
                    })}
                    {leaderRows.length === 0 && (
                      <tr>
                        <td colSpan={leaderMode === 'bestGk' ? 7 : 6} className="px-4 py-8 text-center text-slate-500">
                          No stats recorded yet for {active.name}. Play or simulate matches to populate the Top 10!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {leaderRows.length > 0 && leaderRows.length < 10 && (
                <div className="px-5 py-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                  Showing {leaderRows.length} of 10 ranked players recorded so far.
                </div>
              )}
            </div>
          )}

          {/* Real-World 36-Club UEFA Swiss League Phase Table */}
          {detailTab === 'table' && active.liveTable && active.liveTable.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-sm font-bold">{active.shortName} 36-Club League Phase Table</span>
                <div className="flex flex-wrap gap-3 text-[11px] font-medium">
                  <span className="text-sky-600 dark:text-sky-400">■ 1–8 Direct R16</span>
                  <span className="text-amber-600 dark:text-amber-400">■ 9–24 Playoffs</span>
                  <span className="text-red-600 dark:text-red-400">■ 25–36 Eliminated</span>
                </div>
              </div>
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 text-slate-500">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">#</th>
                      <th className="px-3 py-2 text-left font-medium">Club</th>
                      <th className="px-2 py-2 text-right font-medium">P</th>
                      <th className="px-2 py-2 text-right font-medium">W</th>
                      <th className="px-2 py-2 text-right font-medium">D</th>
                      <th className="px-2 py-2 text-right font-medium">L</th>
                      <th className="px-2 py-2 text-right font-medium">GD</th>
                      <th className="px-3 py-2 text-right font-medium">Pts</th>
                      <th className="px-4 py-2 text-left font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {active.liveTable.map((row, idx) => {
                      const c = state.clubs[row.clubId];
                      return (
                        <tr
                          key={row.clubId}
                          onClick={() => c && onOpenClub(c.id)}
                          className={`cursor-pointer ${
                            row.status === 'r16'
                              ? 'bg-sky-500/10 hover:bg-sky-500/16'
                              : row.status === 'playoff'
                              ? 'bg-amber-500/10 hover:bg-amber-500/16'
                              : 'bg-red-500/10 hover:bg-red-500/16'
                          }`}
                        >
                          <td className="px-4 py-2 font-mono font-bold tabular-nums">{idx + 1}</td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              {c && <img src={getCrestDataUri(c)} alt={c.name} className="h-4 w-4 object-contain" />}
                              <img src={getFlagDataUri(row.countryCode)} alt={row.countryCode} className="h-3 w-4 rounded-[1px]" />
                              <span className="font-semibold">{row.clubName}</span>
                            </div>
                          </td>
                          <td className="px-2 py-2 text-right font-mono tabular-nums">{row.played}</td>
                          <td className="px-2 py-2 text-right font-mono tabular-nums">{row.won}</td>
                          <td className="px-2 py-2 text-right font-mono tabular-nums">{row.drawn}</td>
                          <td className="px-2 py-2 text-right font-mono tabular-nums">{row.lost}</td>
                          <td className="px-2 py-2 text-right font-mono tabular-nums">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                          <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">{row.points}</td>
                          <td className="px-4 py-2 text-[11px] font-semibold whitespace-nowrap">
                            {row.status === 'r16' && <span className="text-sky-600 dark:text-sky-400">Round of 16</span>}
                            {row.status === 'playoff' && <span className="text-amber-600 dark:text-amber-400">KO Playoff</span>}
                            {row.status === 'eliminated' && <span className="text-red-600 dark:text-red-400">Eliminated</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Knockout Bracket Ties */}
          {detailTab === 'knockouts' && active.knockoutStage && active.knockoutStage.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5">
              <h3 className="text-sm font-bold mb-3">Latest Knockout Stage (No Away Goals)</h3>
              <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                {active.knockoutStage.map((tie, i) => (
                  <div key={i} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{tie.round}</div>
                      <div className="font-semibold truncate mt-0.5 flex flex-wrap items-center gap-1">
                        {tie.homeId && state.clubs[tie.homeId] ? (
                          <button onClick={() => onOpenClub(tie.homeId!)} className="hover:underline text-left">
                            {tie.homeName}
                          </button>
                        ) : (
                          <span>{tie.homeName}</span>
                        )}
                        <span className="text-slate-400 font-normal">vs</span>
                        {tie.awayId && state.clubs[tie.awayId] ? (
                          <button onClick={() => onOpenClub(tie.awayId!)} className="hover:underline text-left">
                            {tie.awayName}
                          </button>
                        ) : (
                          <span>{tie.awayName}</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold tabular-nums">{tie.score}</div>
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">{tie.winnerName} adv.</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Official Rules & Real-World Disciplinary System */}
          {detailTab === 'rules' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <Shield className="h-3.5 w-3.5" /> Official Competition Rules &amp; Prize Money
                </h3>
                {active.category === 'nationalTeam' && (
                  <span className="rounded-md bg-sky-500/12 border border-sky-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                    Every {active.cycleIntervalYears ?? 4} Years · {isNtDue ? `Finals ${state.settings.seasonLabel}` : `Next Finals ${nextNtDue}`}
                  </span>
                )}
              </div>

              {/* Competition-Specific Card & Suspension Rules */}
              <div className="rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/25 p-3.5 space-y-2 text-xs">
                <div className="font-bold text-rose-700 dark:text-rose-300">
                  Disciplinary &amp; Card Rules ({activeCardRules.label})
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono text-center">
                  <div className="rounded border border-yellow-400/40 bg-yellow-400/10 py-1.5 px-2">
                    <div className="text-[10px] font-sans text-slate-500">Yellow Accumulation</div>
                    <div className="font-bold text-amber-700 dark:text-amber-300">{activeCardRules.yellowBanThreshold}Y = 1-Match Ban</div>
                  </div>
                  <div className="rounded border border-amber-500/40 bg-amber-500/10 py-1.5 px-2">
                    <div className="text-[10px] font-sans text-slate-500">Second Yellow</div>
                    <div className="font-bold text-amber-700 dark:text-amber-300">{activeCardRules.doubleYellowBanMatches}-Match Ban</div>
                  </div>
                  <div className="rounded border border-red-500/40 bg-red-500/10 py-1.5 px-2">
                    <div className="text-[10px] font-sans text-slate-500">Straight Red</div>
                    <div className="font-bold text-red-600 dark:text-red-400">{activeCardRules.straightRedBanMatches}-Match Ban</div>
                  </div>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">{activeCardRules.resetNote}</div>
              </div>

              {active.prizeMoney && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs rounded-lg border border-emerald-500/30 bg-emerald-500/8 p-3 font-mono tabular-nums">
                  <div>
                    <div className="text-[10px] font-sans text-slate-500">Champion</div>
                    <div className="font-bold text-emerald-600 dark:text-emerald-400">{formatMoney(active.prizeMoney.winnerUsd, currency, exchangeRates)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-slate-500">Runner-Up</div>
                    <div className="font-bold">{formatMoney(active.prizeMoney.runnerUpUsd, currency, exchangeRates)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-slate-500">Semi-Final</div>
                    <div className="font-bold">{formatMoney(active.prizeMoney.semiFinalistUsd, currency, exchangeRates)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-slate-500">Participation</div>
                    <div className="font-bold">{formatMoney(active.prizeMoney.participationUsd, currency, exchangeRates)}</div>
                  </div>
                </div>
              )}
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                {active.rules.map((rule, idx) => (
                  <li key={idx}>{rule}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
