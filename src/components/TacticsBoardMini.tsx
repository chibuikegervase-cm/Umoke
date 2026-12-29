import type { Club, Player } from '../types/game';
import { FORMATIONS, TACTICAL_STYLES } from '../engine/formations';

interface TacticsBoardMiniProps {
  club: Club;
  lineup: Player[];
  allPlayers?: Record<string, Player>;
  compact?: boolean;
  onOpenPlayer?: (playerId: string) => void;
  title?: string;
}

export function TacticsBoardMini({
  club,
  lineup,
  compact = false,
  onOpenPlayer,
  title,
}: TacticsBoardMiniProps) {
  const formation = FORMATIONS[club.tacticId] ?? FORMATIONS['4-3-3'];
  const styleKey = club.tacticalStyle ?? 'balanced';
  const style = TACTICAL_STYLES[styleKey] ?? TACTICAL_STYLES.balanced;
  const roles = club.roles ?? {};

  const getRoleBadges = (pid: string): string[] => {
    const out: string[] = [];
    if (roles.captainId === pid) out.push('C');
    else if (roles.viceCaptainId === pid) out.push('VC');
    if (roles.penaltyTakerId === pid) out.push('PEN');
    if (roles.freeKickTakerId === pid) out.push('FK');
    if (roles.cornerTakerId === pid) out.push('CK');
    return out;
  };

  return (
    <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-white dark:bg-[#1a1013] overflow-hidden">
      {/* Header strip */}
      <div className="px-3.5 py-2.5 border-b border-rose-100 dark:border-rose-900/40 bg-rose-50/70 dark:bg-rose-950/30 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <div className="font-bold truncate">{title ?? `${club.name} Tactics`}</div>
          <div className="text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-1.5">
            <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{formation.label}</span>
            <span>·</span>
            <span>{style.label}</span>
            <span>·</span>
            <span className="capitalize">{club.tacticMentality}</span>
            <span>·</span>
            <span className="font-mono">Press {club.pressingIntensity}%</span>
          </div>
        </div>
      </div>

      {/* Mini pitch */}
      <div
        className={`relative w-full bg-gradient-to-b from-emerald-700 via-emerald-600 to-emerald-700 select-none ${
          compact ? 'h-56' : 'h-64'
        }`}
      >
        {/* Pitch markings */}
        <div className="absolute inset-2 border border-white/40 rounded-sm pointer-events-none" />
        <div className="absolute left-2 right-2 top-1/2 border-t border-white/40 pointer-events-none" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-14 w-14 rounded-full border border-white/40 pointer-events-none" />
        <div className="absolute left-1/4 right-1/4 bottom-2 h-10 border border-b-0 border-white/40 pointer-events-none" />
        <div className="absolute left-1/4 right-1/4 top-2 h-10 border border-t-0 border-white/40 pointer-events-none" />

        {/* Formation slots & players */}
        {formation.slots.slice(0, 11).map((slot, idx) => {
          const player = lineup[idx];
          // Map formation x (0..100 left->right) and y (0..100 GK bottom -> FWD top)
          const leftPct = Math.max(8, Math.min(92, slot.x));
          const topPct = Math.max(8, Math.min(92, 100 - slot.y));
          const badges = player ? getRoleBadges(player.id) : [];
          const isSuspended = (player?.suspendedMatches ?? 0) > 0;
          const isInjured = (player?.injuryDays ?? 0) > 0;
          const yellows = player?.yellowCardAccumulation ?? 0;

          return (
            <button
              key={slot.id}
              type="button"
              disabled={!player || !onOpenPlayer}
              onClick={() => player && onOpenPlayer?.(player.id)}
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group focus:outline-none disabled:cursor-default"
              title={
                player
                  ? `${player.name} (${slot.role} · ${player.ovr} OVR)${isSuspended ? ' — SUSPENDED' : ''}${isInjured ? ' — INJURED' : ''}`
                  : slot.role
              }
            >
              <div
                className={`relative h-7 w-7 rounded-full border-2 flex items-center justify-center text-[9px] font-bold shadow-md transition-transform group-hover:scale-110 ${
                  isSuspended
                    ? 'bg-red-600 border-white text-white'
                    : isInjured
                    ? 'bg-amber-500 border-white text-slate-950'
                    : 'bg-slate-950/90 border-white/90 text-white'
                }`}
              >
                {player ? player.ovr : slot.role}
                {badges[0] && (
                  <span className="absolute -top-1.5 -right-2 rounded bg-amber-400 px-0.5 text-[7px] font-black text-slate-950 leading-tight">
                    {badges[0]}
                  </span>
                )}
                {yellows > 0 && !isSuspended && (
                  <span className="absolute -bottom-1 -left-1.5 h-2.5 w-2 rounded-[1px] bg-yellow-400 border border-slate-900" title={`${yellows}/5 Yellow Cards`} />
                )}
              </div>
              <span className="mt-0.5 max-w-[66px] truncate rounded bg-slate-950/75 px-1 py-[1px] text-[9px] font-semibold text-white leading-tight">
                {player ? player.name.split(' ').slice(-1)[0] : slot.role}
              </span>
              <span className="text-[7px] font-mono font-bold text-white/85 leading-none mt-[1px]">{slot.role}</span>
            </button>
          );
        })}
      </div>

      {/* Detailed lineup & roles list */}
      <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] max-h-44 overflow-y-auto">
        {formation.slots.slice(0, 11).map((slot, idx) => {
          const p = lineup[idx];
          if (!p) return null;
          const badges = getRoleBadges(p.id);
          const isSus = (p.suspendedMatches ?? 0) > 0;
          const isInj = (p.injuryDays ?? 0) > 0;
          const yc = p.yellowCardAccumulation ?? 0;
          return (
            <button
              key={`${slot.id}_row`}
              type="button"
              onClick={() => onOpenPlayer?.(p.id)}
              className="flex items-center justify-between gap-1.5 rounded-md border border-slate-200/80 dark:border-slate-800 px-2 py-1 text-left hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono text-[10px] font-bold text-rose-600 dark:text-rose-400 w-6 shrink-0">
                  {slot.role}
                </span>
                <span className="font-semibold truncate">{p.name}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0 font-mono text-[10px]">
                {badges.map((b) => (
                  <span key={b} className="rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 px-1 font-bold">
                    {b}
                  </span>
                ))}
                {yc > 0 && (
                  <span className="rounded bg-yellow-400/25 text-yellow-800 dark:text-yellow-300 px-1 font-bold" title="Yellow card accumulation">
                    {yc}Y
                  </span>
                )}
                {isSus && (
                  <span className="rounded bg-red-600 text-white px-1 font-bold">
                    SUS {p.suspendedMatches}
                  </span>
                )}
                {isInj && (
                  <span className="rounded bg-amber-500 text-slate-950 px-1 font-bold">
                    INJ {p.injuryDays}d
                  </span>
                )}
                <span className="font-bold text-slate-700 dark:text-slate-200 w-5 text-right">{p.ovr}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
