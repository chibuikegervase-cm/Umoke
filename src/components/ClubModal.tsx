import { useState } from 'react';
import { Briefcase, Building2, Crown, Shield, ShieldAlert, Trophy, UserCheck, UserMinus, X } from 'lucide-react';
import type { Club, GameState } from '../types/game';
import { getCrestDataUri } from '../assets/offline/crests';
import { getFlagDataUri } from '../assets/offline/flags';
import { getTrophyDataUri } from '../assets/offline/trophies';
import { formatMoney } from '../engine/currency';
import { getClubTakeoverPrice, isUserClubOwner } from '../engine/simulation';
import { SPONSOR_OFFERS_CATALOG } from '../data/competitionsSeed';
import { TacticsBoardMini } from './TacticsBoardMini';

interface ClubModalProps {
  club: Club;
  state: GameState;
  onClose: () => void;
  onOpenPlayer: (playerId: string) => void;
  onOpenClub: (clubId: string) => void;
  onOpenManager?: (coachId: string) => void;
  onBuyClub?: (clubId: string) => void;
  onSackManager?: (clubId: string) => void;
  onHireCoachForClub?: (clubId: string, coachId: string) => void;
  onSwitchClub?: (clubId: string) => void;
  onUpgradeStadium?: (clubId: string) => void;
  onSignSponsor?: (clubId: string, offerId: string) => void;
}

