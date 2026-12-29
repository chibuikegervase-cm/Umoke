import { useState } from 'react';
import { Award, Shield, Swords, Trophy, UserMinus, X } from 'lucide-react';
import type { Coach, GameState } from '../types/game';
import { getFlagDataUri } from '../assets/offline/flags';
import { getCrestDataUri } from '../assets/offline/crests';
import { isUserClubOwner } from '../engine/simulation';

interface ManagerModalProps {
  coach: Coach;
  state: GameState;
  onClose: () => void;
  onOpenClub: (clubId: string) => void;
  onOpenManager?: (coachId: string) => void;
  onHireCoach?: (coachId: string, clubId?: string) => void;
  onSackManager?: (clubId: string) => void;
}

export function ManagerModal({ coach, state, onClose, onOpenClub, onOpenManager, onHireCoach, onSackManager }: ManagerModalProps) {
  const club = coach.clubId ? state.clubs[coach.clubId] : undefined;
  const canSack = Boolean(club && isUserClubOwner(state, club.id) && coach.status === 'active' && onSackManager);
  const ownedClubs = Object.values(state.clubs).filter((c) => isUserClubOwner(state, c.id));
  const targetChoices = ownedClubs.length > 0 ? ownedClubs : [state.clubs[state.userClubId]].filter(Boolean);
  const defaultTarget =
    targetChoices.find((c) => !c.coachId)?.id ?? state.userClubId;
  const [hireClubId, setHireClubId] = useState<string>(defaultTarget);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <img src={getFlagDataUri(coach.nationality)} alt={coach.nationality} className="h-4 w-6 rounded-[2px]" />
              <h2 className="text-xl font-bold truncate">{coach.name}</h2>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Age {coach.age} (Retires ~{coach.retirementAge})</span>
              <span>·</span>
              <span className="capitalize font-semibold text-emerald-600 dark:text-emerald-400">{coach.status}</span>
              <span>·</span>
              <span>Rep {coach.reputation}</span>
              {coach.isFormerPlayer && <span>· Former Player</span>}
            </div>
            {club && (
              <button
                onClick={() => { onOpenClub(club.id); onClose(); }}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
              >
                <img src={getCrestDataUri(club)} alt={club.name} className="h-4 w-4 object-contain" />
                Managing {club.name}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canSack && club && (
              <button
                onClick={() => { onSackManager!(club.id); onClose(); }}
                className="flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 px-3.5 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 whitespace-nowrap"
              >
                <UserMinus className="h-3.5 w-3.5" />
                Sack Manager
              </button>
            )}
            {onHireCoach && !coach.isRetired && coach.status !== 'retired' && coach.clubId !== hireClubId && (
              <div className="flex items-center gap-1.5">
                {targetChoices.length > 1 && (
                  <select
                    aria-label="Target club"
                    value={hireClubId}
                    onChange={(e) => setHireClubId(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs max-w-[140px]"
                  >
                    {targetChoices.map((tc) => (
                      <option key={tc.id} value={tc.id}>{tc.shortName}</option>
                    ))}
                  </select>
                )}
                <button
                  onClick={() => { onHireCoach(coach.id, hireClubId); onClose(); }}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                >
                  {coach.status === 'freeAgent' || coach.status === 'sacked' ? 'Hire Manager' : 'Poach & Hire'}
                </button>
              </div>
            )}
            <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5 text-xs">
          {coach.bio && <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{coach.bio}</p>}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center font-mono tabular-nums">
            {[
              ['Coaching', coach.stats.coaching],
              ['Tactics', coach.stats.tactics],
              ['Man Mgmt', coach.stats.manManagement],
              ['Youth Dev', coach.stats.youthDev],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-lg bg-slate-100 dark:bg-slate-800 p-2.5">
                <div className="font-sans text-[10px] text-slate-500">{label}</div>
                <div className="text-base font-bold">{val}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <div><span className="text-slate-500">Style:</span> <span className="font-semibold">{coach.tacticalStyle}</span></div>
            <div><span className="text-slate-500">Formation:</span> <span className="font-mono font-bold">{coach.preferredFormation}</span></div>
            {club && <div><span className="text-slate-500">Board Confidence:</span> <span className="font-mono font-bold">{coach.boardConfidence}%</span></div>}
          </div>

          {/* Trophies Won */}
          <div>
            <h3 className="flex items-center gap-1.5 font-bold text-sm mb-2">
              <Trophy className="h-4 w-4 text-amber-500" />
              Trophies Won ({coach.trophies.length})
            </h3>
            {coach.trophies.length === 0 ? (
              <div className="text-slate-400 italic">No major trophies lifted yet.</div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-1.5">
                {coach.trophies.map((t, i) => (
                  <div key={i} className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1.5 font-medium">
                    {t}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Awards */}
          {coach.awards.length > 0 && (
            <div>
              <h3 className="flex items-center gap-1.5 font-bold text-sm mb-2">
                <Award className="h-4 w-4 text-sky-500" />
                Individual Honours
              </h3>
              <div className="space-y-1">
                {coach.awards.map((a, i) => (
                  <div key={i} className="text-slate-600 dark:text-slate-300">• {a}</div>
                ))}
              </div>
            </div>
          )}

          {/* Manager Rivalries */}
          <div>
            <h3 className="flex items-center gap-1.5 font-bold text-sm mb-2">
              <Swords className="h-4 w-4 text-rose-500" />
              Touchline Rivalries ({coach.rivalries?.length ?? 0})
            </h3>
            {!coach.rivalries || coach.rivalries.length === 0 ? (
              <div className="text-slate-400 italic">No active managerial rivalries recorded yet.</div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2.5">
                {coach.rivalries.map((r) => {
                  const rival = state.coaches[r.rivalCoachId];
                  if (!rival) return null;
                  const rivalClub = rival.clubId ? state.clubs[rival.clubId] : undefined;
                  return (
                    <div
                      key={r.rivalCoachId}
                      className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <img src={getFlagDataUri(rival.nationality)} alt={rival.nationality} className="h-3 w-4 rounded-[1px] shrink-0" />
                          {onOpenManager ? (
                            <button
                              onClick={() => onOpenManager(rival.id)}
                              className="font-bold hover:underline truncate text-left"
                            >
                              {rival.name}
                            </button>
                          ) : (
                            <span className="font-bold truncate">{rival.name}</span>
                          )}
                        </div>
                        <span className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400 shrink-0">
                          {r.intensity}
                        </span>
                      </div>
                      {rivalClub && (
                        <button
                          onClick={() => { onOpenClub(rivalClub.id); onClose(); }}
                          className="flex items-center gap-1.5 text-[11px] text-slate-500 hover:underline"
                        >
                          <img src={getCrestDataUri(rivalClub)} alt={rivalClub.name} className="h-3.5 w-3.5 object-contain" />
                          <span>{rivalClub.name}</span>
                        </button>
                      )}
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">{r.reason}</div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        H2H: {r.wins}W–{r.draws}D–{r.losses}L ({r.matchesPlayed} matches · {r.formedSeason})
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Past Clubs */}
          {coach.pastClubs.length > 0 && (
            <div>
              <h3 className="flex items-center gap-1.5 font-bold text-sm mb-2">
                <Shield className="h-4 w-4 text-emerald-500" />
                Former Clubs
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {coach.pastClubs.map((pc, i) => (
                  <div key={i} className="flex justify-between py-1.5">
                    <span className="font-medium">{pc.clubName}</span>
                    <span className="font-mono text-slate-500">{pc.fromSeason} – {pc.toSeason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
