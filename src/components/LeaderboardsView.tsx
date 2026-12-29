import { useMemo, useState } from 'react';
import { ShieldAlert, ArrowDown, ArrowUp, BarChart3, ChevronLeft, ChevronRight, Minus, Search, Star, TrendingUp } from 'lucide-react';
import type { GameState, Position } from '../types/game';
import {
  getActivePerformanceRankings,
  getBannedPlayersList,
  getRankedLeaderboard,
  getRatingRankings,
  type ActiveRankingRow,
  type LeaderboardFilter,
  type LeaderboardScope,
  type StatMetric,
} from '../engine/simulation';
import { getFlagDataUri } from '../assets/offline/flags';
import { getCrestDataUri } from '../assets/offline/crests';

interface LeaderboardsViewProps {
  state: GameState;
  forcedTab?: RankingsTab;
  onOpenPlayer: (playerId: string) => void;
  onOpenClub: (clubId: string) => void;
}

type RankingsTab = 'performance' | 'rating' | 'stats';

const PAGE_SIZE = 60;

const METRICS: { id: StatMetric; label: string }[] = [
  { id: 'goals', label: 'Goals' },
  { id: 'assists', label: 'Assists' },
  { id: 'avgRating', label: 'Avg Rating' },
  { id: 'cleanSheets', label: 'Clean Sheets' },
  { id: 'goalsConceded', label: 'Goals Conceded' },
];

const FILTERS: { id: LeaderboardFilter; label: string }[] = [
  { id: 'all', label: 'All Players' },
  { id: 'active', label: 'Active' },
  { id: 'retired', label: 'Retired' },
  { id: 'gkOnly', label: 'Goalkeepers Only' },
];

const POS_OPTIONS: (Position | 'ALL')[] = ['ALL', 'GK', 'DEF', 'MID', 'FWD'];

function RankDeltaBadge({ delta }: { delta: number }) {
  if (delta > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
        <ArrowUp className="h-2.5 w-2.5" />+{delta}
      </span>
    );
  }
  if (delta < 0) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30">
        <ArrowDown className="h-2.5 w-2.5" />{delta}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-mono tabular-nums text-slate-400">
      <Minus className="h-2.5 w-2.5" />
    </span>
  );
}

