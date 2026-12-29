import { useState } from 'react';
import { Award, ListOrdered, Shield, Trophy } from 'lucide-react';
import type { GameState } from '../types/game';
import { AWARD_DEFINITIONS, AWARD_MAP, getTrophyDataUri, TROPHY_DEFINITIONS } from '../assets/offline/trophies';
import { getFlagDataUri } from '../assets/offline/flags';
import { getCrestDataUri } from '../assets/offline/crests';
import { getLiveTop30 } from '../engine/simulation';

interface AwardsGalaViewProps {
  state: GameState;
  onOpenPlayer: (playerId: string) => void;
  onOpenClub: (clubId: string) => void;
  onOpenManager?: (coachId: string) => void;
}

type Top30Cat = 'ballonDor' | 'goldenBoot' | 'goldenGlove' | 'playmaker';
type WinnerCat = 'all' | 'global' | 'league' | 'competition';

const GLOBAL_AWARD_IDS = new Set([
  'aw_ballon_dor',
  'aw_golden_boot',
  'aw_golden_glove',
  'aw_golden_boy',
  'aw_best_xi',
  'aw_playmaker',
  'aw_moty',
  'aw_potm',
  'aw_potw',
  'aw_mvp',
]);

export function AwardsGalaView({ state, onOpenPlayer, onOpenClub, onOpenManager }: AwardsGalaViewProps) {
  const [tab, setTab] = useState<'winners' | 'top30' | 'pastWinners' | 'tribute' | 'xis' | 'catalog'>('winners');
  const [top30Cat, setTop30Cat] = useState<Top30Cat>('ballonDor');
  const [winnerCat, setWinnerCat] = useState<WinnerCat>('all');

  const top30List = getLiveTop30(state, top30Cat);

  const ballonDorWinners = state.awardsHistory.filter((a) => a.awardId === 'aw_ballon_dor' && !a.isHistorical);
  const seasonAwardWinners = state.awardsHistory.filter((a) => !a.isHistorical);
  const filteredSeasonWinners = seasonAwardWinners.filter((w) => {
    if (winnerCat === 'global') return GLOBAL_AWARD_IDS.has(w.awardId);
    if (winnerCat === 'league') return w.awardId.startsWith('aw_league_');
    if (winnerCat === 'competition') return w.awardId.startsWith('aw_comp_');
    return true;
  });

  const xiGroups = [
    { label: 'All-Time XI', ids: state.allTimeXIIds },
    { label: `Season-End XI (${state.settings.seasonLabel})`, ids: state.seasonEndXIIds },
    { label: 'Month-End XI', ids: state.monthEndXIIds },
  ];

  return (
    <div className="space-y-5">
      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-1.5 w-fit">
        {([
          ['winners', `Winners (${seasonAwardWinners.length})`],
          ['top30', 'Top 30 Rankings'],
          ['pastWinners', 'Full Award History'],
          ['tribute', `Retiring Tribute (${state.retirementAnnouncements.length + state.retiredCoachesHistory.length})`],
          ['xis', 'All-Time & Season XIs'],
          ['catalog', 'Trophies Catalog'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              tab === id ? 'bg-amber-500 text-slate-950' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 0: Dedicated WINNERS Tab (Ballon d'Or & All Awards starting from 2026/27) */}
      {tab === 'winners' && (
        <div className="space-y-5">
          {/* Ballon d'Or Winners (2026/27+) */}
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/8 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <img src={getTrophyDataUri('tr_ballon_dor')} alt="Ballon d'Or" className="h-12 w-12 object-contain shrink-0" />
                <div>
                  <h2 className="text-lg font-bold">Ballon d&apos;Or Winners (From 2026/27)</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Every winner crowned from the inaugural 2026/27 season onward earns a permanent +1 OVR and +35% value boost.
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {ballonDorWinners.length} Crowned
              </span>
            </div>

            {ballonDorWinners.length === 0 ? (
              <div className="rounded-lg border border-dashed border-amber-500/40 bg-white/70 dark:bg-[#121821]/70 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No Ballon d&apos;Or winner crowned yet. Complete the <strong className="text-slate-800 dark:text-slate-200">{state.settings.seasonLabel}</strong> season to crown the inaugural 2026/27 winner!
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {ballonDorWinners.map((w) => {
                  const wid = w.winnerIds[0];
                  const cid = w.clubIds[0];
                  const p = wid ? state.players[wid] : undefined;
                  const c = cid ? state.clubs[cid] : undefined;
                  return (
                    <div key={w.id} className="rounded-xl border border-amber-500/40 bg-white dark:bg-[#121821] p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{w.season}</span>
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">+1 OVR · +{w.valueBoostPct ?? 35}% Value</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {p && <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3.5 w-5 rounded-[1px]" />}
                        {p ? (
                          <button onClick={() => onOpenPlayer(p.id)} className="text-base font-bold hover:underline text-left">
                            {w.winnerNames.join(', ')}
                          </button>
                        ) : (
                          <span className="text-base font-bold">{w.winnerNames.join(', ')}</span>
                        )}
                      </div>
                      {c && (
                        <button onClick={() => onOpenClub(c.id)} className="flex items-center gap-1.5 text-xs text-slate-500 hover:underline">
                          <img src={getCrestDataUri(c)} alt={c.name} className="h-4 w-4 object-contain" />
                          <span>{c.name}</span>
                        </button>
                      )}
                      <div className="text-[11px] text-slate-500">{w.statsSnapshot}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* All 2026/27+ Award Winners Roll */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Award className="h-4 w-4 text-amber-500" />
                All Award Winners (2026/27+ Live Era)
              </div>
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {([
                  ['all', `All (${seasonAwardWinners.length})`],
                  ['global', 'Global Gala'],
                  ['league', 'League Awards'],
                  ['competition', 'Competition Awards'],
                ] as const).map(([catId, label]) => (
                  <button
                    key={catId}
                    onClick={() => setWinnerCat(catId)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap ${
                      winnerCat === catId
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {filteredSeasonWinners.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                Simulate matchdays or complete the {state.settings.seasonLabel} season to populate winners here.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredSeasonWinners.map((w) => {
                  const wid = w.winnerIds[0];
                  const cid = w.clubIds[0];
                  const club = cid ? state.clubs[cid] : undefined;
                  const def = AWARD_MAP[w.awardId];
                  return (
                    <div key={w.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <div className="flex items-center gap-3 min-w-0">
                        {def && (
                          <img
                            src={getTrophyDataUri(def.trophyAssetId)}
                            alt={w.title}
                            className="h-6 w-6 object-contain shrink-0"
                          />
                        )}
                        <span className="font-mono font-bold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">
                          {w.month ?? w.season}
                        </span>
                        <span className="font-semibold text-slate-500 shrink-0">{w.title}</span>
                        <button
                          onClick={() => {
                            if (!wid) return;
                            if (w.type === 'managerYear' && state.coaches[wid] && onOpenManager) onOpenManager(wid);
                            else if (state.players[wid]) onOpenPlayer(wid);
                          }}
                          className="font-bold hover:underline truncate text-left"
                        >
                          {w.winnerNames.join(', ')}
                        </button>
                        {club && (
                          <button onClick={() => onOpenClub(club.id)} className="flex items-center gap-1 text-slate-500 hover:underline shrink-0">
                            <img src={getCrestDataUri(club)} alt={club.name} className="h-4 w-4 object-contain" />
                            <span>{club.shortName}</span>
                          </button>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">{w.statsSnapshot}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 1: TOP 30 Rankings (Ballon d'Or, Golden Boot, Golden Glove, Playmaker) */}
      {tab === 'top30' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                ['ballonDor', "Ballon d'Or Top 30"],
                ['goldenBoot', 'Golden Boot Top 30'],
                ['goldenGlove', 'Golden Glove Top 30'],
                ['playmaker', 'Playmaker Top 30'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setTop30Cat(id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    top30Cat === id ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              {state.settings.seasonLabel} Live Rankings
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-sm font-bold">
              <ListOrdered className="h-4 w-4 text-amber-500" />
              {`${state.settings.seasonLabel} ${top30Cat === 'ballonDor' ? "Ballon d'Or" : top30Cat === 'goldenBoot' ? 'Golden Boot' : top30Cat === 'goldenGlove' ? 'Golden Glove' : 'Playmaker Crown'} Top 30`}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">#</th>
                    <th className="px-3 py-2.5 text-left font-medium">Player</th>
                    <th className="px-3 py-2.5 text-left font-medium">Club</th>
                    <th className="px-3 py-2.5 text-left font-medium">Key Stats</th>
                    <th className="px-4 py-2.5 text-right font-medium">Score / Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {top30List.map((entry) => {
                    const club = entry.clubId ? state.clubs[entry.clubId] : undefined;
                    return (
                      <tr
                        key={`${entry.rank}_${entry.playerName}`}
                        className={entry.rank <= 3 ? 'bg-amber-500/8 hover:bg-amber-500/14' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}
                      >
                        <td className="px-4 py-2.5 font-mono font-bold tabular-nums">
                          <span className={entry.rank === 1 ? 'text-amber-500' : entry.rank <= 3 ? 'text-amber-600 dark:text-amber-400' : ''}>
                            #{entry.rank}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <img src={getFlagDataUri(entry.nationality)} alt={entry.nationality} className="h-3 w-4 rounded-[1px]" />
                            {entry.playerId && state.players[entry.playerId] ? (
                              <button onClick={() => onOpenPlayer(entry.playerId!)} className="font-bold hover:underline text-left">
                                {entry.playerName}
                              </button>
                            ) : (
                              <span className="font-bold">{entry.playerName}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            {club && <img src={getCrestDataUri(club)} alt={club.name} className="h-4 w-4 object-contain" />}
                            {club ? (
                              <button onClick={() => onOpenClub(club.id)} className="text-slate-600 dark:text-slate-300 hover:underline text-left">
                                {entry.clubName}
                              </button>
                            ) : (
                              <span className="text-slate-500">{entry.clubName}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-500">{entry.statSummary}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">{entry.score}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Full Award History (Historical + Live 2026/27+) */}
      {tab === 'pastWinners' && (
        <div className="grid md:grid-cols-2 gap-4">
          {AWARD_DEFINITIONS.map((def) => {
            const winners = state.awardsHistory.filter((a) => a.awardId === def.id);
            return (
              <div
                key={def.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5"
              >
                <div className="flex items-start gap-3.5">
                  <img src={getTrophyDataUri(def.trophyAssetId)} alt={def.name} className="h-14 w-14 shrink-0 object-contain" />
                  <div className="min-w-0">
                    <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {def.cadence} · {def.metal} award
                      {def.valueBoostPct ? ` · +${def.valueBoostPct}% value boost` : ''}
                    </div>
                    <h3 className="text-base font-bold">{def.name}</h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{def.criteria}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] font-semibold text-slate-500 mb-2">
                    {def.id === 'aw_ballon_dor' ? 'Winners History (From 2026/27)' : 'Past Winners History'}
                  </div>
                  {winners.length === 0 ? (
                    <div className="text-xs text-slate-400 italic">
                      {def.id === 'aw_ballon_dor'
                        ? `Ballon d'Or winners begin from the 2026/27 season. Complete ${state.settings.seasonLabel} to crown the inaugural winner.`
                        : `Complete the ${state.settings.seasonLabel} season to crown the inaugural winner.`}
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {winners.map((w) => (
                        <div key={w.id} className="flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-amber-600 dark:text-amber-400 mr-2">{w.season}</span>
                            <button
                              onClick={() => {
                                const wid = w.winnerIds[0];
                                if (!wid) return;
                                if (w.type === 'managerYear' && state.coaches[wid] && onOpenManager) onOpenManager(wid);
                                else if (state.players[wid]) onOpenPlayer(wid);
                              }}
                              className="font-semibold hover:underline text-left"
                            >
                              {w.winnerNames.join(', ')}
                            </button>
                          </div>
                          <span className="text-[11px] text-slate-500 truncate max-w-[180px]">{w.statsSnapshot}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 3: All-Club Retirement Tribute (Players + Retired Managers) */}
      {tab === 'tribute' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/8 p-5">
            <h2 className="text-lg font-bold">In Memoriam · Class of {state.settings.seasonLabel} Tribute</h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Honouring every retiring player and legendary manager across all clubs with their career numbers, trophies, and awards.
            </p>
          </div>

          {state.retiredCoachesHistory.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4">
              <h3 className="text-sm font-bold mb-3">Retired Managers Hall of Honour</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {state.retiredCoachesHistory.map((rc) => (
                  <button
                    key={rc.coachId}
                    onClick={() => onOpenManager && onOpenManager(rc.coachId)}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-left hover:border-amber-500/60"
                  >
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <img src={getFlagDataUri(rc.nationality)} alt={rc.nationality} className="h-3.5 w-5 rounded-[2px]" />
                      <span>{rc.coachName}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Retired {rc.season} · {rc.lastClubName} · {rc.trophiesCount} Trophies
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.retirementAnnouncements.map((r) => {
              const p = state.players[r.playerId];
              const rc = state.clubs[r.clubId];
              if (!p || !rc) return null;
              return (
                <div
                  key={r.playerId}
                  onClick={() => onOpenPlayer(p.id)}
                  className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 hover:border-amber-500/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3.5 w-5 rounded-[2px]" />
                      <span className="font-bold text-sm truncate">{p.name}</span>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); onOpenClub(rc.id); }}
                      className="shrink-0"
                    >
                      <img src={getCrestDataUri(rc)} alt={rc.name} className="h-6 w-6" />
                    </button>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {rc.name} · Age {p.age} · {p.pos} · Peak {p.peakOvr} OVR
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono text-xs tabular-nums">
                    <div className="rounded bg-slate-100 dark:bg-slate-800 p-1.5">
                      <div className="text-[10px] text-slate-500 font-sans">Apps</div>
                      <div className="font-bold">{p.careerTotals.totalAppearances}</div>
                    </div>
                    <div className="rounded bg-slate-100 dark:bg-slate-800 p-1.5">
                      <div className="text-[10px] text-slate-500 font-sans">{p.pos === 'GK' ? 'CS' : 'Goals'}</div>
                      <div className="font-bold">{p.pos === 'GK' ? p.careerTotals.totalCleanSheets : p.careerTotals.totalGoals}</div>
                    </div>
                    <div className="rounded bg-slate-100 dark:bg-slate-800 p-1.5">
                      <div className="text-[10px] text-slate-500 font-sans">Avg</div>
                      <div className="font-bold">{p.careerTotals.careerAvgRating.toFixed(2)}</div>
                    </div>
                  </div>
                  {p.achievements.length > 0 && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                      <Award className="h-3 w-3 shrink-0" />
                      <span className="truncate">{p.achievements.join(' · ')}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 4: All-Time XI, Season-End XI, Month-End XI */}
      {tab === 'xis' && (
        <div className="grid lg:grid-cols-3 gap-4">
          {xiGroups.map((grp) => (
            <div key={grp.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold mb-3">
                <Shield className="h-4 w-4 text-emerald-500" />
                {grp.label}
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {grp.ids.map((pid) => {
                  const p = state.players[pid];
                  if (!p) return null;
                  return (
                    <button
                      key={pid}
                      onClick={() => onOpenPlayer(pid)}
                      className="w-full flex items-center justify-between py-2 hover:text-emerald-600 dark:hover:text-emerald-400 text-left"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img src={getFlagDataUri(p.nationality)} alt={p.nationality} className="h-3 w-4 rounded-[1px]" />
                        <span className="font-medium truncate">{p.name}</span>
                      </div>
                      <div className="flex items-center gap-2 font-mono shrink-0">
                        <span className="text-slate-500">{p.pos}</span>
                        <span className="font-bold">{p.isRetired ? p.peakOvr : p.ovr}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 5: Distinct Non-Duplicated Trophy Catalog */}
      {tab === 'catalog' && (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {TROPHY_DEFINITIONS.map((t) => (
            <div key={t.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 flex flex-col items-center text-center">
              <img src={getTrophyDataUri(t.id)} alt={t.name} className="h-16 w-16 object-contain" />
              <div className="mt-2 text-sm font-bold">{t.name}</div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500">{t.code}</div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400 capitalize">
                <Trophy className="h-3 w-3" /> {t.metal} · {t.tier === 0 ? 'Cup' : `Tier ${t.tier}`}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
