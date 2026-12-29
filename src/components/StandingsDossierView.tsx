import { useEffect, useMemo, useState } from 'react';
import { Award, BarChart3, Calendar, Crown, Play, Trophy, Users } from 'lucide-react';
import type { GameState, Match, Player, PlayMode } from '../types/game';
import { getCrestDataUri } from '../assets/offline/crests';
import { getFlagDataUri } from '../assets/offline/flags';
import { formatMoney } from '../engine/currency';

interface StandingsDossierViewProps {
  state: GameState;
  onOpenClub: (clubId: string) => void;
  onOpenPlayer?: (playerId: string) => void;
  onPlayMatch?: (match: Match, mode: PlayMode) => void;
  onQuickSimMatch?: (match: Match) => void;
}

export function StandingsDossierView({
  state,
  onOpenClub,
  onOpenPlayer,
  onPlayMatch,
  onQuickSimMatch,
}: StandingsDossierViewProps) {
  const [selectedLeagueId, setSelectedLeagueId] = useState(
    state.clubs[state.userClubId]?.leagueId ?? state.leagues[0].id
  );
  const [confFilter, setConfFilter] = useState<'ALL' | 'UEFA' | 'CAF' | 'CONMEBOL' | 'CONCACAF' | 'AFC'>('ALL');
  const [tierFilter, setTierFilter] = useState<'ALL' | 1 | 2>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'leaders' | 'fixtures' | 'players'>('table');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'played'>('all');
  const [selectedRound, setSelectedRound] = useState<number | 'ALL'>('ALL');
  const [selectedClubId, setSelectedClubId] = useState<string>('ALL');
  const [playerTierFilter, setPlayerTierFilter] = useState<'both' | 'senior' | 'youth'>('both');
  const { currency, exchangeRates } = state.settings;

  const filteredLeagues = useMemo(
    () =>
      state.leagues.filter((l) => {
        if (confFilter !== 'ALL' && l.confederation !== confFilter) return false;
        if (tierFilter !== 'ALL' && l.tier !== tierFilter) return false;
        return true;
      }),
    [state.leagues, confFilter, tierFilter]
  );

  const league = state.leagues.find((l) => l.id === selectedLeagueId) ?? filteredLeagues[0] ?? state.leagues[0];

  useEffect(() => {
    setSelectedRound('ALL');
    setSelectedClubId('ALL');
  }, [league.id]);

  const leagueClubs = useMemo(
    () =>
      league.clubIds
        .map((id) => state.clubs[id])
        .filter(Boolean)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [league.clubIds, state.clubs]
  );

  const leagueSquadAndYouth = useMemo(() => {
    const rows: { player: Player; clubName: string; clubId: string; isYouth: boolean }[] = [];
    const targetClubs = selectedClubId === 'ALL' ? leagueClubs : leagueClubs.filter((c) => c.id === selectedClubId);
    for (const c of targetClubs) {
      if (playerTierFilter === 'both' || playerTierFilter === 'senior') {
        for (const pid of c.rosterIds) {
          const p = state.players[pid];
          if (p && !p.isRetired) rows.push({ player: p, clubName: c.name, clubId: c.id, isYouth: false });
        }
      }
      if (playerTierFilter === 'both' || playerTierFilter === 'youth') {
        for (const yid of c.youthIds) {
          const yp = state.players[yid];
          if (yp && !yp.isRetired) rows.push({ player: yp, clubName: c.name, clubId: c.id, isYouth: true });
        }
      }
    }
    return rows.sort((a, b) => b.player.ovr - a.player.ovr || b.player.potentialOvr - a.player.potentialOvr);
  }, [leagueClubs, selectedClubId, playerTierFilter, state.players]);

  const leagueFixtures = useMemo(
    () =>
      state.fixtures
        .filter((f) => f.leagueId === league.id)
        .sort((a, b) => a.round - b.round || a.date.localeCompare(b.date)),
    [state.fixtures, league.id]
  );

  const rounds = useMemo(
    () => [...new Set(leagueFixtures.map((f) => f.round))].sort((a, b) => a - b),
    [leagueFixtures]
  );

  const visibleFixtures = useMemo(
    () =>
      leagueFixtures.filter((f) => {
        if (selectedRound !== 'ALL' && f.round !== selectedRound) return false;
        if (statusFilter === 'upcoming' && f.played) return false;
        if (statusFilter === 'played' && !f.played) return false;
        return true;
      }),
    [leagueFixtures, selectedRound, statusFilter]
  );

  const leagueAwards = useMemo(
    () =>
      state.awardsHistory.filter(
        (a) => a.awardId.startsWith('aw_league_') && a.competition === league.name && !a.isHistorical
      ),
    [state.awardsHistory, league.name]
  );

  const leagueLiveLeaders = useMemo(() => {
    const senior = leagueClubs.flatMap((c) =>
      c.rosterIds.map((pid) => state.players[pid]).filter((p): p is Player => Boolean(p && !p.isRetired))
    );
    const topScorers = [...senior]
      .sort((a, b) => b.currentSeason.goals - a.currentSeason.goals || b.currentSeason.assists - a.currentSeason.assists || b.ovr - a.ovr)
      .slice(0, 10);
    const topAssists = [...senior]
      .sort((a, b) => b.currentSeason.assists - a.currentSeason.assists || b.currentSeason.goals - a.currentSeason.goals || b.ovr - a.ovr)
      .slice(0, 10);
    const topMvps = [...senior]
      .sort(
        (a, b) =>
          b.currentSeason.mvps - a.currentSeason.mvps ||
          b.currentSeason.avgRating - a.currentSeason.avgRating ||
          b.ovr - a.ovr
      )
      .slice(0, 10);
    const topGks = [...senior]
      .filter((p) => p.pos === 'GK')
      .sort(
        (a, b) =>
          b.currentSeason.cleanSheets - a.currentSeason.cleanSheets ||
          a.currentSeason.goalsConceded - b.currentSeason.goalsConceded ||
          b.ovr - a.ovr
      )
      .slice(0, 10);
    return {
      byGoals: topScorers[0],
      byAssists: topAssists[0],
      byMvp: topMvps[0],
      byGk: topGks[0],
      topScorers,
      topAssists,
      topMvps,
      topGks,
    };
  }, [leagueClubs, state.players]);

  return (
    <div className="space-y-5">
      {/* Global League Filter Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
            {(['ALL', 'UEFA', 'CAF', 'CONMEBOL', 'CONCACAF', 'AFC'] as const).map((c) => (
              <button
                key={c}
                onClick={() => setConfFilter(c)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  confFilter === c ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
            {([['ALL', 'All Tiers'], [1, 'Tier 1'], [2, '2nd Div']] as const).map(([v, label]) => (
              <button
                key={String(v)}
                onClick={() => setTierFilter(v as 'ALL' | 1 | 2)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                  tierFilter === v ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {filteredLeagues.map((l) => (
            <button
              key={l.id}
              onClick={() => setSelectedLeagueId(l.id)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                league.id === l.id
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <img src={getFlagDataUri(l.countryCode)} alt={l.countryCode} className="h-3 w-4 rounded-[1px]" />
              <span>{l.shortName}</span>
              <span className="text-[10px] text-slate-400">T{l.tier}</span>
            </button>
          ))}
        </div>
      </div>

      {/* League Card Header + Table / Fixtures / Squads & Youth Switcher */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <img src={getFlagDataUri(league.countryCode)} alt={league.countryCode} className="h-5 w-7 rounded-[2px]" />
            <div>
              <h2 className="text-base font-bold">{league.name}</h2>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {league.clubIds.length} Clubs · Tier {league.tier}
                {league.confederation === 'UEFA' && league.tier === 1 && ` · ${league.championsLeagueSpots} UCL · ${league.europaLeagueSpots} UEL · ${league.conferenceLeagueSpots} UECL`}
                {league.relegationSpots > 0 && ` · ${league.relegationSpots} Relegated (Red)`}
                {league.prizePoolWinnerUsd ? ` · Winner Prize: ${formatMoney(league.prizePoolWinnerUsd, currency, exchangeRates)}` : ''}
                {league.prizePoolTotalUsd ? ` (Pool ${formatMoney(league.prizePoolTotalUsd, currency, exchangeRates)})` : ''}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              <button
                onClick={() => setViewMode('table')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === 'table' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                League Table
              </button>
              <button
                onClick={() => setViewMode('leaders')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === 'leaders' ? 'bg-amber-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Top 10 Leaders
              </button>
              <button
                onClick={() => setViewMode('players')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === 'players' ? 'bg-sky-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Squads &amp; Youth
              </button>
              <button
                onClick={() => setViewMode('fixtures')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === 'fixtures' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                Fixtures ({leagueFixtures.length})
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'table' && (
          <>
            {/* League MVP, Top Scorer, Assister & Best GK Strip */}
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-amber-500/[0.04] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                  {league.shortName} MVPs &amp; Season Leaders ({state.settings.seasonLabel})
                </span>
                {leagueAwards.length > 0 && (
                  <span className="text-slate-500">Latest Crowned Season: {leagueAwards[0].season}</span>
                )}
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                {([
                  ['League MVP', leagueAwards.find((a) => a.awardId === 'aw_league_mvp'), leagueLiveLeaders.byMvp, (p: Player) => `${p.currentSeason.mvps} MVPs · ${p.currentSeason.avgRating.toFixed(2)} Avg`],
                  ['Top Scorer', leagueAwards.find((a) => a.awardId === 'aw_league_scorer'), leagueLiveLeaders.byGoals, (p: Player) => `${p.currentSeason.goals} Goals`],
                  ['Top Assister', leagueAwards.find((a) => a.awardId === 'aw_league_assister'), leagueLiveLeaders.byAssists, (p: Player) => `${p.currentSeason.assists} Assists`],
                  ['Best Goalkeeper', leagueAwards.find((a) => a.awardId === 'aw_league_gk'), leagueLiveLeaders.byGk, (p: Player) => `${p.currentSeason.cleanSheets} Clean Sheets`],
                ] as const).map(([label, crowned, liveP, statFmt]) => {
                  const targetP = crowned?.winnerIds[0] ? state.players[crowned.winnerIds[0]] : liveP;
                  const targetClub = targetP?.clubId ? state.clubs[targetP.clubId] : undefined;
                  return (
                    <div key={label} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] px-3 py-2">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
                      {targetP ? (
                        <div className="mt-0.5 flex items-center justify-between gap-1.5">
                          <button
                            onClick={() => onOpenPlayer?.(targetP.id)}
                            className="font-bold truncate hover:underline text-left"
                          >
                            {targetP.name}
                          </button>
                          {targetClub && (
                            <button onClick={() => onOpenClub(targetClub.id)} className="shrink-0" title={targetClub.name}>
                              <img src={getCrestDataUri(targetClub)} alt={targetClub.shortName} className="h-4 w-4 object-contain" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="mt-0.5 text-slate-400">—</div>
                      )}
                      <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                        {crowned ? `${crowned.season}: ${crowned.statsSnapshot}` : targetP ? statFmt(targetP) : 'Pending kickoff'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex flex-wrap items-center gap-3 text-[11px] font-medium">
              {league.championsLeagueSpots > 0 && <span className="text-sky-600 dark:text-sky-400">■ Champions League (4)</span>}
              {league.europaLeagueSpots > 0 && <span className="text-amber-600 dark:text-amber-400">■ Europa League (3)</span>}
              {league.conferenceLeagueSpots > 0 && <span className="text-emerald-600 dark:text-emerald-400">■ Conference League (3)</span>}
              {league.tier === 2 && <span className="text-emerald-600 dark:text-emerald-400">■ Promotion</span>}
              <span className="text-red-600 dark:text-red-400">■ Relegation Zone</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">#</th>
                    <th className="px-3 py-2.5 text-left font-medium">Club (Tap for Squad &amp; Youth)</th>
                    <th className="px-2 py-2.5 text-right font-medium">P</th>
                    <th className="px-2 py-2.5 text-right font-medium">W</th>
                    <th className="px-2 py-2.5 text-right font-medium">D</th>
                    <th className="px-2 py-2.5 text-right font-medium">L</th>
                    <th className="px-2 py-2.5 text-right font-medium">GD</th>
                    <th className="px-3 py-2.5 text-right font-medium">Pts</th>
                    <th className="px-3 py-2.5 text-right font-medium hidden md:table-cell">Squad Value</th>
                    <th className="px-3 py-2.5 text-right font-medium hidden lg:table-cell">Club Money</th>
                    <th className="px-4 py-2.5 text-left font-medium hidden sm:table-cell">Zone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {league.table.map((row, idx) => {
                    const c = state.clubs[row.clubId];
                    if (!c) return null;
                    const squadVal = c.rosterIds.reduce((s, pid) => s + (state.players[pid]?.value ?? 0), 0);
                    const isRel = row.zone === 'relegation';
                    const isUcl = row.zone === 'championsLeague' || (row.zone === 'champion' && league.championsLeagueSpots > 0);
                    const isUel = row.zone === 'europaLeague';
                    const isUecl = row.zone === 'conferenceLeague';
                    return (
                      <tr
                        key={row.clubId}
                        onClick={() => onOpenClub(c.id)}
                        className={`cursor-pointer transition-colors ${
                          isRel
                            ? 'bg-red-500/12 hover:bg-red-500/20 text-red-900 dark:text-red-200'
                            : isUcl
                            ? 'bg-sky-500/10 hover:bg-sky-500/16'
                            : isUel
                            ? 'bg-amber-500/10 hover:bg-amber-500/16'
                            : isUecl
                            ? 'bg-emerald-500/10 hover:bg-emerald-500/16'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <td className="px-4 py-2.5 font-mono font-bold tabular-nums">{idx + 1}</td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <img src={getCrestDataUri(c)} alt={c.name} className="h-6 w-6 object-contain shrink-0" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-semibold truncate">
                                <span>{c.name}</span>
                                {c.ownerIsFormerPlayer && <Crown className="h-3 w-3 text-amber-500" aria-label="Owned by former player" />}
                                {row.zone === 'champion' && <Trophy className="h-3 w-3 text-amber-500" />}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {c.rosterIds.length} Squad · {c.youthIds.length} Youth · {c.stadium.name} ({c.stadium.capacity.toLocaleString()}) · Owner: {c.ownerName}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono tabular-nums">{row.played}</td>
                        <td className="px-2 py-2.5 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{row.won}</td>
                        <td className="px-2 py-2.5 text-right font-mono tabular-nums">{row.drawn}</td>
                        <td className="px-2 py-2.5 text-right font-mono tabular-nums text-red-600 dark:text-red-400">{row.lost}</td>
                        <td className="px-2 py-2.5 text-right font-mono tabular-nums">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">{row.points}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums hidden md:table-cell">
                          {formatMoney(squadVal, currency, exchangeRates)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums hidden lg:table-cell">
                          {formatMoney(c.budget, currency, exchangeRates)}
                        </td>
                        <td className="px-4 py-2.5 hidden sm:table-cell text-[11px] font-semibold">
                          {row.zone === 'champion' && <span className="text-amber-600 dark:text-amber-400">{league.championsLeagueSpots > 0 ? 'Champion · UCL' : 'Champion'}</span>}
                          {row.zone === 'championsLeague' && <span className="text-sky-600 dark:text-sky-400">UCL</span>}
                          {row.zone === 'europaLeague' && <span className="text-amber-600 dark:text-amber-400">UEL</span>}
                          {row.zone === 'conferenceLeague' && <span className="text-emerald-600 dark:text-emerald-400">UECL</span>}
                          {row.zone === 'continental' && <span className="text-emerald-600 dark:text-emerald-400">{league.tier === 2 ? 'Promotion' : 'Continental'}</span>}
                          {row.zone === 'playoff' && <span className="text-amber-600 dark:text-amber-400">Playoff</span>}
                          {row.zone === 'relegation' && <span className="text-red-600 dark:text-red-400">Relegation</span>}
                          {row.zone === 'safe' && <span className="text-slate-400">Safe</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {viewMode === 'leaders' && (
          <div className="p-5 grid lg:grid-cols-2 gap-4">
            {([
              {
                title: 'Top 10 Scorers',
                col: 'Goals',
                rows: leagueLiveLeaders.topScorers,
                valueOf: (p: Player) => p.currentSeason.goals,
                subOf: (p: Player) => `${p.currentSeason.assists}A`,
              },
              {
                title: 'Top 10 Assists',
                col: 'Assists',
                rows: leagueLiveLeaders.topAssists,
                valueOf: (p: Player) => p.currentSeason.assists,
                subOf: (p: Player) => `${p.currentSeason.goals}G`,
              },
              {
                title: 'Top 10 Best Goalkeepers',
                col: 'CS',
                rows: leagueLiveLeaders.topGks,
                valueOf: (p: Player) => p.currentSeason.cleanSheets,
                subOf: (p: Player) => `${p.currentSeason.goalsConceded} GA`,
              },
              {
                title: 'Top 10 MVPs',
                col: 'MVPs',
                rows: leagueLiveLeaders.topMvps,
                valueOf: (p: Player) => p.currentSeason.mvps,
                subOf: (p: Player) => `${p.currentSeason.avgRating.toFixed(2)} Avg`,
              },
            ] as const).map((board) => (
              <div key={board.title} className="rounded-xl border border-rose-200/80 dark:border-rose-900/40 bg-white dark:bg-[#160f12] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-rose-100 dark:border-rose-900/40 bg-rose-50/70 dark:bg-rose-950/25 flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5">
                    {board.title === 'Top 10 MVPs' ? <Award className="h-3.5 w-3.5 text-amber-500" /> : <Trophy className="h-3.5 w-3.5 text-emerald-500" />}
                    {league.shortName} · {board.title}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">{state.settings.seasonLabel}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">#</th>
                        <th className="px-2 py-2 text-left font-medium">Player</th>
                        <th className="px-2 py-2 text-left font-medium">Club</th>
                        <th className="px-2 py-2 text-right font-medium">Apps</th>
                        <th className="px-2 py-2 text-right font-medium">Detail</th>
                        <th className="px-3 py-2 text-right font-medium">{board.col}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                      {board.rows.map((p, idx) => {
                        const c = p.clubId ? state.clubs[p.clubId] : undefined;
                        return (
                          <tr key={`${board.title}_${p.id}`} className="hover:bg-rose-50/50 dark:hover:bg-rose-950/20">
                            <td className={`px-3 py-2 font-mono font-bold tabular-nums ${idx < 3 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'}`}>
                              {idx + 1}
                            </td>
                            <td className="px-2 py-2 font-semibold">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px] shrink-0" />
                                <button onClick={() => onOpenPlayer?.(p.id)} className="truncate hover:underline text-left">
                                  {p.name}
                                </button>
                              </div>
                            </td>
                            <td className="px-2 py-2">
                              {c ? (
                                <button onClick={() => onOpenClub(c.id)} className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:underline">
                                  <img src={getCrestDataUri(c)} alt={c.shortName} className="h-3.5 w-3.5 object-contain shrink-0" />
                                  <span className="truncate max-w-[78px]">{c.shortName}</span>
                                </button>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-500">{p.currentSeason.appearances}</td>
                            <td className="px-2 py-2 text-right font-mono tabular-nums text-[11px] text-slate-500">{board.subOf(p)}</td>
                            <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                              {board.valueOf(p)}
                            </td>
                          </tr>
                        );
                      })}
                      {board.rows.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-6 text-center text-slate-500">No players found.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {viewMode === 'players' && (
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-500">Club:</span>
                <select
                  value={selectedClubId}
                  onChange={(e) => setSelectedClubId(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5"
                >
                  <option value="ALL">All Clubs in {league.shortName} ({leagueClubs.length})</option>
                  {leagueClubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.rosterIds.length} + {c.youthIds.length} U19)
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {([
                  ['both', 'Squad + Youth'],
                  ['senior', 'Senior Squad'],
                  ['youth', 'Youth Academy'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setPlayerTierFilter(key)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                      playerTierFilter === key ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto max-h-[540px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">Player</th>
                    <th className="px-3 py-2.5 text-left font-medium">Club</th>
                    <th className="px-2.5 py-2.5 text-center font-medium">Tier</th>
                    <th className="px-2.5 py-2.5 text-center font-medium">Pos</th>
                    <th className="px-2.5 py-2.5 text-right font-medium">Age</th>
                    <th className="px-2.5 py-2.5 text-right font-medium">OVR</th>
                    <th className="px-2.5 py-2.5 text-right font-medium">POT</th>
                    <th className="px-4 py-2.5 text-right font-medium">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {leagueSquadAndYouth.slice(0, 250).map(({ player: p, clubName, clubId, isYouth }) => {
                    const c = state.clubs[clubId];
                    return (
                      <tr
                        key={`${clubId}_${p.id}`}
                        onClick={() => onOpenPlayer?.(p.id)}
                        className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-2 font-semibold">
                          <div className="flex items-center gap-2">
                            <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px]" />
                            <span>{p.name}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <button
                            onClick={(e) => { e.stopPropagation(); onOpenClub(clubId); }}
                            className="flex items-center gap-1.5 hover:underline"
                          >
                            {c && <img src={getCrestDataUri(c)} alt={c.name} className="h-4 w-4 object-contain shrink-0" />}
                            <span>{clubName}</span>
                          </button>
                        </td>
                        <td className="px-2.5 py-2 text-center font-mono text-[11px]">
                          {isYouth ? (
                            <span className="font-semibold text-sky-600 dark:text-sky-400">Youth U19</span>
                          ) : (
                            <span className="text-slate-500">Senior</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2 text-center font-mono text-slate-500">{p.pos}</td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">{p.age}</td>
                        <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{p.ovr}</td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-500">{p.potentialOvr}</td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums">{formatMoney(p.value, currency, exchangeRates)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {viewMode === 'fixtures' && (
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">Round:</span>
                <select
                  value={selectedRound}
                  onChange={(e) => setSelectedRound(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                >
                  <option value="ALL">All Rounds ({rounds.length})</option>
                  {rounds.map((r) => (
                    <option key={r} value={r}>Round {r}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {(['all', 'upcoming', 'played'] as const).map((sf) => (
                  <button
                    key={sf}
                    onClick={() => setStatusFilter(sf)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize ${
                      statusFilter === sf ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    {sf}
                  </button>
                ))}
              </div>
            </div>

            {visibleFixtures.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">No matches match this filter.</div>
            ) : (
              <div className="grid md:grid-cols-2 gap-3 max-h-[560px] overflow-y-auto pr-1">
                {visibleFixtures.slice(0, 120).map((m) => {
                  const homeClub = state.clubs[m.homeId];
                  const awayClub = state.clubs[m.awayId];
                  if (!homeClub || !awayClub) return null;
                  const isUserMatch = m.homeId === state.userClubId || m.awayId === state.userClubId;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl border p-3.5 space-y-2.5 ${
                        isUserMatch
                          ? 'border-emerald-500/45 bg-emerald-500/5'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-semibold">Round {m.round} · {m.neutralVenue ?? homeClub.stadium.name} ({(m.neutralVenueCapacity ?? homeClub.stadium.capacity).toLocaleString()})</span>
                        <span className="font-mono tabular-nums">{m.date}</span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <button onClick={() => onOpenClub(homeClub.id)} className="flex items-center gap-1.5 min-w-0 flex-1 text-left font-bold hover:underline">
                          <img src={getCrestDataUri(homeClub)} alt={homeClub.name} className="h-5 w-5 object-contain shrink-0" />
                          <span className="truncate">{homeClub.shortName}</span>
                        </button>
                        <span className="font-mono font-bold text-sm px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 tabular-nums shrink-0">
                          {m.played ? `${m.homeGoals} – ${m.awayGoals}` : 'vs'}
                        </span>
                        <button onClick={() => onOpenClub(awayClub.id)} className="flex items-center justify-end gap-1.5 min-w-0 flex-1 text-right font-bold hover:underline">
                          <span className="truncate">{awayClub.shortName}</span>
                          <img src={getCrestDataUri(awayClub)} alt={awayClub.name} className="h-5 w-5 object-contain shrink-0" />
                        </button>
                      </div>

                      {!m.played && (onPlayMatch || onQuickSimMatch) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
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
            )}
          </div>
        )}
      </div>
    </div>
  );
}
