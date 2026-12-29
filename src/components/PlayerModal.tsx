import { Brain, Lock, Shield, Star, Swords, Trophy, UserMinus, X } from 'lucide-react';
import type { GameState, Player } from '../types/game';
import { AvatarPreview } from './AvatarPreview';
import { COUNTRY_NAMES, getFlagDataUri } from '../assets/offline/flags';
import { getCrestDataUri } from '../assets/offline/crests';
import { getTrophyDataUri } from '../assets/offline/trophies';
import { formatMoney } from '../engine/currency';
import { getPlayerBirthMonthDay, isOwnerDelegatedClub } from '../engine/simulation';

const BDAY_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatBirthday(md: string): string {
  const m = parseInt(md.slice(0, 2), 10);
  const d = parseInt(md.slice(3, 5), 10);
  if (!m || !d) return md;
  return `${BDAY_MONTHS[m - 1]} ${d}`;
}

function getAwardTrophyId(awardText: string): string {
  const s = awardText.toLowerCase();
  if (s.includes("ballon d'or") || s.includes('world best') || s.includes('mvp')) return 'tr_ballon_dor';
  if (s.includes('golden boy')) return 'tr_golden_boy';
  if (s.includes('best 11') || s.includes('best xi')) return 'tr_best_xi';
  if (s.includes('golden boot') || s.includes('top scorer')) return 'tr_golden_boot';
  if (s.includes('golden glove') || s.includes('goalkeeper of the tournament')) return 'tr_golden_glove';
  if (s.includes('playmaker') || s.includes('top assister')) return 'tr_fra_1';
  if (s.includes('champions cup') || s.includes('champions league')) return 'tr_cont_champ';
  if (s.includes('premier league') || s.includes('npfl')) return 'tr_eng_1';
  if (s.includes('serie a')) return 'tr_ita_1';
  if (s.includes('world cup')) return 'tr_cont_champ';
  return 'tr_silver_medal';
}

interface PlayerModalProps {
  player: Player;
  state: GameState;
  onClose: () => void;
  onOpenClub: (clubId: string) => void;
  onOpenPlayer?: (playerId: string) => void;
  onOfferTransfer?: (playerId: string) => void;
  onRelease?: (playerId: string) => void;
  onRenewContract?: (playerId: string) => void;
  onEdit?: (playerId: string) => void;
  onApproveTransferRequest?: (playerId: string) => void;
  onHoldTalks?: (playerId: string) => void;
  onRequestExit?: (playerId: string) => void;
}

