import { useState } from 'react';
import { ArrowDown, Brain, Crown, Lock, ShieldAlert, Star, UserMinus } from 'lucide-react';
import type { ClubRoles, FormationId, GameState, TacticalStyle } from '../types/game';
import { FORMATION_LIST, FORMATIONS, TACTICAL_STYLE_LIST, TACTICAL_STYLES } from '../engine/formations';
import { getFlagDataUri } from '../assets/offline/flags';
import { formatMoney } from '../engine/currency';
import { getBannedPlayersList, isOwnerDelegatedClub } from '../engine/simulation';
import { AvatarPreview } from './AvatarPreview';

interface SquadViewProps {
  state: GameState;
  onChangeFormation: (f: FormationId) => void;
  onChangeMentality: (m: 'defensive' | 'balanced' | 'attacking' | 'allOut') => void;
  onChangeTacticalStyle: (s: TacticalStyle) => void;
  onUpdateRoles?: (roles: ClubRoles) => void;
  onOpenPlayer: (playerId: string) => void;
  onReleasePlayer: (playerId: string) => void;
  onRenewContract?: (playerId: string) => void;
}

export function SquadView({
  state,
  onChangeFormation,
  onChangeMentality,
  onChangeTacticalStyle,
  onUpdateRoles,
  onOpenPlayer,
  onReleasePlayer,
  onRenewContract,
}: SquadViewProps) {
  const club = state.clubs[state.userClubId];
  const ownerDelegated = isOwnerDelegatedClub(state, club.id);
  const headCoach = club.coachId ? state.coaches[club.coachId] : undefined;
  const [posFilter, setPosFilter] = useState<'ALL' | 'GK' | 'DEF' | 'MID' | 'FWD'>('ALL');
  const [squadTier, setSquadTier] = useState<'senior' | 'youth'>('senior');
  const { currency, exchangeRates } = state.settings;
  const formation = FORMATIONS[club.tacticId] ?? FORMATIONS['4-3-3'];
  const activeStyle = TACTICAL_STYLES[club.tacticalStyle ?? 'balanced'] ?? TACTICAL_STYLES.balanced;

  const seniors = club.rosterIds
    .map((id) => state.players[id])
    .filter(Boolean)
    .sort((a, b) => b.ovr - a.ovr);

  const youthPlayers = club.youthIds
    .map((id) => state.players[id])
    .filter(Boolean)
    .sort((a, b) => b.ovr - a.ovr);

  const basePool = squadTier === 'youth' ? youthPlayers : seniors;
  const filtered = posFilter === 'ALL' ? basePool : basePool.filter((p) => p.pos === posFilter);
  const starters = club.lineupIds.map((id) => state.players[id]).filter(Boolean);
  const clubBans = getBannedPlayersList(state, { clubId: club.id });

  return (
    <div className="space-y-6">
      {clubBans.length > 0 && (
        <div className="rounded-xl border border-red-300 dark:border-red-900/60 bg-red-50/90 dark:bg-red-950/25 px-4 py-3 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold flex items-center gap-1.5 text-red-700 dark:text-red-300">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Banned &amp; Suspended Squad Players ({clubBans.length})
            </span>
            <span className="text-[11px] text-slate-600 dark:text-slate-400">
              League: 5Y/3R · Continental: 3Y/2R · Cup &amp; Int&apos;l: 2Y
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {clubBans.map((b, i) => (
              <button
                key={`${b.player.id}_${b.compType}_${i}`}
                onClick={() => onOpenPlayer(b.player.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-[#230e14] px-2.5 py-1 hover:border-red-500 transition-colors"
              >
                <strong className="font-semibold">{b.player.name}</strong>
                <span className="font-mono font-bold text-red-600 dark:text-red-400">SUS {b.matches}m</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{b.compName} · {b.reason}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {ownerDelegated && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <Crown className="h-4 w-4 text-amber-500 shrink-0" />
            <div>
              <div className="font-bold text-amber-800 dark:text-amber-300">
                Owner Mode — Senior Duties Delegated to {headCoach ? `Head Coach ${headCoach.name}` : 'Vacant Manager'}
              </div>
              <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                Your manager controls senior formations, playstyles, mentalities, lineups, and releases. You retain full authority over <strong>Player Roles</strong> below and the <strong>Youth Academy</strong>.
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-white/70 dark:bg-slate-900/70 px-2.5 py-1 font-semibold text-amber-700 dark:text-amber-300 shrink-0">
            <Lock className="h-3 w-3" /> Senior Tactics Managed by Coach
          </span>
        </div>
      )}

      {/* 14-Formation & Tactical Playstyle Pitch Board */}
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Formations ({FORMATION_LIST.length} Systems)</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Active: <strong>{formation.label}</strong> · {formation.style}
              </p>
            </div>
            {ownerDelegated && <Lock className="h-4 w-4 text-amber-500 shrink-0 mt-1" />}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {FORMATION_LIST.map((fid) => (
              <button
                key={fid}
                disabled={ownerDelegated}
                onClick={() => !ownerDelegated && onChangeFormation(fid)}
                className={`rounded-lg py-1.5 px-2 text-[11px] font-semibold font-mono transition-colors disabled:opacity-55 disabled:cursor-not-allowed ${
                  club.tacticId === fid
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {fid}
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Tactical Playstyle</span>
              <span className="text-[11px] text-sky-600 dark:text-sky-400 font-semibold">{activeStyle.label}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {TACTICAL_STYLE_LIST.map((ts) => {
                const meta = TACTICAL_STYLES[ts];
                const isSelected = (club.tacticalStyle ?? 'balanced') === ts;
                return (
                  <button
                    key={ts}
                    disabled={ownerDelegated}
                    onClick={() => !ownerDelegated && onChangeTacticalStyle(ts)}
                    className={`rounded-md py-1.5 px-2 text-xs font-medium transition-colors disabled:opacity-55 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'bg-sky-600 text-white font-semibold'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{activeStyle.shortDesc}</p>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold mb-2">Team Mentality</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['defensive', 'balanced', 'attacking', 'allOut'] as const).map((m) => (
                <button
                  key={m}
                  disabled={ownerDelegated}
                  onClick={() => !ownerDelegated && onChangeMentality(m)}
                  className={`rounded-md py-1.5 text-xs capitalize font-medium disabled:opacity-55 disabled:cursor-not-allowed ${
                    club.tacticMentality === m
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m === 'allOut' ? 'All-Out Attack' : m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Visual Pitch Preview */}
        <div className="lg:col-span-2 relative h-[360px] rounded-xl border border-emerald-900/40 overflow-hidden bg-gradient-to-b from-emerald-800 via-emerald-700 to-emerald-800 p-4">
          {/* Pitch markings */}
          <div className="absolute inset-4 border-2 border-white/40 rounded-sm pointer-events-none" />
          <div className="absolute left-4 right-4 top-1/2 border-t-2 border-white/35 pointer-events-none" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-24 w-24 rounded-full border-2 border-white/35 pointer-events-none" />
          <div className="absolute left-1/2 bottom-4 -translate-x-1/2 w-44 h-16 border-2 border-b-0 border-white/35 pointer-events-none" />
          <div className="absolute left-1/2 top-4 -translate-x-1/2 w-44 h-16 border-2 border-t-0 border-white/35 pointer-events-none" />

          {formation.slots.map((slot, idx) => {
            const p = starters[idx] ?? seniors[idx];
              return (
              <button
                key={slot.id}
                onClick={() => p && onOpenPlayer(p.id)}
                style={{ left: `${slot.x}%`, bottom: `${slot.y}%` }}
                className="absolute -translate-x-1/2 translate-y-1/2 flex flex-col items-center group"
              >
                <div
                  className="relative h-9 w-9 rounded-full border-2 border-white flex items-center justify-center font-mono text-xs font-bold text-white shadow-sm transition-transform group-hover:scale-110"
                  style={{ backgroundColor: idx === 0 ? club.seasonKits.gkColor : club.primaryColor }}
                >
                  {p ? p.ovr : slot.role}
                  {p && club.roles?.captainId === p.id && (
                    <span className="absolute -top-1.5 -right-1.5 rounded-full bg-amber-400 px-1 text-[9px] font-black text-slate-950">C</span>
                  )}
                </div>
                <span className="mt-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-white whitespace-nowrap max-w-[92px] truncate">
                  {p ? p.name.split(' ').slice(-1)[0] : slot.role}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Club Roles Assignment Panel (Captain, Vice-Captain, Penalties, Free Kicks, Corners — Always Owner Controlled!) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold">Club Roles (Visible on Pitch, Roster &amp; Player Profiles)</h3>
          {ownerDelegated && (
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              Owner Authority Active
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {([
            ['captainId', 'Captain (C)'],
            ['viceCaptainId', 'Vice-Captain (VC)'],
            ['penaltyTakerId', 'Penalty Taker (PEN)'],
            ['freeKickTakerId', 'Free-Kick Taker (FK)'],
            ['cornerTakerId', 'Corner Taker (CK)'],
          ] as const).map(([key, label]) => (
            <label key={key} className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-500">{label}</span>
              <select
                value={club.roles?.[key] ?? ''}
                onChange={(e) => onUpdateRoles && onUpdateRoles({ ...(club.roles ?? {}), [key]: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium"
              >
                {seniors.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name} ({sp.pos} · {sp.ovr})
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>

      {/* Senior & Youth Squad Roster Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSquadTier('senior')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                squadTier === 'senior' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Senior Squad ({seniors.length})
            </button>
            <button
              onClick={() => setSquadTier('youth')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                squadTier === 'youth' ? 'bg-sky-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Youth Academy ({youthPlayers.length})
            </button>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
            {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
              <button
                key={pos}
                onClick={() => setPosFilter(pos)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  posFilter === pos
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">Player</th>
                <th className="px-3 py-2.5 text-left font-medium">Pos</th>
                <th className="px-3 py-2.5 text-right font-medium">Age</th>
                <th className="px-3 py-2.5 text-right font-medium">OVR</th>
                <th className="px-3 py-2.5 text-right font-medium">Value</th>
                <th className="px-3 py-2.5 text-right font-medium">Wage/wk</th>
                <th className="px-3 py-2.5 text-left font-medium">Mindset</th>
                <th className="px-3 py-2.5 text-right font-medium">Season G/A</th>
                <th className="px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((p) => {
                const badges: string[] = [];
                if (club.roles?.captainId === p.id) badges.push('C');
                if (club.roles?.viceCaptainId === p.id) badges.push('VC');
                if (club.roles?.penaltyTakerId === p.id) badges.push('PEN');
                if (club.roles?.freeKickTakerId === p.id) badges.push('FK');
                if (club.roles?.cornerTakerId === p.id) badges.push('CK');
                return (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-2.5">
                    <button onClick={() => onOpenPlayer(p.id)} className="flex items-center gap-2.5 text-left group">
                      <AvatarPreview avatar={p.avatar} jerseyColor={club.primaryColor} secondaryColor={club.secondaryColor} size={32} />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 font-semibold group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                          <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px]" />
                          <span>{p.name}</span>
                          {p.lineage && <Star className="h-3 w-3 text-amber-500" aria-label="Legacy Academy Player" />}
                          {badges.map((b) => (
                            <span
                              key={b}
                              className="rounded bg-amber-500/20 px-1 py-0.5 font-mono text-[9px] font-bold text-amber-700 dark:text-amber-300"
                            >
                              {b}
                            </span>
                          ))}
                          {(p.suspendedMatches ?? 0) > 0 && (
                            <span
                              className="rounded bg-red-600 px-1 py-0.5 font-mono text-[9px] font-bold text-white"
                              title={p.suspensionReason ?? 'Suspended'}
                            >
                              SUS {p.suspendedMatches}m
                            </span>
                          )}
                          {(p.injuryDays ?? 0) > 0 && (
                            <span
                              className="rounded bg-amber-500 px-1 py-0.5 font-mono text-[9px] font-bold text-slate-950"
                              title={p.injuryReason ?? 'Injured'}
                            >
                              INJ {p.injuryDays}d
                            </span>
                          )}
                          {(p.yellowCardAccumulation ?? 0) > 0 && (p.suspendedMatches ?? 0) === 0 && (
                            <span
                              className="rounded bg-yellow-400/25 px-1 py-0.5 font-mono text-[9px] font-bold text-yellow-800 dark:text-yellow-300"
                              title="Yellow card accumulation (5 = 1-match ban)"
                            >
                              {p.yellowCardAccumulation}/5Y
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          #{p.squadNumber} ·{' '}
                          <span className={p.contractYears <= 1 && !p.isYouth ? 'text-amber-600 dark:text-amber-400 font-semibold' : ''}>
                            {p.contractYears <= 0 ? 'Out of contract' : `${p.contractYears}y left`}
                          </span>
                          {p.retirementAnnouncedSeason && <span className="ml-1.5 text-amber-500 font-medium">· Retiring</span>}
                        </div>
                      </div>
                    </button>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-500">{p.pos}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    <span className="inline-flex items-center gap-0.5">
                      {p.age}
                      {p.age >= state.settings.playerDeclineStartAge && (
                        <ArrowDown className="h-3 w-3 text-red-500" aria-label="Declining age 33+" />
                      )}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{p.ovr}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatMoney(p.value, currency, exchangeRates)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatMoney(p.wage, currency, exchangeRates)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <Brain className="h-3 w-3 text-slate-400 shrink-0" />
                      <span>{p.mind?.personality ?? 'Balanced'}</span>
                      {p.mind?.wantsTransfer && <span className="text-red-500 font-semibold">· Req</span>}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {p.currentSeason.goals} / {p.currentSeason.assists}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                    {onRenewContract && !p.isYouth && p.contractYears <= 1 && !state.isUserRetired && (
                      <button
                        onClick={() => onRenewContract(p.id)}
                        className="inline-flex items-center rounded bg-emerald-600 hover:bg-emerald-500 px-2 py-1 text-[11px] font-semibold text-white"
                      >
                        Renew
                      </button>
                    )}
                    <button
                      disabled={ownerDelegated}
                      title={ownerDelegated ? 'Head Coach handles senior releases in Owner Mode' : 'Release player'}
                      onClick={() => !ownerDelegated && onReleasePlayer(p.id)}
                      className="inline-flex items-center gap-1 rounded border border-red-500/30 px-2 py-1 text-[11px] font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <UserMinus className="h-3 w-3" /> Release
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
