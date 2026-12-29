import { useState } from 'react';
import { ArrowUpRight, Crown, Globe, RefreshCw, Sparkles, Star, UserPlus } from 'lucide-react';
import type { GameState, Position, ScoutFilterOptions } from '../types/game';
import { COUNTRY_NAMES, getFlagDataUri } from '../assets/offline/flags';
import { formatMoney } from '../engine/currency';
import { isOwnerDelegatedClub } from '../engine/simulation';
import { AvatarPreview } from './AvatarPreview';

interface YouthAcademyViewProps {
  state: GameState;
  onRefreshScout: (filter?: ScoutFilterOptions) => void;
  onRecruitTargetedYouth: (countryCode: string, position: Position) => void;
  onSignProspect: (prospectId: string) => void;
  onPromoteYouth: (playerId: string) => void;
  onUpgradeAcademy: () => void;
  onUpgradeStadium: () => void;
  onOpenPlayer: (playerId: string) => void;
}

export function YouthAcademyView({
  state,
  onRefreshScout,
  onRecruitTargetedYouth,
  onSignProspect,
  onPromoteYouth,
  onUpgradeAcademy,
  onUpgradeStadium,
  onOpenPlayer,
}: YouthAcademyViewProps) {
  const club = state.clubs[state.userClubId];
  const ownerDelegated = isOwnerDelegatedClub(state, club.id);
  const batch = state.youthScoutBatches[club.id];
  const [scoutCountry, setScoutCountry] = useState<string>(batch?.filterCountry ?? 'ALL');
  const [scoutPosition, setScoutPosition] = useState<Position | 'ALL'>(batch?.filterPosition ?? 'ALL');
  const [directCountry, setDirectCountry] = useState<string>(club.countryCode || 'BR');
  const [directPosition, setDirectPosition] = useState<Position>('FWD');
  const youthPlayers = club.youthIds.map((id) => state.players[id]).filter(Boolean);
  const { currency, exchangeRates } = state.settings;
  const acadCost = club.youthAcademy.level * 12_000_000;
  const sortedCountries = Object.entries(COUNTRY_NAMES).sort((a, b) => a[1].localeCompare(b[1]));

  return (
    <div className="space-y-6">
      {ownerDelegated && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 flex items-center gap-2.5 text-xs">
          <Crown className="h-4 w-4 text-emerald-500 shrink-0" />
          <span className="font-medium text-emerald-800 dark:text-emerald-200">
            <strong>Owner Youth Academy Authority:</strong> While your Head Coach manages the senior squad, you personally oversee global youth recruitment, academy upgrades, and youth promotions.
          </span>
        </div>
      )}

      {/* Infrastructure Upgrade Strip */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Youth Academy · Level {club.youthAcademy.level}/5</div>
            <div className="mt-1 font-mono text-lg font-bold tabular-nums">
              {formatMoney(club.youthAcademy.value, currency, exchangeRates)} Value
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Rep {club.youthAcademy.reputation} · {club.youthAcademy.growthSpeedMultiplier}x Youth Growth · 75+ OVR odds boosted
            </div>
          </div>
          <button
            disabled={club.youthAcademy.level >= 5}
            onClick={onUpgradeAcademy}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            {club.youthAcademy.level >= 5 ? 'Maxed' : `Upgrade (${formatMoney(acadCost, currency, exchangeRates)})`}
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{club.stadium.name} · Level {club.stadium.level}/5</div>
            <div className="mt-1 font-mono text-lg font-bold tabular-nums">
              {club.stadium.capacity.toLocaleString()} / 100,000
            </div>
            <div className="mt-0.5 text-xs text-slate-500 capitalize">
              Roof: {club.stadium.roofType} · Pitch: {club.stadium.pitchCondition}%
            </div>
          </div>
          <button
            disabled={club.stadium.capacity >= 100_000 || club.budget < club.stadium.upgradeCostUsd}
            onClick={onUpgradeStadium}
            className="rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-40 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {club.stadium.capacity >= 100_000
              ? 'Max 100,000'
              : `Expand +${Math.min(10_000, 100_000 - club.stadium.capacity).toLocaleString()} (${formatMoney(club.stadium.upgradeCostUsd, currency, exchangeRates)})`}
          </button>
        </div>
      </div>

      {/* Direct Global Youth Recruitment (Any Country & Any Position) */}
      <div className="rounded-xl border border-sky-500/35 bg-sky-500/8 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-sky-500" />
              Direct Global Youth Signings (Any Country &amp; Position)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Hand-pick any nation around the world and any position to bring a custom-scouted wonderkid straight into {club.shortName}&apos;s academy.
            </p>
          </div>
          <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            Club Budget: {formatMoney(club.budget, currency, exchangeRates)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2">
            <img src={getFlagDataUri(directCountry)} alt={directCountry} className="h-3.5 w-5 rounded-[1px] shrink-0" />
            <span className="font-semibold">Country:</span>
            <select
              value={directCountry}
              onChange={(e) => setDirectCountry(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f141b] px-2.5 py-1.5 font-medium"
            >
              {sortedCountries.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-1">
            <span className="font-semibold mr-1">Position:</span>
            {(['GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
              <button
                key={pos}
                onClick={() => setDirectPosition(pos)}
                className={`px-3 py-1.5 rounded-md font-mono font-semibold transition-colors ${
                  directPosition === pos
                    ? 'bg-sky-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>

          <button
            onClick={() => onRecruitTargetedYouth(directCountry, directPosition)}
            className="ml-auto flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white px-4 py-2 font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Recruit {directPosition} from {COUNTRY_NAMES[directCountry] ?? directCountry}
          </button>
        </div>
      </div>

      {/* 8-Player Youth Scouting Pool */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold">Youth Scouting Pool (Max 8 Prospects)</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Scout any country and position worldwide · Active Pool:{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {batch?.filterCountry && batch.filterCountry !== 'ALL' ? COUNTRY_NAMES[batch.filterCountry] ?? batch.filterCountry : 'All World'}
              </span>
              {' · '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {batch?.filterPosition && batch.filterPosition !== 'ALL' ? batch.filterPosition : 'All Positions'}
              </span>
            </p>
          </div>
          <button
            onClick={() => onRefreshScout({ countryCode: scoutCountry, position: scoutPosition })}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Scout 8 Players
          </button>
        </div>

        {/* Country & Position Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <label className="flex items-center gap-2 text-xs">
            <Globe className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            <span className="font-semibold text-slate-600 dark:text-slate-300">Country:</span>
            <select
              value={scoutCountry}
              onChange={(e) => setScoutCountry(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f141b] px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Countries (World)</option>
              {sortedCountries.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap items-center gap-1">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 mr-1">Position:</span>
            {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
              <button
                key={pos}
                onClick={() => setScoutPosition(pos)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  scoutPosition === pos
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {pos === 'ALL' ? 'All Pos' : pos}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {batch?.prospects.map((p) => {
            const signFee = Math.round(p.value * 0.15);
            return (
              <div
                key={p.id}
                className={`rounded-lg border p-3.5 flex flex-col justify-between gap-3 ${
                  p.lineage
                    ? 'border-amber-500/50 bg-amber-500/5'
                    : p.ovr >= 75
                    ? 'border-emerald-500/40 bg-emerald-500/5'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <AvatarPreview avatar={p.avatar} jerseyColor={club.primaryColor} secondaryColor={club.secondaryColor} size={40} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px]" />
                      <span className="text-xs font-bold truncate">{p.name}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Age {p.age} · {p.pos}
                    </div>
                    <div className="mt-1 font-mono text-xs tabular-nums">
                      <span className={`font-bold ${p.ovr >= 75 ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                        {p.ovr} OVR
                      </span>
                      <span className="text-slate-400"> / POT {p.potentialOvr}</span>
                    </div>
                  </div>
                </div>

                {p.lineage && (
                  <div className="flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    <Star className="h-3 w-3 shrink-0" />
                    <span className="truncate">Son of {p.lineage.parentName}</span>
                  </div>
                )}
                {!p.lineage && p.ovr >= 75 && (
                  <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    <Sparkles className="h-3 w-3 shrink-0" />
                    <span>75+ Elite Academy Prospect</span>
                  </div>
                )}

                <button
                  onClick={() => onSignProspect(p.id)}
                  className="w-full rounded-md bg-emerald-600 hover:bg-emerald-500 py-1.5 text-xs font-semibold text-white transition-colors"
                >
                  Sign ({formatMoney(signFee, currency, exchangeRates)})
                </button>
              </div>
            );
          })}
          {(!batch || batch.prospects.length === 0) && (
            <div className="sm:col-span-2 xl:col-span-4 py-8 text-center text-xs text-slate-500">
              All prospects signed! Click &ldquo;Scout 8 Players&rdquo; for fresh youth talents.
            </div>
          )}
        </div>
      </div>

      {/* Club Youth Academy Squad & Legacy Kids */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
          <h3 className="text-sm font-bold">Youth Academy Squad ({youthPlayers.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">Youth Player</th>
                <th className="px-3 py-2.5 text-left font-medium">Pos</th>
                <th className="px-3 py-2.5 text-right font-medium">Age</th>
                <th className="px-3 py-2.5 text-right font-medium">OVR</th>
                <th className="px-3 py-2.5 text-right font-medium">POT</th>
                <th className="px-3 py-2.5 text-left font-medium">Lineage</th>
                <th className="px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {youthPlayers.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5">
                    <button onClick={() => onOpenPlayer(p.id)} className="flex items-center gap-2 font-semibold hover:text-emerald-600 dark:hover:text-emerald-400">
                      <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px]" />
                      {p.name}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-500">{p.pos}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{p.age}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{p.ovr}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{p.potentialOvr}</td>
                  <td className="px-3 py-2.5 text-amber-600 dark:text-amber-400">
                    {p.lineage ? `Son of ${p.lineage.parentName}` : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      onClick={() => onPromoteYouth(p.id)}
                      className="inline-flex items-center gap-1 rounded bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      Promote <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
