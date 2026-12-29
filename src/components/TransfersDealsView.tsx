import { useMemo, useState } from 'react';
import { ArrowRight, Lock, RefreshCw, Search, Swords } from 'lucide-react';
import type { GameState } from '../types/game';
import { getFlagDataUri } from '../assets/offline/flags';
import { getCrestDataUri } from '../assets/offline/crests';
import { formatMoney, isBlockbusterUsd } from '../engine/currency';
import { isOwnerDelegatedClub, isUserClubOwner } from '../engine/simulation';

interface TransfersDealsViewProps {
  state: GameState;
  onExecuteTransfer: (playerId: string, feeUsd: number, type: 'permanent' | 'loan') => void;
  onRespondOffer: (offerId: string, accept: boolean) => void;
  onHireCoach: (coachId: string, clubId?: string) => void;
  onSackManager?: (clubId: string) => void;
  onSimulateMarketDay: () => void;
  onOpenPlayer: (playerId: string) => void;
  onOpenClub: (clubId: string) => void;
  onOpenManager?: (coachId: string) => void;
}

export function TransfersDealsView({
  state,
  onExecuteTransfer,
  onRespondOffer,
  onHireCoach,
  onSackManager,
  onSimulateMarketDay,
  onOpenPlayer,
  onOpenClub,
  onOpenManager,
}: TransfersDealsViewProps) {
  const [subTab, setSubTab] = useState<'deals' | 'market' | 'freeAgents' | 'coaches' | 'inbox'>('deals');
  const [dealFilter, setDealFilter] = useState<'all' | 'blockbuster' | 'loan' | 'free' | 'refused'>('all');
  const [playerStatusFilter, setPlayerStatusFilter] = useState<'all' | 'free' | 'wantsOut' | 'employed'>('all');
  const [playerPosFilter, setPlayerPosFilter] = useState<'ALL' | 'GK' | 'DEF' | 'MID' | 'FWD'>('ALL');
  const [coachFilter, setCoachFilter] = useState<'all' | 'free' | 'employed' | 'retired'>('all');
  const [coachSearch, setCoachSearch] = useState('');
  const [search, setSearch] = useState('');
  const ownedClubs = useMemo(
    () => Object.values(state.clubs).filter((c) => isUserClubOwner(state, c.id)),
    [state.clubs, state.userOwnedClubIds]
  );
  const hireClubChoices = ownedClubs.length > 0 ? ownedClubs : [state.clubs[state.userClubId]].filter(Boolean);
  const [targetCoachClubId, setTargetCoachClubId] = useState<string>(() => state.userClubId);
  const effectiveTargetClubId = hireClubChoices.some((c) => c.id === targetCoachClubId)
    ? targetCoachClubId
    : state.userClubId;
  const { currency, exchangeRates } = state.settings;
  const userClub = state.clubs[state.userClubId];
  const ownerDelegated = isOwnerDelegatedClub(state, state.userClubId);
  const headCoach = userClub?.coachId ? state.coaches[userClub.coachId] : undefined;

  const marketPlayers = useMemo(() => {
    const q = search.toLowerCase();
    return Object.values(state.players)
      .filter((p) => !p.isRetired && !p.isYouth)
      .filter((p) => {
        if (playerStatusFilter === 'free') return !p.clubId;
        if (playerStatusFilter === 'wantsOut') return Boolean(p.transferRequest?.active || p.mind?.wantsTransfer || p.unhappyForGameTime);
        if (playerStatusFilter === 'employed') return Boolean(p.clubId);
        return true;
      })
      .filter((p) => playerPosFilter === 'ALL' || p.pos === playerPosFilter)
      .filter((p) => !q || p.name.toLowerCase().includes(q) || (p.clubId ? (state.clubs[p.clubId]?.name.toLowerCase().includes(q) ?? false) : 'free agent'.includes(q)))
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 80);
  }, [state.players, state.clubs, search, playerStatusFilter, playerPosFilter]);

  const freeAgents = useMemo(
    () =>
      Object.values(state.players)
        .filter((p) => !p.isRetired && !p.isYouth && !p.clubId)
        .sort((a, b) => b.ovr - a.ovr),
    [state.players]
  );

  const allCoaches = useMemo(() => Object.values(state.coaches), [state.coaches]);
  const freeCoaches = useMemo(
    () => allCoaches.filter((c) => c.status === 'freeAgent' || c.status === 'sacked'),
    [allCoaches]
  );
  const filteredCoaches = useMemo(() => {
    const q = coachSearch.toLowerCase();
    return allCoaches
      .filter((c) => {
        if (coachFilter === 'free') return c.status === 'freeAgent' || c.status === 'sacked';
        if (coachFilter === 'employed') return c.status === 'active' && Boolean(c.clubId);
        if (coachFilter === 'retired') return c.isRetired || c.status === 'retired';
        return true;
      })
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (c.clubId ? (state.clubs[c.clubId]?.name.toLowerCase().includes(q) ?? false) : false))
      .sort((a, b) => b.trophies.length - a.trophies.length || b.reputation - a.reputation);
  }, [allCoaches, coachFilter, coachSearch, state.clubs]);

  const pendingOffers = state.transferOffers.filter((o) => o.status === 'pending');

  return (
    <div className="space-y-5">
      {/* Transfer Deals Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-1.5">
          {([
            ['deals', `Transfer Deals (${state.completedDeals.length})`],
            ['market', 'All Players'],
            ['freeAgents', `Free Players (${freeAgents.length})`],
            ['coaches', `All Managers (${allCoaches.length})`],
            ['inbox', `Incoming Bids (${pendingOffers.length})`],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSubTab(id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                subTab === id ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onSimulateMarketDay}
            className="flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Simulate Market Day
          </button>
          <div className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
            Budget: {formatMoney(userClub.budget, currency, exchangeRates)}
          </div>
        </div>
      </div>

      {/* Dedicated TRANSFER DEALS Log Tab */}
      {subTab === 'deals' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold">Global Living Transfer Market</h2>
              <p className="text-xs text-slate-500">Autonomous AI club-to-club transfers, $50M+ blockbusters, loans, free signings & rival refusals.</p>
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {([
                ['all', 'All'],
                ['blockbuster', '$50M+'],
                ['loan', 'Loans'],
                ['free', 'Free'],
                ['refused', 'Refused'],
              ] as const).map(([fId, label]) => (
                <button
                  key={fId}
                  onClick={() => setDealFilter(fId)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                    dealFilter === fId
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {state.completedDeals
              .filter((d) => {
                if (dealFilter === 'blockbuster') return isBlockbusterUsd(d.feeUsd, state.settings);
                if (dealFilter === 'loan') return d.type === 'loan';
                if (dealFilter === 'free') return d.type === 'free';
                if (dealFilter === 'refused') return d.type === 'refused';
                return true;
              })
              .map((d) => {
              const bb = isBlockbusterUsd(d.feeUsd, state.settings);
              return (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={getFlagDataUri(d.nationality)} alt={d.nationality} className="h-3.5 w-5 rounded-[1px]" />
                    <div>
                      <div className="flex items-center gap-2 font-semibold">
                        <button onClick={() => state.players[d.playerId] && onOpenPlayer(d.playerId)} className="hover:underline">
                          {d.playerName}
                        </button>
                        <span className="font-mono text-slate-500">{d.ovr} OVR</span>
                        {bb && <span className="text-amber-600 dark:text-amber-400 font-bold">$50M+ BLOCKBUSTER</span>}
                        {d.type === 'refused' && <span className="text-red-600 dark:text-red-400 font-bold">REFUSED</span>}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        {d.fromClubId && state.clubs[d.fromClubId] ? (
                          <button onClick={() => onOpenClub(d.fromClubId!)} className="hover:underline text-left">
                            {d.fromClubName}
                          </button>
                        ) : (
                          <span>{d.fromClubName}</span>
                        )}
                        <ArrowRight className="h-3 w-3" />
                        {d.toClubId && state.clubs[d.toClubId] ? (
                          <button onClick={() => onOpenClub(d.toClubId!)} className="font-medium text-slate-700 dark:text-slate-200 hover:underline text-left">
                            {d.toClubName}
                          </button>
                        ) : (
                          <span className="font-medium text-slate-700 dark:text-slate-200">{d.toClubName}</span>
                        )}
                        <span>· {d.date}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-bold text-emerald-600 dark:text-emerald-400">
                      {d.feeUsd > 0 ? formatMoney(d.feeUsd, currency, exchangeRates) : 'Free / Released'}
                    </div>
                    <div className="text-[11px] uppercase text-slate-500">{d.type}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Transfer Market & All Players Search with Status/Free-Agent & Position Filters */}
      {subTab === 'market' && (
        <div className="space-y-4">
          {ownerDelegated && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
              <Lock className="h-4 w-4 text-amber-500 shrink-0" />
              <span>
                <strong>Owner Mode:</strong> Head Coach <strong>{headCoach?.name ?? 'Vacant Manager'}</strong> handles all senior signings and loans. As Owner you manage Player Roles, Youth Academies, and Managerial Appointments.
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search all players or clubs..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {([
                  ['all', 'All Players'],
                  ['free', 'Free Agents'],
                  ['wantsOut', 'Wants Out'],
                  ['employed', 'Employed'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setPlayerStatusFilter(id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                      playerStatusFilter === id
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
                  <button
                    key={pos}
                    onClick={() => setPlayerPosFilter(pos)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                      playerPosFilter === pos
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">Player</th>
                  <th className="px-3 py-2.5 text-left font-medium">Club / Status</th>
                  <th className="px-3 py-2.5 text-left font-medium">Pos</th>
                  <th className="px-3 py-2.5 text-right font-medium">OVR</th>
                  <th className="px-3 py-2.5 text-right font-medium">Value</th>
                  <th className="px-3 py-2.5 text-left font-medium">Mind</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {marketPlayers.map((p) => {
                  const c = p.clubId ? state.clubs[p.clubId] : undefined;
                  const isMine = p.clubId === state.userClubId;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5">
                        <button onClick={() => onOpenPlayer(p.id)} className="flex items-center gap-2 font-semibold hover:underline">
                          <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px]" />
                          <span>{p.name}</span>
                          {p.transferRequest?.active && (
                            <span className="text-[10px] font-bold text-red-600 dark:text-red-400">REQ</span>
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        {c ? (
                          <button onClick={() => onOpenClub(c.id)} className="flex items-center gap-1.5 hover:underline">
                            <img src={getCrestDataUri(c)} alt={c.name} className="h-4 w-4" />
                            <span>{c.shortName}</span>
                          </button>
                        ) : (
                          <span className="font-semibold text-amber-600 dark:text-amber-400">Free Agent</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-500">{p.pos}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">{p.ovr}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatMoney(p.value, currency, exchangeRates)}</td>
                      <td className="px-3 py-2.5 text-slate-500">{p.mind?.personality ?? 'Balanced'}</td>
                      <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                        {isMine ? (
                          <span className="text-[11px] text-slate-400">Your Squad</span>
                        ) : ownerDelegated ? (
                          <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">Coach Only</span>
                        ) : !c ? (
                          <button
                            onClick={() => onExecuteTransfer(p.id, 0, 'permanent')}
                            className="rounded bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Sign Free
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => onExecuteTransfer(p.id, Math.round(p.value * 0.15), 'loan')}
                              className="rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Loan
                            </button>
                            <button
                              onClick={() => onExecuteTransfer(p.id, p.value, 'permanent')}
                              className="rounded bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Buy
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Free Agents Hub */}
      {subTab === 'freeAgents' && (
        <div className="space-y-3">
          {ownerDelegated && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
              <Lock className="h-4 w-4 text-amber-500 shrink-0" />
              <span>
                <strong>Owner Mode:</strong> Senior free-agent signings are handled by your Head Coach ({headCoach?.name ?? 'Vacant'}).
              </span>
            </div>
          )}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {freeAgents.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 flex items-center justify-between gap-3">
                <button onClick={() => onOpenPlayer(p.id)} className="text-left min-w-0">
                  <div className="flex items-center gap-2 font-semibold text-sm truncate">
                    <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px]" />
                    {p.name}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Age {p.age} · {p.pos} · {p.ovr} OVR · {formatMoney(p.wage, currency, exchangeRates)}/wk
                  </div>
                </button>
                <button
                  disabled={ownerDelegated}
                  title={ownerDelegated ? 'Head Coach handles senior signings in Owner Mode' : 'Sign free agent'}
                  onClick={() => !ownerDelegated && onExecuteTransfer(p.id, 0, 'permanent')}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 text-xs font-semibold text-white shrink-0"
                >
                  Sign Free
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ALL Managers Hub with Trophies & Free-Agent Filter */}
      {subTab === 'coaches' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={coachSearch}
                onChange={(e) => setCoachSearch(e.target.value)}
                placeholder="Search all managers or clubs..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hireClubChoices.length > 1 && (
                <label className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-500 whitespace-nowrap">Appoint to:</span>
                  <select
                    aria-label="Target club for manager appointment"
                    value={effectiveTargetClubId}
                    onChange={(e) => setTargetCoachClubId(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] px-2.5 py-1.5 text-xs max-w-[160px]"
                  >
                    {hireClubChoices.map((hc) => (
                      <option key={hc.id} value={hc.id}>
                        {hc.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {([
                  ['all', `All Managers (${allCoaches.length})`],
                  ['free', `Free Agents (${freeCoaches.length})`],
                  ['employed', 'Employed'],
                  ['retired', 'Retired'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setCoachFilter(id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                      coachFilter === id
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredCoaches.map((c) => {
              const club = c.clubId ? state.clubs[c.clubId] : undefined;
              const isFree = c.status === 'freeAgent' || c.status === 'sacked';
              return (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-bold text-sm">
                          <img src={getFlagDataUri(c.nationality)} alt={c.nationality} className="h-3 w-4 rounded-[1px] shrink-0" />
                          {onOpenManager ? (
                            <button onClick={() => onOpenManager(c.id)} className="hover:underline truncate text-left">
                              {c.name}
                            </button>
                          ) : (
                            <span className="truncate">{c.name}</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span>{c.tacticalStyle}</span>
                          <span>·</span>
                          <span className="font-mono">{c.preferredFormation}</span>
                          <span>·</span>
                          <span className="font-mono">Rep {c.reputation}</span>
                          {c.isFormerPlayer && <span className="text-amber-500 font-semibold">· Ex-Player</span>}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                          c.isRetired || c.status === 'retired'
                            ? 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                            : isFree
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                        }`}
                      >
                        {c.isRetired || c.status === 'retired' ? 'Retired' : isFree ? 'Free' : 'Active'}
                      </span>
                    </div>

                    {club && (
                      <button onClick={() => onOpenClub(club.id)} className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 hover:underline">
                        <img src={getCrestDataUri(club)} alt={club.name} className="h-4 w-4 object-contain" />
                        <span>{club.name}</span>
                      </button>
                    )}

                    {/* Visible Trophy Count & Honours */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/70">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                          {c.trophies.length} {c.trophies.length === 1 ? 'Trophy' : 'Trophies'}
                        </span>
                        {(c.rivalries?.length ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                            <Swords className="h-3 w-3" /> {c.rivalries!.length} {c.rivalries!.length === 1 ? 'Rivalry' : 'Rivalries'}
                          </span>
                        )}
                      </div>
                      {c.trophies.length === 0 ? (
                        <div className="text-[11px] text-slate-400 italic">No trophies since 2026/27 yet.</div>
                      ) : (
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                          {c.trophies.slice(0, 3).map((t, idx) => (
                            <div key={idx} className="truncate">• {t}</div>
                          ))}
                          {c.trophies.length > 3 && (
                            <button
                              onClick={() => onOpenManager?.(c.id)}
                              className="text-sky-600 dark:text-sky-400 font-semibold hover:underline"
                            >
                              +{c.trophies.length - 3} more trophies...
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {onOpenManager && (
                      <button
                        onClick={() => onOpenManager(c.id)}
                        className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        View Profile
                      </button>
                    )}
                    {!c.isRetired && c.status !== 'retired' && c.clubId !== effectiveTargetClubId && (
                      <button
                        onClick={() => onHireCoach(c.id, effectiveTargetClubId)}
                        className="rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 text-xs font-semibold shrink-0 whitespace-nowrap"
                      >
                        {isFree ? 'Hire' : 'Poach & Hire'}
                      </button>
                    )}
                    {!isFree && club && isUserClubOwner(state, club.id) && c.status === 'active' && onSackManager && (
                      <button
                        onClick={() => onSackManager(club.id)}
                        className="rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 px-3 py-1.5 text-xs font-semibold shrink-0 whitespace-nowrap"
                      >
                        Sack
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Incoming Bids */}
      {subTab === 'inbox' && (
        <div className="space-y-3">
          {ownerDelegated && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
              <Lock className="h-4 w-4 text-amber-500 shrink-0" />
              <span>
                <strong>Owner Mode:</strong> Incoming senior squad transfer bids are handled by Head Coach <strong>{headCoach?.name ?? 'Vacant Manager'}</strong>.
              </span>
            </div>
          )}
          {pendingOffers.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-8 text-center text-xs text-slate-500">
              No pending transfer bids right now. Advance days to receive incoming offers.
            </div>
          ) : (
            pendingOffers.map((o) => {
              const p = state.players[o.playerId];
              const buyer = state.clubs[o.toClubId];
              if (!p || !buyer) return null;
              return (
                <div key={o.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold flex flex-wrap items-center gap-1">
                      <button onClick={() => onOpenClub(buyer.id)} className="hover:underline text-sky-600 dark:text-sky-400 text-left">
                        {buyer.name}
                      </button>
                      <span>bids {formatMoney(o.feeUsd, currency, exchangeRates)} for</span>
                      <button onClick={() => onOpenPlayer(p.id)} className="hover:underline text-emerald-600 dark:text-emerald-400 text-left">
                        {p.name}
                      </button>
                    </div>
                    <div className="text-xs text-slate-500">{o.date} · Current Value: {formatMoney(p.value, currency, exchangeRates)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={ownerDelegated}
                      onClick={() => !ownerDelegated && onRespondOffer(o.id, false)}
                      className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Reject
                    </button>
                    <button
                      disabled={ownerDelegated}
                      onClick={() => !ownerDelegated && onRespondOffer(o.id, true)}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Accept Bid
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
