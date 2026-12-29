import { useMemo, useState } from 'react';
import {
  Award,
  Cake,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  FastForward,
  Flag,
  Globe,
  Play,
  Shield,
  Trophy,
} from 'lucide-react';
import type { CalendarEvent, GameState, Match, Player } from '../types/game';
import { getRealWorldCalendarEvents } from '../data/competitionsSeed';
import { getCrestDataUri } from '../assets/offline/crests';
import { getPlayerBirthMonthDay } from '../engine/simulation';

interface CalendarViewProps {
  state: GameState;
  onAdvanceDay: () => void;
  onAdvanceToMatchday: () => void;
  onOpenPlayer: (playerId: string) => void;
  onOpenClub: (clubId: string) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTHS = ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const EVENT_STYLES: Record<CalendarEvent['type'], { chip: string; dot: string; label: string }> = {
  uefa: {
    chip: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    dot: 'bg-sky-500',
    label: 'UEFA Cups',
  },
  intlBreak: {
    chip: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    dot: 'bg-indigo-500',
    label: 'FIFA Break',
  },
  transferWindow: {
    chip: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-500',
    label: 'Transfer Window',
  },
  cupFinal: {
    chip: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    dot: 'bg-amber-500',
    label: 'Cup Final',
  },
  awards: {
    chip: 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/40',
    dot: 'bg-amber-400',
    label: 'Awards Gala',
  },
  tournament: {
    chip: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
    dot: 'bg-purple-500',
    label: 'National Cups',
  },
};

function getSeasonMonthIndex(isoDate: string): number {
  const m = parseInt(isoDate.slice(5, 7), 10); // 1..12
  return m >= 8 ? m - 8 : m + 4; // Aug=0 .. Jul=11
}

function getYearMonthForIndex(seasonLabel: string, idx: number): { year: number; month: number } {
  const startYear = parseInt(seasonLabel.slice(0, 4), 10) || 2026;
  const month = ((7 + idx) % 12) + 1; // idx 0 -> 8, idx 5 -> 1
  const year = idx <= 4 ? startYear : startYear + 1;
  return { year, month };
}

function isoDateStr(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function CalendarView({
  state,
  onAdvanceDay,
  onAdvanceToMatchday,
  onOpenPlayer,
  onOpenClub,
}: CalendarViewProps) {
  const today = state.settings.currentDate;
  const seasonLabel = state.settings.seasonLabel;
  const [monthIdx, setMonthIdx] = useState<number>(() => getSeasonMonthIndex(today));
  const [birthdayScope, setBirthdayScope] = useState<'squad' | 'all'>('all');

  const { year, month } = getYearMonthForIndex(seasonLabel, monthIdx);
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;

  const events = useMemo(() => getRealWorldCalendarEvents(seasonLabel), [seasonLabel]);
  const userClub = state.clubs[state.userClubId];

  const userFixturesByDate = useMemo(() => {
    const map = new Map<string, Match[]>();
    state.fixtures.forEach((fx) => {
      if (fx.homeId !== state.userClubId && fx.awayId !== state.userClubId) return;
      const arr = map.get(fx.date) ?? [];
      arr.push(fx);
      map.set(fx.date, arr);
    });
    return map;
  }, [state.fixtures, state.userClubId]);

  const squadBirthdaysByMD = useMemo(() => {
    const map = new Map<string, Player[]>();
    if (!userClub) return map;
    [...userClub.rosterIds, ...userClub.youthIds].forEach((pid) => {
      const p = state.players[pid];
      if (!p || p.isRetired) return;
      const md = getPlayerBirthMonthDay(p);
      const arr = map.get(md) ?? [];
      arr.push(p);
      map.set(md, arr);
    });
    map.forEach((arr) => arr.sort((a, b) => b.ovr - a.ovr));
    return map;
  }, [userClub, state.players]);

  const allBirthdaysByMD = useMemo(() => {
    const map = new Map<string, Player[]>();
    Object.values(state.players).forEach((p) => {
      if (p.isRetired) return;
      const md = getPlayerBirthMonthDay(p);
      const arr = map.get(md) ?? [];
      arr.push(p);
      map.set(md, arr);
    });
    map.forEach((arr) =>
      arr.sort((a, b) => {
        const aMine = a.clubId === state.userClubId ? 1 : 0;
        const bMine = b.clubId === state.userClubId ? 1 : 0;
        if (aMine !== bMine) return bMine - aMine;
        return b.ovr - a.ovr;
      })
    );
    return map;
  }, [state.players, state.userClubId]);

  const activeBirthdaysByMD = birthdayScope === 'squad' ? squadBirthdaysByMD : allBirthdaysByMD;

  // Build Monday-first calendar grid cells
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDayUtc = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
  const leadingBlanks = (firstDayUtc + 6) % 7;

  const activeWindowEvents = events.filter(
    (e) =>
      e.type === 'transferWindow' &&
      e.endDate &&
      monthPrefix >= e.date.slice(0, 7) &&
      monthPrefix <= e.endDate.slice(0, 7)
  );

  const monthEvents = useMemo(() => {
    return events.filter((e) => {
      const startM = e.date.slice(0, 7);
      const endM = (e.endDate ?? e.date).slice(0, 7);
      return monthPrefix >= startM && monthPrefix <= endM;
    });
  }, [events, monthPrefix]);

  const monthBirthdays = useMemo(() => {
    const mm = String(month).padStart(2, '0');
    const items: { day: string; player: Player; turning: number }[] = [];
    activeBirthdaysByMD.forEach((plist, md) => {
      if (md.slice(0, 2) !== mm) return;
      const dStr = md.slice(3, 5);
      plist.forEach((p) => {
        const turning = p.lastAgedSeason === seasonLabel ? p.age : p.age + 1;
        items.push({ day: dStr, player: p, turning });
      });
    });
    return items.sort((a, b) => a.day.localeCompare(b.day) || b.player.ovr - a.player.ovr);
  }, [month, activeBirthdaysByMD, seasonLabel]);

  const eventsOnDate = (dateIso: string): CalendarEvent[] => {
    return events.filter((e) => {
      if (e.type === 'transferWindow') return dateIso === e.date || dateIso === e.endDate;
      if (e.endDate) return dateIso >= e.date && dateIso <= e.endDate;
      return dateIso === e.date;
    });
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-lg bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight">Real-World Football Calendar · {seasonLabel}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Current date: <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{today}</span>
              {' · '}UEFA Matchdays, FIFA Breaks, Transfer Windows, Cup Finals, National Cups &amp; All Players&apos; Birthdays
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onAdvanceDay}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            Advance Day
          </button>
          <button
            onClick={onAdvanceToMatchday}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <FastForward className="h-3.5 w-3.5" />
            Next Matchday
          </button>
        </div>
      </div>

      {/* Season Month Selector Strip */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setMonthIdx((i) => Math.max(0, i - 1))}
          disabled={monthIdx === 0}
          aria-label="Previous month"
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-2 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 shrink-0"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-1">
          {SHORT_MONTHS.map((label, idx) => {
            const isActive = idx === monthIdx;
            const isCurrent = idx === getSeasonMonthIndex(today);
            return (
              <button
                key={label}
                onClick={() => setMonthIdx(idx)}
                className={`flex-1 min-w-[48px] px-2 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'bg-sky-600 text-white'
                    : isCurrent
                    ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <button
          onClick={() => setMonthIdx((i) => Math.min(11, i + 1))}
          disabled={monthIdx === 11}
          aria-label="Next month"
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-2 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 shrink-0"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Transfer Window Banner */}
      {activeWindowEvents.length > 0 && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
            <Globe className="h-4 w-4 shrink-0" />
            <span>{activeWindowEvents[0].title} Active</span>
          </div>
          <span className="font-mono text-emerald-700/80 dark:text-emerald-300/80 tabular-nums">
            {activeWindowEvents[0].date} → {activeWindowEvents[0].endDate}
          </span>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Month Grid */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-base font-bold tabular-nums">
              {MONTH_NAMES[month - 1]} {year}
            </h3>
            <button
              onClick={() => setMonthIdx(getSeasonMonthIndex(today))}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
            >
              Jump to Today
            </button>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-800">
            {Array.from({ length: leadingBlanks }).map((_, i) => (
              <div key={`blank_${i}`} className="min-h-[82px] sm:min-h-[96px] bg-slate-50/40 dark:bg-slate-900/20" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dateIso = isoDateStr(year, month, day);
              const md = dateIso.slice(5, 10);
              const isToday = dateIso === today;
              const isPast = dateIso < today;
              const dayFixtures = userFixturesByDate.get(dateIso) ?? [];
              const dayEvents = eventsOnDate(dateIso);
              const dayBdays = activeBirthdaysByMD.get(md) ?? [];

              return (
                <div
                  key={dateIso}
                  className={`min-h-[82px] sm:min-h-[96px] p-1.5 flex flex-col gap-1 transition-colors ${
                    isToday
                      ? 'bg-emerald-500/10 ring-2 ring-inset ring-emerald-500'
                      : isPast
                      ? 'bg-slate-50/40 dark:bg-slate-900/25'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[11px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded ${
                        isToday
                          ? 'bg-emerald-600 text-white'
                          : isPast
                          ? 'text-slate-400 dark:text-slate-500'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {day}
                    </span>
                    {dayBdays.length > 0 && (
                      <Cake className="h-3 w-3 text-pink-500 shrink-0" aria-label="Squad birthday" />
                    )}
                  </div>

                  {/* User Club Fixtures */}
                  {dayFixtures.map((fx) => {
                    const isHome = fx.homeId === state.userClubId;
                    const oppId = isHome ? fx.awayId : fx.homeId;
                    const opp = state.clubs[oppId];
                    const score = fx.played
                      ? `${isHome ? fx.homeGoals : fx.awayGoals}–${isHome ? fx.awayGoals : fx.homeGoals}`
                      : isHome ? 'H' : 'A';
                    return (
                      <button
                        key={fx.id}
                        onClick={() => opp && onOpenClub(opp.id)}
                        title={`${isHome ? 'vs' : '@'} ${opp?.name ?? oppId}`}
                        className="w-full flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 px-1 py-0.5 text-[10px] font-semibold hover:border-sky-500 text-left truncate"
                      >
                        {opp && <img src={getCrestDataUri(opp)} alt={opp.shortName} className="h-3.5 w-3.5 object-contain shrink-0" />}
                        <span className="truncate flex-1">{opp?.shortName ?? oppId}</span>
                        <span className="font-mono tabular-nums text-[9px] text-slate-500 shrink-0">{score}</span>
                      </button>
                    );
                  })}

                  {/* World Calendar Events */}
                  {dayEvents.slice(0, 2).map((ev) => {
                    const st = EVENT_STYLES[ev.type];
                    return (
                      <div
                        key={ev.id}
                        title={`${ev.title}: ${ev.detail}`}
                        className={`rounded border px-1 py-0.5 text-[9px] font-semibold truncate ${st.chip}`}
                      >
                        {ev.type === 'transferWindow'
                          ? dateIso === ev.date
                            ? 'Window Opens'
                            : 'Deadline Day'
                          : ev.title.replace('FIFA International Break', 'FIFA Break')}
                      </div>
                    );
                  })}

                  {/* Squad Player Birthdays */}
                  {dayBdays.slice(0, 1).map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onOpenPlayer(p.id)}
                      title={`${p.name} birthday`}
                      className="w-full text-left truncate rounded bg-pink-500/12 border border-pink-500/25 px-1 py-0.5 text-[9px] font-semibold text-pink-700 dark:text-pink-300 hover:bg-pink-500/20"
                    >
                      {p.name.split(' ').slice(-1)[0]} B-day
                    </button>
                  ))}
                  {dayBdays.length > 1 && (
                    <span className="text-[9px] text-pink-500 font-semibold px-1">+{dayBdays.length - 1} more</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Side Agenda */}
        <div className="lg:col-span-4 space-y-4">
          {/* Legend */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Calendar Legend</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {(Object.keys(EVENT_STYLES) as CalendarEvent['type'][]).map((k) => (
                <div key={k} className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${EVENT_STYLES[k].dot}`} />
                  <span className="text-slate-600 dark:text-slate-300 truncate">{EVENT_STYLES[k].label}</span>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <Shield className="h-3 w-3 text-slate-500 shrink-0" />
                <span className="text-slate-600 dark:text-slate-300 truncate">Club Fixture</span>
              </div>
              <div className="flex items-center gap-2">
                <Cake className="h-3 w-3 text-pink-500 shrink-0" />
                <span className="text-slate-600 dark:text-slate-300 truncate">Player Birthdays</span>
              </div>
            </div>
          </div>

          {/* Month Events */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Trophy className="h-4 w-4 text-sky-500" />
                {MONTH_NAMES[month - 1]} Events
              </h3>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">{monthEvents.length}</span>
            </div>

            {monthEvents.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">Regular domestic league schedule this month.</p>
            ) : (
              <div className="space-y-2">
                {monthEvents.map((ev) => {
                  const st = EVENT_STYLES[ev.type];
                  return (
                    <div key={ev.id} className={`rounded-lg border p-2.5 text-xs ${st.chip}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold flex items-center gap-1.5">
                          {ev.type === 'awards' ? (
                            <Award className="h-3.5 w-3.5 shrink-0" />
                          ) : ev.type === 'tournament' || ev.type === 'intlBreak' ? (
                            <Flag className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
                          )}
                          {ev.title}
                        </span>
                        <span className="font-mono text-[10px] tabular-nums shrink-0">
                          {ev.date.slice(5)}
                          {ev.endDate ? `→${ev.endDate.slice(5)}` : ''}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-85 mt-1">{ev.detail}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Player Birthdays */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Cake className="h-4 w-4 text-pink-500" />
                {birthdayScope === 'squad' ? 'Squad Birthdays' : 'All Players Birthdays'}
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">({monthBirthdays.length})</span>
              </h3>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                <button
                  onClick={() => setBirthdayScope('all')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                    birthdayScope === 'all' ? 'bg-pink-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  All Players
                </button>
                <button
                  onClick={() => setBirthdayScope('squad')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                    birthdayScope === 'squad' ? 'bg-pink-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  My Squad
                </button>
              </div>
            </div>

            {monthBirthdays.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                No {birthdayScope === 'squad' ? (userClub?.shortName ?? 'squad') : 'player'} birthdays in {MONTH_NAMES[month - 1]}.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                {monthBirthdays.slice(0, 60).map(({ day, player, turning }) => {
                  const club = player.clubId ? state.clubs[player.clubId] : undefined;
                  return (
                    <div
                      key={player.id}
                      onClick={() => onOpenPlayer(player.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenPlayer(player.id); } }}
                      className="w-full cursor-pointer flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[11px] font-bold text-pink-600 dark:text-pink-400 tabular-nums w-5 shrink-0">
                          {day}
                        </span>
                        {club && (
                          <button
                            onClick={(e) => { e.stopPropagation(); onOpenClub(club.id); }}
                            title={club.name}
                            className="shrink-0 hover:scale-110 transition-transform"
                          >
                            <img src={getCrestDataUri(club)} alt={club.shortName} className="h-3.5 w-3.5 object-contain" />
                          </button>
                        )}
                        <span className="font-semibold truncate">{player.name}</span>
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">{player.ovr}</span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                        Turns {turning}
                      </span>
                    </div>
                  );
                })}
                {monthBirthdays.length > 60 && (
                  <p className="text-[11px] text-center text-slate-500 pt-1">
                    Showing top 60 of {monthBirthdays.length} birthdays this month. Browse All Players for the full list.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
