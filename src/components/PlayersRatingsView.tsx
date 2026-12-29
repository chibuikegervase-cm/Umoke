import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, Users } from 'lucide-react';
import type { GameState, Player, Position } from '../types/game';
import { COUNTRY_NAMES, getFlagDataUri } from '../assets/offline/flags';
import { getCrestDataUri } from '../assets/offline/crests';
import { formatMoney } from '../engine/currency';
import { getPlayerBirthMonthDay } from '../engine/simulation';

interface PlayersRatingsViewProps {
  state: GameState;
  onOpenPlayer: (playerId: string) => void;
  onOpenClub: (clubId: string) => void;
}

type StatusFilter = 'squadYouth' | 'active' | 'youth' | 'all' | 'free' | 'retired';
type SortKey = 'ovr' | 'pot' | 'age' | 'birthday' | 'value' | 'name';

const PAGE_SIZE = 60;
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatBirthdayMd(md: string): string {
  const m = parseInt(md.slice(0, 2), 10);
  const d = parseInt(md.slice(3, 5), 10);
  if (!m || !d || m < 1 || m > 12) return md;
  return `${SHORT_MONTHS[m - 1]} ${d}`;
}

function ovrBadgeClass(ovr: number): string {
  if (ovr >= 90) return 'bg-emerald-600 text-white';
  if (ovr >= 85) return 'bg-sky-600 text-white';
  if (ovr >= 80) return 'bg-teal-600/90 text-white';
  if (ovr >= 75) return 'bg-slate-700 text-white dark:bg-slate-600';
  return 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
}