export function PlayerModal({
  player,
  state,
  onClose,
  onOpenClub,
  onOpenPlayer,
  onOfferTransfer,
  onRelease,
  onRenewContract,
  onEdit,
  onApproveTransferRequest,
  onHoldTalks,
  onRequestExit,
}: PlayerModalProps) {
  const club = player.clubId ? state.clubs[player.clubId] : undefined;
  const userClub = state.clubs[state.userClubId];
  const isMyPlayer = player.clubId === state.userClubId;
  const ownerDelegated = isOwnerDelegatedClub(state, state.userClubId);
  const { currency, exchangeRates } = state.settings;
  const ownedClub = player.boughtClubId ? state.clubs[player.boughtClubId] : undefined;
  const coachRole = player.becameCoachId ? state.coaches[player.becameCoachId] : undefined;

  const clubRoles = club?.roles;
  const roleTags: string[] = [];
  if (clubRoles?.captainId === player.id) roleTags.push('Captain (C)');
  if (clubRoles?.viceCaptainId === player.id) roleTags.push('Vice-Captain (VC)');
  if (clubRoles?.penaltyTakerId === player.id) roleTags.push('Penalty Taker');
  if (clubRoles?.freeKickTakerId === player.id) roleTags.push('Free-Kick Taker');
  if (clubRoles?.cornerTakerId === player.id) roleTags.push('Corner Taker');

  const seasonRows = [player.currentSeason, ...player.seasonStats].filter((s) => s.appearances > 0);
  const sumApps = seasonRows.reduce((s, r) => s + r.appearances, 0) || player.careerTotals.totalAppearances;
  const sumGoals = seasonRows.reduce((s, r) => s + r.goals, 0) || player.careerTotals.totalGoals;
  const sumAssists = seasonRows.reduce((s, r) => s + r.assists, 0) || player.careerTotals.totalAssists;
  const sumCs = seasonRows.reduce((s, r) => s + r.cleanSheets, 0) || player.careerTotals.totalCleanSheets;
  const sumGc = seasonRows.reduce((s, r) => s + r.goalsConceded, 0) || player.careerTotals.totalGoalsConceded;
  const weightedAvg =
    seasonRows.length > 0 && sumApps > 0
      ? seasonRows.reduce((s, r) => s + r.avgRating * r.appearances, 0) / seasonRows.reduce((s, r) => s + r.appearances, 0)
      : player.careerTotals.careerAvgRating;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] text-slate-900 dark:text-slate-100 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center gap-4">
            <AvatarPreview
              avatar={player.avatar}
              jerseyColor={club?.primaryColor ?? '#334155'}
              secondaryColor={club?.secondaryColor ?? '#0f172a'}
              size={68}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <img src={getFlagDataUri(player.nationality)} alt={player.nationality} className="h-3.5 w-5 rounded-[2px] object-cover" />
                <span>{COUNTRY_NAMES[player.nationality] ?? player.nationality}</span>
                <span>·</span>
                <span>{player.pos}</span>
                <span>·</span>
                <span className="tabular-nums">Age {player.age}</span>
                <span className="text-slate-400 dark:text-slate-500 tabular-nums">
                  (B-day {formatBirthday(getPlayerBirthMonthDay(player))})
                </span>
                {player.isRetired && (
                  <>
                    <span>·</span>
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">Retired Legend</span>
                  </>
                )}
                {player.retirementAnnouncedSeason && !player.isRetired && (
                  <>
                    <span>·</span>
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                      Retiring end of {player.retirementAnnouncedSeason}
                    </span>
                  </>
                )}
              </div>
              <h2 className="mt-1 text-2xl font-bold tracking-tight">{player.name}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {player.ovr} OVR
                </span>
                <span className="text-slate-400">/</span>
                <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                  POT {player.potentialOvr}
                </span>
                {club && (
                  <button
                    onClick={() => { onClose(); onOpenClub(club.id); }}
                    className="flex items-center gap-1.5 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    <img src={getCrestDataUri(club)} alt={club.name} className="h-4 w-4" />
                    {club.name}
                  </button>
                )}
                {!club && !player.isRetired && (
                  <span className="text-xs text-amber-600 dark:text-amber-400">Free Agent</span>
                )}
              </div>
              {roleTags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {roleTags.map((rt) => (
                    <span
                      key={rt}
                      className="rounded border border-amber-500/40 bg-amber-500/12 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                    >
                      {rt}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            aria-label="Close player profile"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Discipline, Card & Injury Status Strip */}
          {((player.suspendedMatches ?? 0) > 0 ||
            (player.injuryDays ?? 0) > 0 ||
            (player.yellowCardAccumulation ?? 0) > 0 ||
            Object.values(player.yellowCardsByComp ?? {}).some((v) => v > 0)) && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs">
              {player.suspensionsByComp && Object.keys(player.suspensionsByComp).length > 0 ? (
                Object.entries(player.suspensionsByComp).map(([k, entry]) =>
                  entry.matches > 0 ? (
                    <span key={k} className="rounded bg-red-600 px-2 py-0.5 font-mono font-bold text-white">
                      BANNED {entry.matches}m · {entry.compName} ({entry.reason})
                    </span>
                  ) : null
                )
              ) : (player.suspendedMatches ?? 0) > 0 ? (
                <span className="rounded bg-red-600 px-2 py-0.5 font-mono font-bold text-white">
                  BANNED {player.suspendedMatches} Match{(player.suspendedMatches ?? 0) > 1 ? 'es' : ''}
                  {player.suspendedCompetition ? ` · ${player.suspendedCompetition}` : ''}
                  {player.suspensionReason ? ` · ${player.suspensionReason}` : ''}
                </span>
              ) : null}
              {(player.injuryDays ?? 0) > 0 && (
                <span className="rounded bg-amber-500 px-2 py-0.5 font-mono font-bold text-slate-950">
                  INJURED {player.injuryDays}d
                  {player.injuryReason ? ` · ${player.injuryReason}` : ''}
                </span>
              )}
              {Object.entries(player.yellowCardsByComp ?? {})
                .filter(([, count]) => count > 0)
                .map(([compKey, count]) => {
                  const limit = compKey === 'league' ? 5 : compKey === 'continental' ? 3 : 2;
                  return (
                    <span
                      key={`yc_${compKey}`}
                      className="rounded bg-yellow-400/25 border border-yellow-500/40 px-2 py-0.5 font-mono font-semibold text-yellow-800 dark:text-yellow-300 capitalize"
                    >
                      {compKey} Yellows: {count}/{limit}
                    </span>
                  );
                })}
              {!Object.values(player.yellowCardsByComp ?? {}).some((v) => v > 0) &&
                (player.yellowCardAccumulation ?? 0) > 0 && (
                  <span className="rounded bg-yellow-400/25 border border-yellow-500/40 px-2 py-0.5 font-mono font-semibold text-yellow-800 dark:text-yellow-300">
                    League Yellows: {player.yellowCardAccumulation}/5
                  </span>
                )}
            </div>
          )}

          {/* Quick Valuation Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Market Value</div>
              <div className="mt-0.5 font-mono text-base font-bold tabular-nums">
                {player.isRetired ? '—' : formatMoney(player.value, currency, exchangeRates)}
              </div>
              {player.ballonDorBoostMultiplier > 1 && (
                <div className="text-[11px] text-amber-500">Ballon d&apos;Or Boost x{player.ballonDorBoostMultiplier}</div>
              )}
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Weekly Wage</div>
              <div className="mt-0.5 font-mono text-base font-bold tabular-nums">
                {player.isRetired ? '—' : formatMoney(player.wage, currency, exchangeRates)}
              </div>
            </div>
            <div className={`rounded-lg border p-3 ${
              !player.isRetired && player.contractYears <= 1
                ? 'border-amber-500/50 bg-amber-500/8'
                : 'border-slate-200 dark:border-slate-800'
            }`}>
              <div className="text-xs text-slate-500 dark:text-slate-400">Contract</div>
              <div className="mt-0.5 font-mono text-base font-bold tabular-nums">
                {player.isRetired ? 'Retired' : `${player.contractYears} yrs`}
              </div>
              {!player.isRetired && player.contractYears <= 1 && (
                <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  {player.contractYears <= 0 ? 'Out of Contract' : 'Expiring Soon'}
                </div>
              )}
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">Morale / Sharpness</div>
              <div className="mt-0.5 font-mono text-base font-bold tabular-nums">
                {player.morale}% / {player.sharpness}%
              </div>
            </div>
          </div>

          {/* Retired Owner / Coach / Legacy Lineage Callouts */}
          {(ownedClub || coachRole || player.lineage) && (
            <div className="grid sm:grid-cols-2 gap-3">
              {ownedClub && (
                <button
                  onClick={() => { onClose(); onOpenClub(ownedClub.id); }}
                  className="flex items-center gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-left"
                >
                  <Trophy className="h-5 w-5 text-amber-500 shrink-0" />
                  <div>
                    <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold">Club Owner</div>
                    <div className="text-sm font-bold">Owns {ownedClub.name}</div>
                  </div>
                </button>
              )}
              {coachRole && (
                <div className="flex items-center gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3">
                  <Shield className="h-5 w-5 text-emerald-500 shrink-0" />
                  <div>
                    <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">Coaching Career</div>
                    <div className="text-sm font-bold">{coachRole.tacticalStyle} · {coachRole.reputation} Rep</div>
                  </div>
                </div>
              )}
              {player.lineage && (
                <div className="flex items-center gap-3 rounded-lg border border-sky-500/40 bg-sky-500/10 p-3 sm:col-span-2">
                  <Star className="h-5 w-5 text-sky-500 shrink-0" />
                  <div>
                    <div className="text-xs text-sky-600 dark:text-sky-400 font-semibold">Academy Legacy Lineage</div>
                    <div className="text-sm font-medium">
                      Son of legend <strong>{player.lineage.parentName}</strong> (Peak {player.lineage.parentPeakOvr} OVR)
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Player Mind & Personality (Players With Their Own Mind!) */}
          {player.mind && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Brain className="h-4 w-4 text-emerald-500" />
                  Player Mindset & Personality
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {player.mind.personality}
                  {player.mind.wantsTransfer && (
                    <span className="ml-2 text-red-600 dark:text-red-400 font-semibold">· Wants Transfer</span>
                  )}
                </span>
              </div>
              <p className="mt-2 text-sm italic text-slate-600 dark:text-slate-300">
                &ldquo;{player.mind.currentThought}&rdquo;
              </p>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {[
                  { label: 'Loyalty', val: player.mind.loyalty },
                  { label: 'Ambition', val: player.mind.ambition },
                  { label: 'Wage Greed', val: player.mind.greed },
                  { label: 'Trophy Hunger', val: player.mind.trophyHunger },
                ].map((m) => (
                  <div key={m.label}>
                    <div className="flex justify-between text-slate-500 dark:text-slate-400">
                      <span>{m.label}</span>
                      <span className="font-mono tabular-nums">{m.val}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${m.val}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active Transfer Request & Arranged Contract Talks */}
          {player.transferRequest?.active && (() => {
            const destClub = player.transferRequest.interestedClubId ? state.clubs[player.transferRequest.interestedClubId] : undefined;
            return (
              <div className="rounded-lg border border-red-500/40 bg-red-500/8 p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-red-600 dark:text-red-400">
                    Active Transfer Request ({player.transferRequest.requestedDate})
                  </span>
                  {destClub && (
                    <button
                      onClick={() => { onClose(); onOpenClub(destClub.id); }}
                      className="flex items-center gap-1.5 font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      <img src={getCrestDataUri(destClub)} alt={destClub.name} className="h-4 w-4 object-contain" />
                      <span>Terms Arranged: {destClub.name}</span>
                    </button>
                  )}
                </div>
                <p className="text-slate-700 dark:text-slate-300">
                  Reason: {player.transferRequest.reason}
                </p>
                {destClub && (
                  <div className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    Proposed Fee: {formatMoney(player.transferRequest.proposedFeeUsd ?? player.value, currency, exchangeRates)} · New Wage:{' '}
                    {formatMoney(player.transferRequest.proposedWage ?? player.wage, currency, exchangeRates)}/wk
                  </div>
                )}
                {isMyPlayer && !ownerDelegated && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {onApproveTransferRequest && (
                      <button
                        onClick={() => { onApproveTransferRequest(player.id); onClose(); }}
                        className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 font-semibold text-white whitespace-nowrap shrink-0"
                      >
                        Approve Transfer to {destClub?.shortName ?? 'New Club'}
                      </button>
                    )}
                    {onHoldTalks && (
                      <button
                        onClick={() => onHoldTalks(player.id)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        Hold Talks & Keep Player
                      </button>
                    )}
                  </div>
                )}
                {isMyPlayer && ownerDelegated && (
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 pt-1">
                    <Lock className="h-3 w-3 shrink-0" />
                    Head Coach handles senior transfer request negotiations in Owner Mode.
                  </div>
                )}
              </div>
            );
          })()}

          {/* Elite Player Rivalries (Strictly OVR 91+ Players Only) */}
          {player.ovr >= 91 && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/6 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-rose-700 dark:text-rose-300">
                  <Swords className="h-4 w-4 text-rose-500" />
                  Elite Player Rivalries (91+ OVR Exclusive)
                </h3>
                <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  {player.rivalries?.length ?? 0} Active
                </span>
              </div>
              {!player.rivalries || player.rivalries.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-slate-400 italic">
                  No 91+ OVR player rivalry active yet. Simulate matchdays or advance seasons to spark an elite head-to-head rivalry.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {player.rivalries.map((r) => {
                    const rival = state.players[r.rivalPlayerId];
                    if (!rival || rival.ovr < 91) return null;
                    const rivalClub = rival.clubId ? state.clubs[rival.clubId] : undefined;
                    return (
                      <div
                        key={r.rivalPlayerId}
                        className="rounded-lg border border-rose-500/25 bg-white/85 dark:bg-[#0f141b] p-3 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <img src={getFlagDataUri(rival.nationality)} alt={rival.nationality} className="h-3 w-4 rounded-[1px] shrink-0" />
                            {onOpenPlayer ? (
                              <button
                                onClick={() => onOpenPlayer(rival.id)}
                                className="font-bold hover:underline truncate text-left"
                              >
                                {rival.name}
                              </button>
                            ) : (
                              <span className="font-bold truncate">{rival.name}</span>
                            )}
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                              {rival.ovr}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400 shrink-0">
                            {r.intensity}
                          </span>
                        </div>
                        {rivalClub && (
                          <button
                            onClick={() => { onClose(); onOpenClub(rivalClub.id); }}
                            className="flex items-center gap-1.5 text-[11px] text-slate-500 hover:underline"
                          >
                            <img src={getCrestDataUri(rivalClub)} alt={rivalClub.name} className="h-3.5 w-3.5 object-contain" />
                            <span>{rivalClub.name}</span>
                          </button>
                        )}
                        <div className="text-[11px] text-slate-600 dark:text-slate-300">{r.reason}</div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                          H2H: {r.wins}W–{r.draws}D–{r.losses}L · {r.goalsScored}G / {r.assistsRegistered}A
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Core Attributes */}
          <div>
            <h3 className="text-sm font-semibold mb-2">Attributes</h3>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {Object.entries(player.stats).map(([k, v]) => (
                <div key={k} className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-center">
                  <div className="text-[11px] uppercase text-slate-500 dark:text-slate-400">{k}</div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums">{v}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Complete Career Totals */}
          <div>
            <h3 className="text-sm font-semibold mb-2">Career Totals</h3>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
              {[
                { label: 'Apps', val: player.careerTotals.totalAppearances },
                { label: 'Goals', val: player.careerTotals.totalGoals },
                { label: 'Assists', val: player.careerTotals.totalAssists },
                { label: 'Avg Rating', val: player.careerTotals.careerAvgRating.toFixed(2) },
                { label: 'Clean Sheets', val: player.careerTotals.totalCleanSheets },
                { label: 'Conceded', val: player.careerTotals.totalGoalsConceded },
              ].map((s) => (
                <div key={s.label} className="rounded-lg bg-slate-100 dark:bg-slate-800/60 p-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{s.label}</div>
                  <div className="mt-0.5 font-mono text-base font-bold tabular-nums">{s.val}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Season-by-Season Stats + TOTAL Row at the bottom */}
          <div>
            <h3 className="text-sm font-semibold mb-2">Season-by-Season Stats & Career Total</h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Season</th>
                    <th className="px-3 py-2 text-left font-medium">Club</th>
                    <th className="px-3 py-2 text-right font-medium">Apps</th>
                    <th className="px-3 py-2 text-right font-medium">G</th>
                    <th className="px-3 py-2 text-right font-medium">A</th>
                    <th className="px-3 py-2 text-right font-medium">CS</th>
                    <th className="px-3 py-2 text-right font-medium">GC</th>
                    <th className="px-3 py-2 text-right font-medium">Avg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                  {seasonRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-3 py-3 text-center font-sans text-slate-400">
                        No completed appearances recorded yet.
                      </td>
                    </tr>
                  ) : (
                    seasonRows.map((s, idx) => (
                      <tr key={`${s.season}_${idx}`}>
                        <td className="px-3 py-2 font-sans">{s.season}</td>
                        <td className="px-3 py-2 font-sans text-slate-500 dark:text-slate-400">{s.clubName ?? s.clubId.toUpperCase()}</td>
                        <td className="px-3 py-2 text-right">{s.appearances}</td>
                        <td className="px-3 py-2 text-right font-semibold">{s.goals}</td>
                        <td className="px-3 py-2 text-right">{s.assists}</td>
                        <td className="px-3 py-2 text-right">{s.cleanSheets}</td>
                        <td className="px-3 py-2 text-right">{s.goalsConceded}</td>
                        <td className="px-3 py-2 text-right text-emerald-600 dark:text-emerald-400">{s.avgRating.toFixed(2)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="border-t-2 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 font-mono font-bold tabular-nums">
                  <tr>
                    <td colSpan={2} className="px-3 py-2.5 text-left font-sans uppercase tracking-wide text-[11px]">
                      Career Total
                    </td>
                    <td className="px-3 py-2.5 text-right">{sumApps}</td>
                    <td className="px-3 py-2.5 text-right">{sumGoals}</td>
                    <td className="px-3 py-2.5 text-right">{sumAssists}</td>
                    <td className="px-3 py-2.5 text-right">{sumCs}</td>
                    <td className="px-3 py-2.5 text-right">{sumGc}</td>
                    <td className="px-3 py-2.5 text-right text-emerald-600 dark:text-emerald-400">
                      {weightedAvg.toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Visual Trophy & Awards Cabinet */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <Trophy className="h-4 w-4 text-amber-500" />
                Trophy & Awards Cabinet
              </h3>
              <div className="flex items-center gap-3 text-xs font-mono font-bold tabular-nums">
                <span className="text-amber-600 dark:text-amber-400">
                  {Math.max(player.careerTotals.trophiesCount, player.trophies?.length ?? 0)} Trophies
                </span>
                <span className="text-sky-600 dark:text-sky-400">
                  {player.awards.length} Awards
                </span>
              </div>
            </div>

            {/* Team Trophies Shelf */}
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/6 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300 mb-3">
                Team Trophy Cabinet ({player.trophies?.length ?? 0} Displayed)
              </div>
              {!player.trophies || player.trophies.length === 0 ? (
                <div className="text-xs text-slate-400 italic py-2">
                  No club trophies lifted yet.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {player.trophies.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-lg border border-amber-500/25 bg-white/85 dark:bg-[#0f141b] p-2.5 flex flex-col items-center text-center"
                    >
                      <img
                        src={getTrophyDataUri(t.trophyId)}
                        alt={t.title}
                        className="h-12 w-12 object-contain"
                      />
                      <div className="mt-1.5 text-[11px] font-bold leading-tight line-clamp-2">
                        {t.title}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-amber-600 dark:text-amber-400 tabular-nums">
                        {t.season}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Individual Awards Shelf & Career Milestones */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-sky-500/30 bg-sky-500/6 p-3.5">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide mb-2.5 text-sky-700 dark:text-sky-300">
                  <Trophy className="h-3.5 w-3.5 text-sky-500" />
                  Individual Awards ({player.awards.length})
                </h4>
                {player.awards.length === 0 ? (
                  <div className="text-xs text-slate-400 italic">No individual awards won yet.</div>
                ) : (
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {player.awards.map((a, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-[#0f141b] px-2.5 py-1.5 text-xs"
                      >
                        <img
                          src={getTrophyDataUri(getAwardTrophyId(a))}
                          alt={a}
                          className="h-7 w-7 object-contain shrink-0"
                        />
                        <span className="font-semibold text-slate-800 dark:text-slate-100">{a}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide mb-2.5 text-slate-600 dark:text-slate-300">
                  <Star className="h-3.5 w-3.5 text-emerald-500" />
                  Career Milestones ({player.achievements.length})
                </h4>
                {player.achievements.length === 0 ? (
                  <div className="text-xs text-slate-400 italic">No career milestones yet.</div>
                ) : (
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 max-h-52 overflow-y-auto pr-1">
                    {player.achievements.map((a, i) => (
                      <li key={i} className="font-medium">• {a}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800 pt-4">
            {ownerDelegated && (
              <span className="mr-auto inline-flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Owner Mode: Head Coach handles senior signings &amp; releases.
              </span>
            )}
            {onEdit && (
              <button
                onClick={() => { onClose(); onEdit(player.id); }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Edit in Editor
              </button>
            )}
            {!isMyPlayer && !player.isRetired && onOfferTransfer && userClub && !ownerDelegated && (
              <button
                onClick={() => onOfferTransfer(player.id)}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white"
              >
                {player.clubId ? `Sign for ${formatMoney(player.value, currency, exchangeRates)}` : 'Sign Free Agent'}
              </button>
            )}
            {isMyPlayer && !player.isRetired && !player.transferRequest?.active && onRequestExit && !ownerDelegated && (
              <button
                onClick={() => onRequestExit(player.id)}
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
              >
                Arrange Exit Talks
              </button>
            )}
            {isMyPlayer && !player.isRetired && onRenewContract && !state.isUserRetired && (
              <button
                onClick={() => onRenewContract(player.id)}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white"
              >
                Renew Contract (+3 yrs)
              </button>
            )}
            {isMyPlayer && !player.isRetired && onRelease && !ownerDelegated && (
              <button
                onClick={() => { onRelease(player.id); onClose(); }}
                className="flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20"
              >
                <UserMinus className="h-3.5 w-3.5" />
                Release Player
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