export function ClubModal({
  club,
  state,
  onClose,
  onOpenPlayer,
  onOpenClub,
  onOpenManager,
  onBuyClub,
  onSackManager,
  onHireCoachForClub,
  onSwitchClub,
  onUpgradeStadium,
  onSignSponsor,
}: ClubModalProps) {
  const { currency, exchangeRates } = state.settings;
  const league = state.leagues.find((l) => l.id === club.leagueId);
  const tableRow = league?.table.find((r) => r.clubId === club.id);
  const coach = club.coachId ? state.coaches[club.coachId] : undefined;
  const userOwned = isUserClubOwner(state, club.id);
  const takeoverPrice = getClubTakeoverPrice(state, club.id);
  const personalFunds = state.userPersonalFundsUsd ?? 500_000_000;
  const freeCoaches = Object.values(state.coaches)
    .filter((c) => (c.status === 'freeAgent' || c.status === 'sacked') && !c.isRetired)
    .sort((a, b) => b.reputation - a.reputation);
  const [selectedCoachId, setSelectedCoachId] = useState<string>(freeCoaches[0]?.id ?? '');
  const [selectedOfferId, setSelectedOfferId] = useState<string>(SPONSOR_OFFERS_CATALOG[0]?.id ?? '');
  const [rosterTab, setRosterTab] = useState<'senior' | 'youth'>('senior');
  const canManageClub = (userOwned || club.id === state.userClubId) && !state.isUserRetired;

  const squad = club.rosterIds
    .map((id) => state.players[id])
    .filter(Boolean)
    .sort((a, b) => b.ovr - a.ovr);

  const youthSquad = club.youthIds
    .map((id) => state.players[id])
    .filter(Boolean)
    .sort((a, b) => b.ovr - a.ovr);

  const displayedSquad = rosterTab === 'youth' ? youthSquad : squad;

  const squadValue = squad.reduce((sum, p) => sum + p.value, 0);
  const avgOvr = squad.length ? Math.round(squad.reduce((sum, p) => sum + p.ovr, 0) / squad.length) : 0;

  // All-time W / D / L across club history + current season
  const histW = club.history.reduce((s, h) => s + h.won, 0) + (tableRow?.won ?? 0);
  const histD = club.history.reduce((s, h) => s + h.drawn, 0) + (tableRow?.drawn ?? 0);
  const histL = club.history.reduce((s, h) => s + h.lost, 0) + (tableRow?.lost ?? 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] text-slate-900 dark:text-slate-100 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center gap-4">
            <img src={getCrestDataUri(club)} alt={club.name} className="h-16 w-16 object-contain shrink-0" />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <img src={getFlagDataUri(club.countryCode)} alt={club.countryCode} className="h-3.5 w-5 rounded-[2px]" />
                <span>{league?.name ?? club.leagueId}</span>
                <span>·</span>
                <span>Tier {club.tier}</span>
                <span>·</span>
                <span className="tabular-nums">Rep {club.reputation}</span>
              </div>
              <h2 className="mt-1 text-2xl font-bold tracking-tight">{club.name}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  Owner:{' '}
                  {club.formerPlayerOwnerId ? (
                    <button
                      onClick={() => { onClose(); onOpenPlayer(club.formerPlayerOwnerId!); }}
                      className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                    >
                      <Crown className="h-3.5 w-3.5" />
                      {club.ownerName} (Former Player)
                    </button>
                  ) : (
                    <strong>{club.ownerName}</strong>
                  )}
                </span>
                <span>·</span>
                <span>
                  Manager:{' '}
                  {coach && onOpenManager ? (
                    <button
                      onClick={() => { onClose(); onOpenManager(coach.id); }}
                      className="font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      {coach.name} ({coach.trophies.length}🏆)
                    </button>
                  ) : (
                    <strong>{coach?.name ?? 'Vacant'}</strong>
                  )}{' '}
                  ({club.boardConfidence}% conf.)
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            aria-label="Close club dossier"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Ownership & Boardroom Control */}
          <div className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
            userOwned
              ? 'border-amber-500/40 bg-amber-500/8'
              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40'
          }`}>
            <div className="space-y-0.5 text-xs">
              <div className="font-bold flex items-center gap-1.5 text-sm">
                <Crown className={`h-4 w-4 ${userOwned ? 'text-amber-500' : 'text-slate-400'}`} />
                {userOwned ? `Owned by You (${state.userCoachName})` : `Club Ownership · Current Owner: ${club.ownerName}`}
              </div>
              <div className="text-slate-500 dark:text-slate-400 tabular-nums">
                {userOwned
                  ? `You hold board authority to sack/appoint managers, set Player Roles, and direct Youth Academies while your Head Coach runs senior squad duties at ${club.shortName}.`
                  : `Takeover Valuation: ${formatMoney(takeoverPrice, currency, exchangeRates)} · Your Funds: ${formatMoney(personalFunds, currency, exchangeRates)}`}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!userOwned && onBuyClub && (
                <button
                  onClick={() => onBuyClub(club.id)}
                  disabled={personalFunds < takeoverPrice}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-45 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
                >
                  <Crown className="h-3.5 w-3.5" />
                  Buy Club ({formatMoney(takeoverPrice, currency, exchangeRates)})
                </button>
              )}

              {userOwned && club.id !== state.userClubId && onSwitchClub && (
                <button
                  onClick={() => { onSwitchClub(club.id); onClose(); }}
                  className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 whitespace-nowrap shrink-0"
                >
                  Manage Club
                </button>
              )}

              {userOwned && coach && onSackManager && (
                <button
                  onClick={() => onSackManager(club.id)}
                  className="flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20 whitespace-nowrap shrink-0"
                >
                  <UserMinus className="h-3.5 w-3.5" />
                  Sack Manager ({coach.name})
                </button>
              )}

              {userOwned && !coach && onHireCoachForClub && freeCoaches.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Choose free-agent manager"
                    value={selectedCoachId || freeCoaches[0].id}
                    onChange={(e) => setSelectedCoachId(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs max-w-[190px]"
                  >
                    {freeCoaches.map((fc) => (
                      <option key={fc.id} value={fc.id}>
                        {fc.name} (Rep {fc.reputation})
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => onHireCoachForClub(club.id, selectedCoachId || freeCoaches[0].id)}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Appoint
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Finances, Squad Value & W/D/L Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Club Money</div>
              <div className="mt-0.5 font-mono text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatMoney(club.budget, currency, exchangeRates)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Squad Value</div>
              <div className="mt-0.5 font-mono text-base font-bold tabular-nums">
                {formatMoney(squadValue, currency, exchangeRates)}
              </div>
              <div className="text-[11px] text-slate-500">Avg {avgOvr} OVR</div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">This Season W/D/L</div>
              <div className="mt-0.5 font-mono text-base font-bold tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-400">{tableRow?.won ?? 0}</span>
                {' / '}
                <span className="text-slate-500">{tableRow?.drawn ?? 0}</span>
                {' / '}
                <span className="text-red-600 dark:text-red-400">{tableRow?.lost ?? 0}</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">All-Time W/D/L</div>
              <div className="mt-0.5 font-mono text-base font-bold tabular-nums">
                {histW} / {histD} / {histL}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Stadium / Academy</div>
              <div className="mt-0.5 font-mono text-sm font-bold tabular-nums truncate" title={club.stadium.name}>
                {club.stadium.name}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {club.stadium.capacity.toLocaleString()} seats · Lv {club.stadium.level} · Ac {club.youthAcademy.level}
              </div>
            </div>
          </div>

          {/* Stadium Details & Commercial Sponsors */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                  <Building2 className="h-4 w-4 text-sky-500" />
                  {club.stadium.name}
                </h3>
                <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
                  <div>Capacity: <strong className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">{club.stadium.capacity.toLocaleString()} / 100,000 seats</strong></div>
                  <div>Tier Level: <strong className="font-mono">Lv {club.stadium.level}/5</strong> · Roof: <strong className="capitalize">{club.stadium.roofType}</strong></div>
                </div>
              </div>
              {canManageClub && onUpgradeStadium && (
                <button
                  disabled={club.stadium.capacity >= 100_000 || club.budget < club.stadium.upgradeCostUsd}
                  onClick={() => onUpgradeStadium(club.id)}
                  className="rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-45 px-3 py-1.5 text-xs font-semibold text-white w-fit"
                >
                  {club.stadium.capacity >= 100_000
                    ? 'Maximum Capacity Reached (100,000)'
                    : `Expand +${Math.min(10_000, 100_000 - club.stadium.capacity).toLocaleString()} (${formatMoney(club.stadium.upgradeCostUsd, currency, exchangeRates)})`}
                </button>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                  <Briefcase className="h-4 w-4 text-emerald-500" />
                  Commercial Sponsors ({club.sponsors.length})
                </h3>
                {club.sponsors.length === 0 ? (
                  <p className="mt-1.5 text-xs text-slate-500">No active sponsor partners.</p>
                ) : (
                  <div className="mt-1.5 space-y-1 text-xs">
                    {club.sponsors.map((sp) => (
                      <div key={sp.id} className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">{sp.name}</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                          {formatMoney(sp.annualValueUsd, currency, exchangeRates)}/yr ({sp.yearsRemaining}y)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {canManageClub && onSignSponsor && (
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Available sponsor"
                    value={selectedOfferId}
                    onChange={(e) => setSelectedOfferId(e.target.value)}
                    className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  >
                    {SPONSOR_OFFERS_CATALOG.map((of) => (
                      <option key={of.id} value={of.id}>
                        {of.name} (Rep {of.minReputation}+)
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => onSignSponsor(club.id, selectedOfferId)}
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                  >
                    Sign
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Rivals & Trophies */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold mb-2">
                <Trophy className="h-4 w-4 text-amber-500" />
                Trophies Won Since 2026/27 ({club.trophies.length})
              </h3>
              {club.trophies.length === 0 ? (
                <p className="text-xs text-slate-500">No trophies lifted since 2026/27 yet.</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {club.trophies.map((t) => (
                    <div key={t.id} className="flex items-center gap-2 text-xs">
                      <img src={getTrophyDataUri(t.trophyId)} alt={t.title} className="h-7 w-7" />
                      <div>
                        <div className="font-semibold">{t.title}</div>
                        <div className="text-slate-500">{t.season}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold mb-2">
                <Shield className="h-4 w-4 text-red-500" />
                Rival Clubs
              </h3>
              <div className="flex flex-wrap gap-3">
                {club.rivals.map((rid) => {
                  const rv = state.clubs[rid];
                  if (!rv) return null;
                  return (
                    <button
                      key={rid}
                      onClick={() => onOpenClub(rid)}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <img src={getCrestDataUri(rv)} alt={rv.name} className="h-5 w-5" />
                      <span>{rv.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Club Player Roles Strip (Captain, Vice-Captain, Penalties, Free Kicks, Corners) */}
          {club.roles && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
              <h3 className="text-sm font-semibold mb-2.5">Assigned Club Roles</h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                {([
                  ['Captain (C)', club.roles.captainId],
                  ['Vice-Captain (VC)', club.roles.viceCaptainId],
                  ['Penalties (PEN)', club.roles.penaltyTakerId],
                  ['Free Kicks (FK)', club.roles.freeKickTakerId],
                  ['Corners (CK)', club.roles.cornerTakerId],
                ] as const).map(([label, pid]) => {
                  const rp = pid ? state.players[pid] : undefined;
                  return (
                    <div key={label} className="rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-2.5">
                      <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
                      {rp ? (
                        <button
                          onClick={() => { onClose(); onOpenPlayer(rp.id); }}
                          className="mt-0.5 font-semibold hover:underline text-left truncate w-full block"
                        >
                          {rp.name}
                        </button>
                      ) : (
                        <span className="text-slate-400">Unassigned</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Senior Squad & Youth Academy Roster */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h3 className="text-sm font-semibold">
                {rosterTab === 'senior' ? `Senior Squad (${squad.length} Players)` : `Youth Academy Players (${youthSquad.length})`}
              </h3>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                <button
                  onClick={() => setRosterTab('senior')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    rosterTab === 'senior' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Senior ({squad.length})
                </button>
                <button
                  onClick={() => setRosterTab('youth')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    rosterTab === 'youth' ? 'bg-sky-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Youth ({youthSquad.length})
                </button>
              </div>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Player</th>
                    <th className="px-3 py-2 text-left font-medium">Pos</th>
                    <th className="px-3 py-2 text-right font-medium">Age</th>
                    <th className="px-3 py-2 text-right font-medium">OVR</th>
                    <th className="px-3 py-2 text-right font-medium">POT</th>
                    <th className="px-3 py-2 text-right font-medium">Value</th>
                    <th className="px-3 py-2 text-right font-medium">Wage/wk</th>
                    <th className="px-3 py-2 text-left font-medium">Mind</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {displayedSquad.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                        No {rosterTab === 'youth' ? 'youth academy' : 'senior'} players registered at this club yet.
                      </td>
                    </tr>
                  ) : (
                    displayedSquad.map((p) => {
                      const badges: string[] = [];
                      if (club.roles?.captainId === p.id) badges.push('C');
                      if (club.roles?.viceCaptainId === p.id) badges.push('VC');
                      if (club.roles?.penaltyTakerId === p.id) badges.push('PEN');
                      if (club.roles?.freeKickTakerId === p.id) badges.push('FK');
                      if (club.roles?.cornerTakerId === p.id) badges.push('CK');
                      return (
                        <tr
                          key={p.id}
                          onClick={() => { onClose(); onOpenPlayer(p.id); }}
                          className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px]" />
                              <span className="font-medium">{p.name}</span>
                              {p.isYouth && (
                                <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400">U19</span>
                              )}
                              {badges.map((b) => (
                                <span
                                  key={b}
                                  className="rounded bg-amber-500/20 px-1 py-0.5 font-mono text-[9px] font-bold text-amber-700 dark:text-amber-300"
                                >
                                  {b}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-500">{p.pos}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{p.age}</td>
                          <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{p.ovr}</td>
                          <td className="px-3 py-2 text-right font-mono text-slate-500 tabular-nums">{p.potentialOvr}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMoney(p.value, currency, exchangeRates)}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{formatMoney(p.wage, currency, exchangeRates)}</td>
                          <td className="px-3 py-2 text-slate-500 dark:text-slate-400">{p.mind?.personality ?? 'Balanced'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Club Tactics, Formation, Player Roles & Lineup */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Shield className="h-4 w-4 text-rose-500" />
              Club Tactics, Formation &amp; Starting XI Roles
            </h3>
            <TacticsBoardMini
              club={club}
              lineup={
                (club.lineupIds.length >= 11 ? club.lineupIds : club.rosterIds)
                  .map((pid) => state.players[pid])
                  .filter(Boolean)
                  .slice(0, 11)
              }
              onOpenPlayer={(pid) => {
                onClose();
                onOpenPlayer(pid);
              }}
              title={`${club.name} · ${club.tacticId}`}
            />
            {(() => {
              const flagged = club.rosterIds
                .map((pid) => state.players[pid])
                .filter((p) => p && ((p.suspendedMatches ?? 0) > 0 || (p.injuryDays ?? 0) > 0 || (p.yellowCardAccumulation ?? 0) >= 3));
              return (
                <div className="rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/20 p-3 text-xs space-y-1.5">
                  <div className="font-semibold flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Discipline, Suspension &amp; Injury Report
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Rules — League: 5Y=1m, 3R · Continental: 3Y=1m, 2R · Cup/Int&apos;l: 2Y=1m, 2–3R · 2nd Yellow Red = 1m ban.
                  </div>
                  {flagged.length === 0 ? (
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                      All squad players are fit, cleared, and below suspension warning threshold.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {flagged.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => { onClose(); onOpenPlayer(p.id); }}
                          className="rounded border border-rose-200 dark:border-rose-800 bg-white dark:bg-[#1f1015] px-2 py-0.5 text-[11px] font-mono hover:underline"
                        >
                          <strong className="font-sans">{p.name}</strong>:{' '}
                          {(p.suspendedMatches ?? 0) > 0 && (
                            <span className="text-red-600 dark:text-red-400 font-bold">
                              BAN {p.suspendedMatches}m{p.suspendedCompetition ? ` (${p.suspendedCompetition})` : ''}{p.suspensionReason ? ` · ${p.suspensionReason}` : ''}{' '}
                            </span>
                          )}
                          {(p.injuryDays ?? 0) > 0 && <span className="text-amber-600 dark:text-amber-400 font-bold">INJ {p.injuryDays}d </span>}
                          {(p.yellowCardAccumulation ?? 0) > 0 && <span className="text-yellow-700 dark:text-yellow-400">{p.yellowCardAccumulation}/5Y</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Club History */}
          {club.history.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Club History</h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Season</th>
                      <th className="px-3 py-2 text-right font-medium">Pos</th>
                      <th className="px-3 py-2 text-right font-medium">W</th>
                      <th className="px-3 py-2 text-right font-medium">D</th>
                      <th className="px-3 py-2 text-right font-medium">L</th>
                      <th className="px-3 py-2 text-right font-medium">Pts</th>
                      <th className="px-3 py-2 text-left font-medium">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                    {club.history.map((h, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-sans font-medium">{h.season}</td>
                        <td className="px-3 py-2 text-right font-bold">#{h.position}</td>
                        <td className="px-3 py-2 text-right text-emerald-600 dark:text-emerald-400">{h.won}</td>
                        <td className="px-3 py-2 text-right">{h.drawn}</td>
                        <td className="px-3 py-2 text-right text-red-600 dark:text-red-400">{h.lost}</td>
                        <td className="px-3 py-2 text-right font-bold">{h.points}</td>
                        <td className="px-3 py-2 font-sans text-slate-500 dark:text-slate-400">{h.notableEvents.join(' · ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