export function PlayersRatingsView({ state, onOpenPlayer, onOpenClub }: PlayersRatingsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('squadYouth');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [clubFilter, setClubFilter] = useState<string>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [birthMonthFilter, setBirthMonthFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('ovr');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const { currency, exchangeRates } = state.settings;

  const allPlayers = useMemo(() => Object.values(state.players), [state.players]);

  const leagueByClubId = useMemo(() => {
    const map: Record<string, string> = {};
    state.leagues.forEach((l) => {
      l.clubIds.forEach((cid) => {
        map[cid] = l.id;
      });
    });
    return map;
  }, [state.leagues]);

  const availableClubs = useMemo(() => {
    return Object.values(state.clubs)
      .filter((c) => leagueFilter === 'ALL' || c.leagueId === leagueFilter)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state.clubs, leagueFilter]);

  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    allPlayers.forEach((p) => {
      if (p.nationality) set.add(p.nationality);
    });
    return [...set].sort((a, b) => (COUNTRY_NAMES[a] ?? a).localeCompare(COUNTRY_NAMES[b] ?? b));
  }, [allPlayers]);

  const statusCounts = useMemo(() => {
    let active = 0;
    let free = 0;
    let youth = 0;
    let retired = 0;
    allPlayers.forEach((p) => {
      if (p.isRetired) retired += 1;
      else if (p.isYouth) youth += 1;
      else {
        active += 1;
        if (!p.clubId) free += 1;
      }
    });
    return { active, all: allPlayers.length, free, youth, retired };
  }, [allPlayers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allPlayers.filter((p) => {
      if (statusFilter === 'squadYouth' && p.isRetired) return false;
      if (statusFilter === 'active' && (p.isRetired || p.isYouth)) return false;
      if (statusFilter === 'free' && (p.isRetired || p.isYouth || Boolean(p.clubId))) return false;
      if (statusFilter === 'youth' && (p.isRetired || !p.isYouth)) return false;
      if (statusFilter === 'retired' && !p.isRetired) return false;
      if (posFilter !== 'ALL' && p.pos !== posFilter) return false;
      if (countryFilter !== 'ALL' && p.nationality !== countryFilter) return false;
      if (birthMonthFilter !== 'ALL' && getPlayerBirthMonthDay(p).slice(0, 2) !== birthMonthFilter) return false;
      if (clubFilter !== 'ALL' && p.clubId !== clubFilter) return false;
      if (leagueFilter !== 'ALL') {
        const lid = p.clubId ? leagueByClubId[p.clubId] : undefined;
        if (lid !== leagueFilter) return false;
      }
      if (q) {
        const club = p.clubId ? state.clubs[p.clubId] : undefined;
        const country = (COUNTRY_NAMES[p.nationality] ?? p.nationality).toLowerCase();
        const match =
          p.name.toLowerCase().includes(q) ||
          (club?.name.toLowerCase().includes(q) ?? false) ||
          (club?.shortName.toLowerCase().includes(q) ?? false) ||
          country.includes(q);
        if (!match) return false;
      }
      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    list.sort((a: Player, b: Player) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name) * mult;
      if (sortKey === 'age') return (a.age - b.age) * mult || b.ovr - a.ovr;
      if (sortKey === 'birthday') return getPlayerBirthMonthDay(a).localeCompare(getPlayerBirthMonthDay(b)) * mult || b.ovr - a.ovr;
      if (sortKey === 'pot') return (a.potentialOvr - b.potentialOvr) * mult || b.ovr - a.ovr;
      if (sortKey === 'value') return (a.value - b.value) * mult || b.ovr - a.ovr;
      return (a.ovr - b.ovr) * mult || b.potentialOvr - a.potentialOvr;
    });
    return list;
  }, [allPlayers, statusFilter, posFilter, countryFilter, birthMonthFilter, clubFilter, leagueFilter, search, sortKey, sortDir, leagueByClubId, state.clubs]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'age' || key === 'birthday' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const sortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'desc' ? <ArrowDown className="h-3 w-3 inline ml-0.5" /> : <ArrowUp className="h-3 w-3 inline ml-0.5" />;
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-lg bg-sky-600/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Users className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight">All Players &amp; Ratings Directory</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {filtered.length.toLocaleString()} matching · {allPlayers.length.toLocaleString()} total players with real names, ratings, club names &amp; logos
            </p>
          </div>
        </div>

        {/* Status Chips */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {([
            ['squadYouth', `Squad + Youth (${statusCounts.active + statusCounts.youth})`],
            ['active', `Senior (${statusCounts.active})`],
            ['youth', `Youth U19 (${statusCounts.youth})`],
            ['free', `Free (${statusCounts.free})`],
            ['retired', `Legends (${statusCounts.retired})`],
            ['all', `All (${statusCounts.all})`],
          ] as [StatusFilter, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => { setStatusFilter(id); setPage(1); }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                statusFilter === id
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters Row */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search player name, club, or country..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
            <button
              key={pos}
              onClick={() => { setPosFilter(pos); setPage(1); }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                posFilter === pos
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {pos}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by league"
          value={leagueFilter}
          onChange={(e) => { setLeagueFilter(e.target.value); setClubFilter('ALL'); setPage(1); }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs max-w-[180px]"
        >
          <option value="ALL">All Leagues ({state.leagues.length})</option>
          {state.leagues.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>

        <select
          aria-label="Filter by club"
          value={clubFilter}
          onChange={(e) => { setClubFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs max-w-[180px]"
        >
          <option value="ALL">All Clubs ({availableClubs.length})</option>
          {availableClubs.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <select
          aria-label="Filter by country"
          value={countryFilter}
          onChange={(e) => { setCountryFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs max-w-[160px]"
        >
          <option value="ALL">All Countries</option>
          {availableCountries.map((code) => (
            <option key={code} value={code}>{COUNTRY_NAMES[code] ?? code}</option>
          ))}
        </select>

        <select
          aria-label="Filter by birth month"
          value={birthMonthFilter}
          onChange={(e) => { setBirthMonthFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs"
        >
          <option value="ALL">All Birthdays</option>
          {SHORT_MONTHS.map((mName, idx) => (
            <option key={mName} value={String(idx + 1).padStart(2, '0')}>
              Born {mName}
            </option>
          ))}
        </select>
      </div>

      {/* Players Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 border-b border-slate-200 dark:border-slate-800 sticky top-0">
              <tr>
                <th className="px-3 py-2.5 text-right font-medium w-10">#</th>
                <th className="px-3 py-2.5 text-left font-medium">
                  <button onClick={() => handleSort('name')} className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
                    Player {sortIcon('name')}
                  </button>
                </th>
                <th className="px-3 py-2.5 text-left font-medium">Club</th>
                <th className="px-2.5 py-2.5 text-center font-medium">Pos</th>
                <th className="px-2.5 py-2.5 text-center font-medium">
                  <button onClick={() => handleSort('age')} className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
                    Age {sortIcon('age')}
                  </button>
                </th>
                <th className="px-2.5 py-2.5 text-center font-medium">
                  <button onClick={() => handleSort('birthday')} className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
                    Birthday {sortIcon('birthday')}
                  </button>
                </th>
                <th className="px-2.5 py-2.5 text-center font-medium">
                  <button onClick={() => handleSort('ovr')} className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
                    OVR {sortIcon('ovr')}
                  </button>
                </th>
                <th className="px-2.5 py-2.5 text-center font-medium">
                  <button onClick={() => handleSort('pot')} className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
                    POT {sortIcon('pot')}
                  </button>
                </th>
                <th className="px-2 py-2.5 text-center font-medium hidden xl:table-cell">PAC</th>
                <th className="px-2 py-2.5 text-center font-medium hidden xl:table-cell">SHO</th>
                <th className="px-2 py-2.5 text-center font-medium hidden xl:table-cell">PAS</th>
                <th className="px-2 py-2.5 text-center font-medium hidden xl:table-cell">DEF</th>
                <th className="px-2 py-2.5 text-center font-medium hidden xl:table-cell">PHY</th>
                <th className="px-2 py-2.5 text-center font-medium hidden xl:table-cell">STA</th>
                <th className="px-4 py-2.5 text-right font-medium">
                  <button onClick={() => handleSort('value')} className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap">
                    Value {sortIcon('value')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={15} className="px-4 py-10 text-center text-slate-500">
                    No players match your current filters.
                  </td>
                </tr>
              ) : (
                pageRows.map((p, idx) => {
                  const club = p.clubId ? state.clubs[p.clubId] : undefined;
                  const rank = (safePage - 1) * PAGE_SIZE + idx + 1;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-3 py-2 text-right font-mono text-[11px] text-slate-400 tabular-nums">
                        {rank}
                      </td>
                      <td className="px-3 py-2">
                        <button
                          onClick={() => onOpenPlayer(p.id)}
                          className="flex items-center gap-2 font-semibold text-left hover:underline"
                        >
                          <img
                            src={getFlagDataUri(p.nationality)}
                            alt={COUNTRY_NAMES[p.nationality] ?? p.nationality}
                            title={COUNTRY_NAMES[p.nationality] ?? p.nationality}
                            className="h-3.5 w-5 rounded-[2px] object-cover shrink-0"
                          />
                          <span className="truncate max-w-[180px]">{p.name}</span>
                          {p.ovr >= 91 && (p.rivalries?.length ?? 0) > 0 && (
                            <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">Rivalry</span>
                          )}
                          {p.isRetired && (
                            <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">Legend</span>
                          )}
                          {p.isYouth && !p.isRetired && (
                            <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400 shrink-0">U19</span>
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-2">
                        {club ? (
                          <button
                            onClick={() => onOpenClub(club.id)}
                            className="flex items-center gap-2 hover:underline text-left min-w-0"
                          >
                            <img
                              src={getCrestDataUri(club)}
                              alt={club.name}
                              className="h-5 w-5 object-contain shrink-0"
                            />
                            <span className="truncate max-w-[170px] font-medium">{club.name}</span>
                          </button>
                        ) : p.isRetired ? (
                          <span className="text-slate-400">Retired</span>
                        ) : (
                          <span className="font-semibold text-amber-600 dark:text-amber-400">Free Agent</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {p.pos}
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {p.age}
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono tabular-nums text-[11px] text-pink-600 dark:text-pink-400 whitespace-nowrap">
                        {formatBirthdayMd(getPlayerBirthMonthDay(p))}
                      </td>
                      <td className="px-2.5 py-2 text-center">
                        <span className={`inline-block min-w-[30px] rounded px-1.5 py-0.5 font-mono font-bold tabular-nums ${ovrBadgeClass(p.ovr)}`}>
                          {p.ovr}
                        </span>
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        {p.potentialOvr}
                      </td>
                      <td className="px-2 py-2 text-center font-mono tabular-nums text-slate-500 hidden xl:table-cell">{p.stats.pac}</td>
                      <td className="px-2 py-2 text-center font-mono tabular-nums text-slate-500 hidden xl:table-cell">{p.stats.sho}</td>
                      <td className="px-2 py-2 text-center font-mono tabular-nums text-slate-500 hidden xl:table-cell">{p.stats.pas}</td>
                      <td className="px-2 py-2 text-center font-mono tabular-nums text-slate-500 hidden xl:table-cell">{p.stats.def}</td>
                      <td className="px-2 py-2 text-center font-mono tabular-nums text-slate-500 hidden xl:table-cell">{p.stats.phy}</td>
                      <td className="px-2 py-2 text-center font-mono tabular-nums text-slate-500 hidden xl:table-cell">{p.stats.sta}</td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {p.isRetired ? '—' : formatMoney(p.value, currency, exchangeRates)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-500 tabular-nums">
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length.toLocaleString()}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <span className="font-mono font-semibold px-2 tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