function OvrBadge({ ovr, delta }: { ovr: number; delta?: number }) {
  const tone =
    ovr >= 90
      ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/40'
      : ovr >= 84
      ? 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/35'
      : ovr >= 78
      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30'
      : 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`inline-flex items-center justify-center rounded border px-1.5 py-0.5 font-mono text-xs font-bold tabular-nums min-w-[30px] ${tone}`}>
        {ovr}
      </span>
      {delta !== undefined && delta !== 0 && (
        <span className={`text-[10px] font-mono font-bold tabular-nums ${delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
          {delta > 0 ? `+${delta}` : delta}
        </span>
      )}
    </span>
  );
}

export function LeaderboardsView({ state, forcedTab, onOpenPlayer, onOpenClub }: LeaderboardsViewProps) {
  const [innerTab, setInnerTab] = useState<RankingsTab>(forcedTab ?? 'performance');
  const tab: RankingsTab = forcedTab ?? innerTab;
  const setTab = (next: RankingsTab) => setInnerTab(next);
  const [metric, setMetric] = useState<StatMetric>('goals');
  const [filter, setFilter] = useState<LeaderboardFilter>('all');
  const [scope, setScope] = useState<LeaderboardScope>('season');
  const [posFilter, setPosFilter] = useState<Position | 'ALL'>('ALL');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [includeYouth, setIncludeYouth] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);

  const resetPageAnd = (fn: () => void) => {
    setPage(0);
    fn();
  };

  const performanceRows = useMemo(
    () =>
      tab === 'performance'
        ? getActivePerformanceRankings(state, { pos: posFilter, leagueId: leagueFilter, query, includeYouth })
        : [],
    [state, tab, posFilter, leagueFilter, query, includeYouth]
  );

  const ratingRows = useMemo(
    () =>
      tab === 'rating'
        ? getRatingRankings(state, { pos: posFilter, leagueId: leagueFilter, query, includeYouth })
        : [],
    [state, tab, posFilter, leagueFilter, query, includeYouth]
  );

  const statRows = useMemo(() => {
    if (tab !== 'stats') return [];
    const base = getRankedLeaderboard(state, metric, filter, scope, 400);
    if (!query.trim()) return base;
    const q = query.toLowerCase();
    return base.filter((r) => r.player.name.toLowerCase().includes(q) || r.clubName.toLowerCase().includes(q));
  }, [state, tab, metric, filter, scope, query]);

  const activeList: ActiveRankingRow[] = tab === 'performance' ? performanceRows : ratingRows;
  const totalCount = tab === 'stats' ? statRows.length : activeList.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageSliceActive = activeList.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const pageSliceStats = statRows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const metricLabel = METRICS.find((m) => m.id === metric)?.label ?? 'Value';

  const bannedList = useMemo(() => getBannedPlayersList(state, { limit: 24 }), [state]);

  return (
    <div className="space-y-4">
      {/* Global Banned & Suspended Players Strip (Names, Club, Competition, Matches Out) */}
      {bannedList.length > 0 && (
        <div className="rounded-xl border border-red-300 dark:border-red-900/60 bg-red-50/90 dark:bg-red-950/25 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold flex items-center gap-1.5 text-red-700 dark:text-red-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Currently Banned &amp; Suspended Players ({bannedList.length})
            </span>
            <span className="text-[10px] text-red-600/80 dark:text-red-300/80">Tap a player to view full card history</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {bannedList.map((b, i) => (
              <button
                key={`${b.player.id}_${b.compType}_${i}`}
                onClick={() => onOpenPlayer(b.player.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-800/60 bg-white dark:bg-[#220e13] px-2.5 py-1 text-[11px] hover:border-red-500 transition-colors"
              >
                <span className="font-semibold">{b.player.name}</span>
                {b.club && <span className="text-slate-400">({b.club.shortName})</span>}
                <span className="font-mono font-bold text-red-600 dark:text-red-400">BAN {b.matches}m</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">{b.compName} · {b.reason}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Top Tabs & Filters Card */}
      <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-white dark:bg-[#1f1015] p-4 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">
              {tab === 'performance'
                ? 'Active Player Performance Rankings'
                : tab === 'rating'
                ? 'Player Rating Rankings (High → Low)'
                : 'Global Stat Leaderboards'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {tab === 'performance'
                ? 'Dynamic rankings for all active players — shifts with match rating, goals, assists, clean sheets, MVPs, OVR & red-card discipline.'
                : tab === 'rating'
                ? 'All active players ranked strictly from highest Overall Rating (OVR) to lowest, with live rank & OVR change tracking.'
                : 'Complete historical & seasonal tracking for active and retired players.'}
            </p>
          </div>
          <span className="rounded-md bg-rose-100 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800/60 px-2.5 py-1 text-[11px] font-mono font-bold text-rose-800 dark:text-rose-200 tabular-nums">
            {totalCount.toLocaleString()} players
          </span>
        </div>

        {/* Mode Tabs (shown when not locked by a dedicated sidebar tab) */}
        {!forcedTab && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/40 p-1">
            <button
              onClick={() => resetPageAnd(() => setTab('performance'))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                tab === 'performance'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-rose-100 dark:hover:bg-rose-900/40'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" /> Active Performance Rankings
            </button>
            <button
              onClick={() => resetPageAnd(() => setTab('rating'))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                tab === 'rating'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-rose-100 dark:hover:bg-rose-900/40'
              }`}
            >
              <Star className="h-3.5 w-3.5" /> Rating Rankings (High → Low)
            </button>
            <button
              onClick={() => resetPageAnd(() => setTab('stats'))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                tab === 'stats'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-rose-100 dark:hover:bg-rose-900/40'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" /> Stat Leaderboards
            </button>
          </div>
        )}

        {/* Sub-filters */}
        {tab === 'stats' ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900/60 p-1">
              {(['season', 'career'] as LeaderboardScope[]).map((sc) => (
                <button
                  key={sc}
                  onClick={() => resetPageAnd(() => setScope(sc))}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                    scope === sc ? 'bg-white dark:bg-[#2a141c] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {sc === 'career' ? 'Career Totals' : `${state.settings.seasonLabel} Season`}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900/60 p-1">
              {METRICS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => resetPageAnd(() => setMetric(m.id))}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    metric === m.id ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900/60 p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => resetPageAnd(() => setFilter(f.id))}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    filter === f.id ? 'bg-white dark:bg-[#2a141c] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-950/35 p-1">
              {POS_OPTIONS.map((pos) => (
                <button
                  key={pos}
                  onClick={() => resetPageAnd(() => setPosFilter(pos))}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md ${
                    posFilter === pos
                      ? 'bg-white dark:bg-[#2c151d] text-rose-700 dark:text-rose-200 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>
            <select
              value={leagueFilter}
              onChange={(e) => resetPageAnd(() => setLeagueFilter(e.target.value))}
              className="rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30 px-2.5 py-1.5 text-xs focus:outline-none focus:border-rose-500"
            >
              <option value="ALL">All Leagues &amp; Free Agents</option>
              {state.leagues.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none px-2 py-1">
              <input
                type="checkbox"
                checked={includeYouth}
                onChange={(e) => resetPageAnd(() => setIncludeYouth(e.target.checked))}
                className="accent-rose-600"
              />
              Include unused youth
            </label>
          </div>
        )}

        {/* Search + Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => resetPageAnd(() => setQuery(e.target.value))}
              placeholder="Search player or club..."
              className="w-full rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/60 dark:bg-[#170c10] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-rose-500"
            />
          </div>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5 text-xs">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={safePage === 0}
                className="rounded-md border border-rose-200 dark:border-rose-900/50 p-1 disabled:opacity-40 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 px-1">
                {safePage + 1} / {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={safePage >= totalPages - 1}
                className="rounded-md border border-rose-200 dark:border-rose-900/50 p-1 disabled:opacity-40 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                aria-label="Next page"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Table Card */}
      <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-white dark:bg-[#1f1015] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          {tab === 'performance' && (
            <table className="w-full text-xs">
              <thead className="bg-rose-50/80 dark:bg-rose-950/40 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2.5 text-left font-semibold w-14">Rank</th>
                  <th className="px-2 py-2.5 text-left font-semibold w-16">Move</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Player</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Club</th>
                  <th className="px-2 py-2.5 text-left font-semibold">Pos</th>
                  <th className="px-2 py-2.5 text-center font-semibold">OVR</th>
                  <th className="px-2 py-2.5 text-right font-semibold">Apps</th>
                  <th className="px-2 py-2.5 text-right font-semibold">G</th>
                  <th className="px-2 py-2.5 text-right font-semibold">A</th>
                  <th className="px-2 py-2.5 text-right font-semibold">CS</th>
                  <th className="px-2 py-2.5 text-right font-semibold">Avg</th>
                  <th className="px-2 py-2.5 text-center font-semibold">Y / R</th>
                  <th className="px-3 py-2.5 text-right font-semibold text-rose-700 dark:text-rose-300">Perf Score ↓</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100 dark:divide-rose-950/60">
                {pageSliceActive.map((r) => {
                  const p = r.player;
                  const s = p.currentSeason;
                  return (
                    <tr key={p.id} className="hover:bg-rose-50/60 dark:hover:bg-rose-950/30 transition-colors">
                      <td className="px-3 py-2.5 font-mono font-bold tabular-nums text-slate-700 dark:text-slate-200">
                        #{r.rank}
                      </td>
                      <td className="px-2 py-2.5">
                        <RankDeltaBadge delta={r.delta} />
                      </td>
                      <td className="px-3 py-2.5">
                        <button onClick={() => onOpenPlayer(p.id)} className="flex items-center gap-2 text-left hover:text-rose-600 dark:hover:text-rose-300">
                          <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px] shrink-0" />
                          <span className="font-semibold truncate max-w-[155px]">{p.name}</span>
                          <span className="text-[10px] font-mono text-slate-400">{p.age}</span>
                          {(p.suspendedMatches ?? 0) > 0 && (
                            <span className="rounded bg-red-500/20 text-red-700 dark:text-red-300 px-1 py-0.5 text-[9px] font-bold">SUS</span>
                          )}
                          {p.injuryDays > 0 && (
                            <span className="rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 px-1 py-0.5 text-[9px] font-bold">INJ</span>
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        {r.crestClub ? (
                          <button onClick={() => onOpenClub(r.crestClub!.id)} className="flex items-center gap-1.5 hover:underline">
                            <img src={getCrestDataUri(r.crestClub)} alt={r.clubName} className="h-4 w-4 shrink-0" />
                            <span className="truncate max-w-[130px]">{r.clubName}</span>
                          </button>
                        ) : (
                          <span className="text-slate-500">{r.clubName}</span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 font-mono text-slate-500">{p.pos}</td>
                      <td className="px-2 py-2.5 text-center">
                        <OvrBadge ovr={p.ovr} delta={r.ovrDelta} />
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">{s.appearances}</td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">{s.goals}</td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">{s.assists}</td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">{s.cleanSheets}</td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums font-semibold">
                        {s.appearances > 0 ? s.avgRating.toFixed(2) : '—'}
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono tabular-nums text-[11px]">
                        <span className="text-yellow-600 dark:text-yellow-400">{s.yellowCards}</span>
                        <span className="text-slate-400 mx-0.5">/</span>
                        <span className={s.redCards > 0 ? 'text-red-600 dark:text-red-400 font-bold' : 'text-slate-400'}>
                          {s.redCards}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-rose-700 dark:text-rose-300">
                        {r.score.toFixed(1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {tab === 'rating' && (
            <table className="w-full text-xs">
              <thead className="bg-rose-50/80 dark:bg-rose-950/40 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2.5 text-left font-semibold w-14">Rank</th>
                  <th className="px-2 py-2.5 text-left font-semibold w-16">Move</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Player</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Club</th>
                  <th className="px-2 py-2.5 text-left font-semibold">Pos</th>
                  <th className="px-2 py-2.5 text-right font-semibold">Age</th>
                  <th className="px-2 py-2.5 text-right font-semibold">POT</th>
                  <th className="px-2 py-2.5 text-right font-semibold">Avg</th>
                  <th className="px-2 py-2.5 text-center font-semibold">Y / R</th>
                  <th className="px-3 py-2.5 text-right font-semibold text-rose-700 dark:text-rose-300">OVR (High → Low) ↓</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100 dark:divide-rose-950/60">
                {pageSliceActive.map((r) => {
                  const p = r.player;
                  const s = p.currentSeason;
                  return (
                    <tr key={p.id} className="hover:bg-rose-50/60 dark:hover:bg-rose-950/30 transition-colors">
                      <td className="px-3 py-2.5 font-mono font-bold tabular-nums text-slate-700 dark:text-slate-200">
                        #{r.rank}
                      </td>
                      <td className="px-2 py-2.5">
                        <RankDeltaBadge delta={r.delta} />
                      </td>
                      <td className="px-3 py-2.5">
                        <button onClick={() => onOpenPlayer(p.id)} className="flex items-center gap-2 text-left hover:text-rose-600 dark:hover:text-rose-300">
                          <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px] shrink-0" />
                          <span className="font-semibold truncate max-w-[165px]">{p.name}</span>
                          {(p.suspendedMatches ?? 0) > 0 && (
                            <span className="rounded bg-red-500/20 text-red-700 dark:text-red-300 px-1 py-0.5 text-[9px] font-bold">SUS</span>
                          )}
                          {p.injuryDays > 0 && (
                            <span className="rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 px-1 py-0.5 text-[9px] font-bold">INJ</span>
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        {r.crestClub ? (
                          <button onClick={() => onOpenClub(r.crestClub!.id)} className="flex items-center gap-1.5 hover:underline">
                            <img src={getCrestDataUri(r.crestClub)} alt={r.clubName} className="h-4 w-4 shrink-0" />
                            <span className="truncate max-w-[140px]">{r.clubName}</span>
                          </button>
                        ) : (
                          <span className="text-slate-500">{r.clubName}</span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 font-mono text-slate-500">{p.pos}</td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">{p.age}</td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                        {p.potentialOvr}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                        {s.appearances > 0 ? s.avgRating.toFixed(2) : '—'}
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono tabular-nums text-[11px]">
                        <span className="text-yellow-600 dark:text-yellow-400">{s.yellowCards}</span>
                        <span className="text-slate-400 mx-0.5">/</span>
                        <span className={s.redCards > 0 ? 'text-red-600 dark:text-red-400 font-bold' : 'text-slate-400'}>
                          {s.redCards}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <OvrBadge ovr={p.ovr} delta={r.ovrDelta} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {tab === 'stats' && (
            <table className="w-full text-xs">
              <thead className="bg-rose-50/80 dark:bg-rose-950/40 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold w-12">Rank</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Player</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Club / Status</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Pos</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Apps</th>
                  <th className="px-3 py-2.5 text-right font-semibold">G</th>
                  <th className="px-3 py-2.5 text-right font-semibold">A</th>
                  <th className="px-3 py-2.5 text-right font-semibold">CS</th>
                  <th className="px-3 py-2.5 text-right font-semibold">GC</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Avg</th>
                  <th className="px-2 py-2.5 text-center font-semibold">Y / R</th>
                  <th className="px-4 py-2.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">{metricLabel} ↓</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100 dark:divide-rose-950/60">
                {pageSliceStats.map((r, idx) => {
                  const p = r.player;
                  const s =
                    scope === 'career'
                      ? {
                          apps: p.careerTotals.totalAppearances,
                          g: p.careerTotals.totalGoals,
                          a: p.careerTotals.totalAssists,
                          cs: p.careerTotals.totalCleanSheets,
                          gc: p.careerTotals.totalGoalsConceded,
                          avg: p.careerTotals.careerAvgRating,
                        }
                      : {
                          apps: p.currentSeason.appearances,
                          g: p.currentSeason.goals,
                          a: p.currentSeason.assists,
                          cs: p.currentSeason.cleanSheets,
                          gc: p.currentSeason.goalsConceded,
                          avg: p.currentSeason.avgRating,
                        };
                  return (
                    <tr key={p.id} className="hover:bg-rose-50/60 dark:hover:bg-rose-950/30 transition-colors">
                      <td className="px-4 py-2.5 font-mono font-bold tabular-nums text-slate-500">
                        #{safePage * PAGE_SIZE + idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <button onClick={() => onOpenPlayer(p.id)} className="flex items-center gap-2 text-left hover:text-rose-600 dark:hover:text-rose-300">
                          <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px]" />
                          <span className="font-semibold">{p.name}</span>
                          {p.isRetired && <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">RET</span>}
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        {r.crestClub ? (
                          <button onClick={() => onOpenClub(r.crestClub!.id)} className="flex items-center gap-1.5 hover:underline">
                            <img src={getCrestDataUri(r.crestClub)} alt={r.clubName} className="h-4 w-4" />
                            <span className="truncate max-w-[140px]">{r.clubName}</span>
                          </button>
                        ) : (
                          <span className="text-slate-500">{r.clubName}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-500">{p.pos}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{s.apps}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{s.g}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{s.a}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{s.cs}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{s.gc}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{s.avg.toFixed(2)}</td>
                      <td className="px-2 py-2.5 text-center font-mono tabular-nums text-[11px]">
                        <span className="text-yellow-600 dark:text-yellow-400">{p.currentSeason.yellowCards}</span>
                        <span className="text-slate-400 mx-0.5">/</span>
                        <span className={p.currentSeason.redCards > 0 ? 'text-red-600 dark:text-red-400 font-bold' : 'text-slate-400'}>
                          {p.currentSeason.redCards}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {metric === 'avgRating' ? r.value.toFixed(2) : r.value}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
