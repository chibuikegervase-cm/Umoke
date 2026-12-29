import { useMemo, useState } from 'react';
import { Flag, Lock, Shield, Sparkles, UserCheck, X } from 'lucide-react';
import type { Coach, FormationId, GameState } from '../types/game';
import { COUNTRY_NAMES, getFlagDataUri } from '../assets/offline/flags';
import { getCrestDataUri } from '../assets/offline/crests';
import { createInitialGameState } from '../data/worldSeed';
import { NATIONAL_TEAMS_BY_CONFED } from '../data/competitionsSeed';
import { FORMATION_LIST } from '../engine/formations';

interface NewSaveModalProps {
  currentState: GameState;
  onStartCareer: (newState: GameState, msg: string) => void;
  onClose: () => void;
}

const COACH_STYLES: Coach['tacticalStyle'][] = [
  'Tiki-Taka',
  'Gegenpress',
  'Counter-Attack',
  'Catenaccio',
  'Wing Play',
];

export function NewSaveModal({ currentState, onStartCareer, onClose }: NewSaveModalProps) {
  const [careerMode, setCareerMode] = useState<'club' | 'nationalTeam' | 'dual'>('club');
  const [coachName, setCoachName] = useState(currentState.userCoachName || 'Alex Mercer');
  const [coachAge, setCoachAge] = useState(38);
  const [coachNationality, setCoachNationality] = useState('GB-ENG');
  const [coachStyle, setCoachStyle] = useState<Coach['tacticalStyle']>('Gegenpress');
  const [coachFormation, setCoachFormation] = useState<FormationId>('4-3-3');
  const [coachingStat, setCoachingStat] = useState(84);
  const [tacticsStat, setTacticsStat] = useState(86);
  const [manMgmtStat, setManMgmtStat] = useState(83);
  const [youthDevStat, setYouthDevStat] = useState(85);
  const [personalFundsM, setPersonalFundsM] = useState(500);
  const [clubId, setClubId] = useState(currentState.userClubId || 'ars');
  const [clubBudgetM, setClubBudgetM] = useState<number>(() =>
    Math.max(10, Math.round((currentState.clubs[currentState.userClubId || 'ars']?.budget ?? 150_000_000) / 1_000_000))
  );
  const [nationCode, setNationCode] = useState('GB-ENG');

  const clubs = useMemo(
    () => Object.values(currentState.clubs).sort((a, b) => a.name.localeCompare(b.name)),
    [currentState.clubs]
  );

  const countries = useMemo(
    () => Object.entries(COUNTRY_NAMES).sort((a, b) => a[1].localeCompare(b[1])),
    []
  );

  const nationalOptions = useMemo(() => {
    const out: { code: string; name: string; confed: string }[] = [];
    (Object.keys(NATIONAL_TEAMS_BY_CONFED) as (keyof typeof NATIONAL_TEAMS_BY_CONFED)[]).forEach((confed) => {
      NATIONAL_TEAMS_BY_CONFED[confed].forEach((code: string) => {
        out.push({ code, name: COUNTRY_NAMES[code] ?? code, confed: String(confed) });
      });
    });
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }, []);

  const handleSelectClub = (nextId: string) => {
    setClubId(nextId);
    const c = currentState.clubs[nextId];
    if (c) setClubBudgetM(Math.max(5, Math.round(c.budget / 1_000_000)));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = coachName.trim() || 'Alex Mercer';
    const userNationalTeamId = careerMode === 'club' ? undefined : `nt_${nationCode}`;
    const fresh = createInitialGameState(clubId, cleanName, {
      careerMode,
      userNationalTeamId,
      userCoachAge: coachAge,
      userCoachNationality: coachNationality,
      userCoachStyle: coachStyle,
      userCoachFormation: coachFormation,
      userCoachStats: {
        coaching: coachingStat,
        tactics: tacticsStat,
        manManagement: manMgmtStat,
        youthDev: youthDevStat,
      },
      userPersonalFundsUsd: Math.min(1000, Math.max(0, personalFundsM)) * 1_000_000,
      userClubBudgetUsd: Math.max(0, clubBudgetM) * 1_000_000,
      lockEditorOnSeasonStart: true,
    });
    const modeLabel =
      careerMode === 'nationalTeam'
        ? `${COUNTRY_NAMES[nationCode] ?? nationCode} National Team`
        : careerMode === 'dual'
        ? `${fresh.clubs[clubId].shortName} + ${COUNTRY_NAMES[nationCode] ?? nationCode}`
        : fresh.clubs[clubId].name;
    onStartCareer(fresh, `New 2026/27 career launched as ${cleanName} (${modeLabel})!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-emerald-500" />
            <div>
              <h2 className="text-base font-bold">Start New Career &amp; Manager Creator (2026/27)</h2>
              <p className="text-[11px] text-slate-500">
                Customize your manager profile, finances, tactics, and starting club or national team.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="p-5 space-y-4 text-xs overflow-y-auto">
          {/* Career Role Choice */}
          <div className="space-y-1.5">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Manager Role</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'club', label: 'Club Manager', icon: Shield, desc: 'Domestic & European cups' },
                { id: 'nationalTeam', label: 'National Team', icon: Flag, desc: 'World Cup & Call-Ups' },
                { id: 'dual', label: 'Club + Country', icon: Sparkles, desc: 'Coach both simultaneously' },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = careerMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCareerMode(opt.id as 'club' | 'nationalTeam' | 'dual')}
                    className={`rounded-xl border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <Icon className="h-4 w-4 mb-1" />
                    <div className="font-bold">{opt.label}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Manager Identity & Finances */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/50 dark:bg-slate-900/40">
            <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
              <UserCheck className="h-4 w-4 text-emerald-500" />
              Manager Profile, Attributes &amp; Wealth
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Manager Name</span>
                <input
                  type="text"
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                  required
                  placeholder="e.g., Alex Mercer"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-medium"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Age</span>
                <input
                  type="number"
                  min={26}
                  max={72}
                  value={coachAge}
                  onChange={(e) => setCoachAge(Math.max(26, Math.min(72, Number(e.target.value))))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <img src={getFlagDataUri(coachNationality)} alt={coachNationality} className="h-3 w-4 rounded-[1px]" />
                  Nationality
                </span>
                <select
                  value={coachNationality}
                  onChange={(e) => setCoachNationality(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                >
                  {countries.map(([code, cname]) => (
                    <option key={code} value={code}>{cname}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Tactical Philosophy</span>
                <select
                  value={coachStyle}
                  onChange={(e) => setCoachStyle(e.target.value as Coach['tacticalStyle'])}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                >
                  {COACH_STYLES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Preferred Formation</span>
                <select
                  value={coachFormation}
                  onChange={(e) => setCoachFormation(e.target.value as FormationId)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 font-mono"
                >
                  {FORMATION_LIST.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </label>
            </div>

            {/* 4 Manager Rating Sliders */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              {([
                ['Coaching', coachingStat, setCoachingStat],
                ['Tactics', tacticsStat, setTacticsStat],
                ['Man Mgmt', manMgmtStat, setManMgmtStat],
                ['Youth Dev', youthDevStat, setYouthDevStat],
              ] as const).map(([label, val, setter]) => (
                <label key={label} className="space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span className="text-slate-600 dark:text-slate-300">{label}</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">{val}</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={99}
                    value={val}
                    onChange={(e) => setter(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </label>
              ))}
            </div>

            {/* Personal Wealth & Club Starting Budget */}
            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <label className="space-y-1.5">
                <div className="flex justify-between font-semibold">
                  <span className="text-slate-600 dark:text-slate-300">Personal Funds (Up to $1 Billion)</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                    {personalFundsM >= 1000 ? '$1.00B ($1,000M)' : `$${personalFundsM}M`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  step={10}
                  value={Math.min(1000, Math.max(0, personalFundsM))}
                  onChange={(e) => setPersonalFundsM(Math.min(1000, Math.max(0, Number(e.target.value))))}
                  className="w-full accent-amber-500"
                />
                <input
                  type="number"
                  min={0}
                  max={1000}
                  step={10}
                  value={personalFundsM}
                  onChange={(e) => setPersonalFundsM(Math.min(1000, Math.max(0, Number(e.target.value))))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                />
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {([
                    [100, '$100M'],
                    [250, '$250M'],
                    [500, '$500M'],
                    [750, '$750M'],
                    [1000, '$1B Max'],
                  ] as const).map(([amt, lbl]) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setPersonalFundsM(amt)}
                      className={`rounded px-2 py-0.5 text-[10px] font-mono font-bold transition-colors ${
                        personalFundsM === amt
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-amber-500/20'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-slate-500 block">Up to $1,000,000,000 ($1B) to buy clubs &amp; become Club Owner.</span>
              </label>

              <label className="space-y-1">
                <div className="flex justify-between font-semibold">
                  <span className="text-slate-600 dark:text-slate-300">Starting Club Budget ($M)</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">${clubBudgetM}M</span>
                </div>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  step={5}
                  value={clubBudgetM}
                  onChange={(e) => setClubBudgetM(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                />
                <span className="text-[10px] text-slate-500">Transfer &amp; academy budget for your starting club.</span>
              </label>
            </div>
          </div>

          {/* National Team Selector */}
          {(careerMode === 'nationalTeam' || careerMode === 'dual') && (
            <label className="block space-y-1.5">
              <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <img src={getFlagDataUri(nationCode)} alt={nationCode} className="h-3 w-4 rounded-[1px]" />
                Select National Team
              </span>
              <select
                value={nationCode}
                onChange={(e) => setNationCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
              >
                {nationalOptions.map((n) => (
                  <option key={n.code} value={n.code}>
                    {n.name} ({n.confed})
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Club Selector */}
          <label className="block space-y-1.5">
            <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              {currentState.clubs[clubId] && (
                <img src={getCrestDataUri(currentState.clubs[clubId])} alt={clubId} className="h-4 w-4 object-contain" />
              )}
              {careerMode === 'nationalTeam' ? 'Home Scouting Base Club (Secondary)' : 'Select Starting Club'}
            </span>
            <select
              value={clubId}
              onChange={(e) => handleSelectClub(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
            >
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.countryCode} · Rep {c.reputation})
                </option>
              ))}
            </select>
          </label>

          {/* Mandatory Season-Start Permanent Editor Closure Notice */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/8 p-3.5">
            <Lock className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-amber-800 dark:text-amber-300">
                In-Game Editor Closes Totally Once Season Starts
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Pre-season (2026-08-01) lets you edit ratings, budgets, and custom players. Once the 2026/27 season begins, the in-game editor closes permanently for this save.
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-5 py-2 font-semibold text-white transition-colors"
            >
              Launch Career
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
