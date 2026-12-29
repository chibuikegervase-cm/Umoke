import { useMemo, useState } from 'react';
import { Lock, Sparkles, UserPlus } from 'lucide-react';
import type {
  AvatarAppearance,
  BeadStyle,
  FacialHair,
  GameState,
  HairStyle,
  PlayerAttributes,
  PlayerPersonality,
  Position,
} from '../types/game';
type AvatarAccessory = AvatarAppearance['accessories'][number];
import { COUNTRY_NAMES, getFlagDataUri } from '../assets/offline/flags';
import { getCrestDataUri } from '../assets/offline/crests';
import { AvatarPreview } from './AvatarPreview';
import { formatMoney } from '../engine/currency';
import { calcPlayerValue as calcValEngine } from '../data/worldSeed';
import { CreateCustomPlayerInput, isEditorLocked } from '../engine/simulation';

interface CreatePlayerViewProps {
  state: GameState;
  onCreatePlayer: (input: CreateCustomPlayerInput) => void;
  onOpenPlayer: (playerId: string) => void;
}

const HAIR_STYLES: HairStyle[] = [
  'shortCrop', 'buzz', 'fade', 'curly', 'afro', 'braids', 'dreads', 'ponytail', 'mohawk', 'slickBack', 'bald',
];
const BEAD_STYLES: BeadStyle[] = ['none', 'goldBeads', 'whiteBeads', 'clubColorBeads', 'mixedBeads'];
const FACIAL_HAIR: FacialHair[] = ['none', 'stubble', 'beard', 'goatee', 'mustache'];
const PERSONALITIES: PlayerPersonality[] = ['Ambitious', 'Loyal', 'TrophyHunter', 'ClubLegend', 'Mercenary', 'Rebellious'];
const ACCESSORIES: { id: AvatarAccessory; label: string }[] = [
  { id: 'headband', label: 'Headband' },
  { id: 'wristTape', label: 'Wrist Tape' },
  { id: 'captainArmband', label: 'Armband' },
  { id: 'tintedVisor', label: 'Tinted Visor' },
];
const SKIN_TONES = ['#f5d0b5', '#e5b58d', '#d2996c', '#a86b3e', '#7c4824', '#4a2912'];
const HAIR_COLORS = ['#111827', '#3b2414', '#6b4226', '#c28b37', '#b91c1c', '#e2e8f0'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildSuggestedStats(pos: Position, ovr: number): PlayerAttributes {
  const c = (n: number) => Math.max(35, Math.min(99, Math.round(n)));
  if (pos === 'GK') {
    return { pac: c(ovr - 24), sho: c(ovr - 30), pas: c(ovr - 8), def: c(ovr + 3), phy: c(ovr - 2), sta: c(ovr - 4) };
  }
  if (pos === 'DEF') {
    return { pac: c(ovr - 4), sho: c(ovr - 18), pas: c(ovr - 5), def: c(ovr + 4), phy: c(ovr + 2), sta: c(ovr + 1) };
  }
  if (pos === 'MID') {
    return { pac: c(ovr - 3), sho: c(ovr - 4), pas: c(ovr + 4), def: c(ovr - 10), phy: c(ovr - 5), sta: c(ovr + 3) };
  }
  return { pac: c(ovr + 3), sho: c(ovr + 4), pas: c(ovr - 4), def: c(ovr - 28), phy: c(ovr - 4), sta: c(ovr - 1) };
}

export function CreatePlayerView({ state, onCreatePlayer, onOpenPlayer }: CreatePlayerViewProps) {
  const editorLocked = isEditorLocked(state);
  const { currency, exchangeRates } = state.settings;

  const [name, setName] = useState('');
  const [nationality, setNationality] = useState('GB-ENG');
  const [pos, setPos] = useState<Position>('FWD');
  const [age, setAge] = useState(19);
  const [birthMonth, setBirthMonth] = useState(3);
  const [birthDay, setBirthDay] = useState(14);
  const [squadNumber, setSquadNumber] = useState(29);
  const [ovr, setOvr] = useState(78);
  const [potentialOvr, setPotentialOvr] = useState(90);
  const [clubId, setClubId] = useState<string>(state.userClubId);
  const [isYouth, setIsYouth] = useState(false);
  const [personality, setPersonality] = useState<PlayerPersonality>('Ambitious');
  const [stats, setStats] = useState<PlayerAttributes>(() => buildSuggestedStats('FWD', 78));

  const [skinTone, setSkinTone] = useState(SKIN_TONES[2]);
  const [hairStyle, setHairStyle] = useState<HairStyle>('fade');
  const [hairColor, setHairColor] = useState(HAIR_COLORS[0]);
  const [beads, setBeads] = useState<BeadStyle>('none');
  const [facialHair, setFacialHair] = useState<FacialHair>('none');
  const [accessories, setAccessories] = useState<AvatarAccessory[]>([]);

  const countries = useMemo(
    () => Object.entries(COUNTRY_NAMES).sort((a, b) => a[1].localeCompare(b[1])),
    []
  );
  const clubs = useMemo(
    () => Object.values(state.clubs).sort((a, b) => a.name.localeCompare(b.name)),
    [state.clubs]
  );

  const selectedClub = clubId !== 'FREE' ? state.clubs[clubId] : undefined;
  const estValue = calcValEngine(ovr, age, pos, 1);

  const createdPlayers = useMemo(
    () =>
      Object.values(state.players)
        .filter((p) => p.id.startsWith('custom_p_'))
        .sort((a, b) => b.ovr - a.ovr),
    [state.players]
  );

  const handleOvrOrPosChange = (nextPos: Position, nextOvr: number) => {
    setPos(nextPos);
    setOvr(nextOvr);
    if (potentialOvr < nextOvr) setPotentialOvr(nextOvr);
    setStats(buildSuggestedStats(nextPos, nextOvr));
  };

  const toggleAcc = (acc: AvatarAccessory) => {
    setAccessories((prev) => (prev.includes(acc) ? prev.filter((a) => a !== acc) : [...prev, acc]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editorLocked) return;
    const birthMonthDay = `${String(birthMonth).padStart(2, '0')}-${String(birthDay).padStart(2, '0')}`;
    onCreatePlayer({
      name,
      nationality,
      pos,
      age,
      birthMonthDay,
      squadNumber,
      ovr,
      potentialOvr: Math.max(ovr, potentialOvr),
      clubId: clubId === 'FREE' ? null : clubId,
      isYouth: clubId !== 'FREE' && age <= 21 && isYouth,
      personality,
      stats,
      avatar: { skinTone, facePreset: 1, hairStyle, hairColor, beads, facialHair, accessories },
    });
    setName('');
  };

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight">Player Creation Studio</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create custom players with real country flags, club assignment, birthday, ratings, and 3D avatar styling.
            </p>
          </div>
        </div>
        {editorLocked && (
          <span className="flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <Lock className="h-3.5 w-3.5" /> Locked (Season Started)
          </span>
        )}
      </div>

      {editorLocked ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-8 text-center space-y-2">
          <Lock className="h-7 w-7 text-amber-500 mx-auto" />
          <div className="text-sm font-bold text-amber-800 dark:text-amber-200">
            In-Game Editor &amp; Player Studio Closed Permanently for This Save
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            The season has started, so the in-game editor and custom player creator are closed permanently for this career save. Start a New Career Save to customize pre-season players.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-5">
          {/* Live Preview Card */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 flex flex-col items-center text-center space-y-3">
              <AvatarPreview
                avatar={{ skinTone, facePreset: 1, hairStyle, hairColor, beads, facialHair, accessories }}
                jerseyColor={selectedClub?.primaryColor ?? '#059669'}
                secondaryColor={selectedClub?.secondaryColor ?? '#0f172a'}
                size={112}
              />

              <div className="space-y-1">
                <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
                  <img src={getFlagDataUri(nationality)} alt={nationality} className="h-3.5 w-5 rounded-[2px]" />
                  <span>{COUNTRY_NAMES[nationality] ?? nationality}</span>
                  <span>·</span>
                  <span>{pos}</span>
                  <span>·</span>
                  <span className="tabular-nums">#{squadNumber}</span>
                </div>
                <div className="text-lg font-bold">{name.trim() || 'New Player'}</div>
                <div className="text-xs text-slate-500 tabular-nums">
                  Age {age} · B-day {MONTHS[birthMonth - 1]} {birthDay}
                </div>
              </div>

              <div className="w-full grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
                <div className="rounded-lg bg-slate-100 dark:bg-slate-800 p-2">
                  <div className="text-[10px] text-slate-500">OVR</div>
                  <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">{ovr}</div>
                </div>
                <div className="rounded-lg bg-slate-100 dark:bg-slate-800 p-2">
                  <div className="text-[10px] text-slate-500">POT</div>
                  <div className="text-base font-bold text-sky-600 dark:text-sky-400">{Math.max(ovr, potentialOvr)}</div>
                </div>
                <div className="rounded-lg bg-slate-100 dark:bg-slate-800 p-2">
                  <div className="text-[10px] text-slate-500">VALUE</div>
                  <div className="text-xs font-bold mt-1">{formatMoney(estValue, currency, exchangeRates)}</div>
                </div>
              </div>

              {selectedClub ? (
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <img src={getCrestDataUri(selectedClub)} alt={selectedClub.name} className="h-5 w-5 object-contain" />
                  <span>{selectedClub.name}{isYouth && age <= 21 ? ' (Academy)' : ''}</span>
                </div>
              ) : (
                <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">Free Agent</div>
              )}

              <button
                type="submit"
                disabled={name.trim().length < 2}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 py-2.5 text-xs font-semibold text-white transition-colors"
              >
                <UserPlus className="h-4 w-4" />
                Create &amp; Add Player
              </button>
            </div>

            {createdPlayers.length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Created Players ({createdPlayers.length})
                </h3>
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {createdPlayers.map((cp) => (
                    <button
                      type="button"
                      key={cp.id}
                      onClick={() => onOpenPlayer(cp.id)}
                      className="w-full flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <span className="font-semibold truncate">{cp.name}</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                        {cp.ovr} OVR · {cp.pos}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Form Fields */}
          <div className="lg:col-span-8 space-y-5">
            {/* Identity & Club */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-4">
              <h3 className="text-sm font-bold">Identity, Birthday &amp; Club</h3>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold">Player Full Name</span>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Mateo Silva or Chidi Okafor"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold">Nationality</span>
                  <select
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                  >
                    {countries.map(([code, cname]) => (
                      <option key={code} value={code}>{cname}</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold">Assign to Club</span>
                  <select
                    value={clubId}
                    onChange={(e) => setClubId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                  >
                    <option value="FREE">Free Agent (Unattached)</option>
                    {clubs.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.countryCode})</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold">Position</span>
                  <select
                    value={pos}
                    onChange={(e) => handleOvrOrPosChange(e.target.value as Position, ovr)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                  >
                    {(['GK', 'DEF', 'MID', 'FWD'] as Position[]).map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="font-semibold">Age</span>
                    <input
                      type="number"
                      min={15}
                      max={40}
                      value={age}
                      onChange={(e) => setAge(Math.max(15, Math.min(40, Number(e.target.value))))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold">Kit #</span>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={squadNumber}
                      onChange={(e) => setSquadNumber(Math.max(1, Math.min(99, Number(e.target.value))))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-mono"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="font-semibold">Birth Month</span>
                    <select
                      value={birthMonth}
                      onChange={(e) => setBirthMonth(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                    >
                      {MONTHS.map((m, idx) => (
                        <option key={m} value={idx + 1}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold">Birth Day</span>
                    <select
                      value={Math.min(birthDay, birthMonth === 2 ? 28 : [4, 6, 9, 11].includes(birthMonth) ? 30 : 31)}
                      onChange={(e) => setBirthDay(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-mono"
                    >
                      {Array.from(
                        { length: birthMonth === 2 ? 28 : [4, 6, 9, 11].includes(birthMonth) ? 30 : 31 },
                        (_, i) => i + 1
                      ).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="space-y-1">
                  <span className="font-semibold">Personality</span>
                  <select
                    value={personality}
                    onChange={(e) => setPersonality(e.target.value as PlayerPersonality)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                  >
                    {PERSONALITIES.map((per) => (
                      <option key={per} value={per}>{per}</option>
                    ))}
                  </select>
                </label>

                {clubId !== 'FREE' && age <= 21 && (
                  <label className="sm:col-span-2 flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2">
                    <span className="font-semibold">Register in Youth Academy (U-19)</span>
                    <input
                      type="checkbox"
                      checked={isYouth}
                      onChange={(e) => setIsYouth(e.target.checked)}
                      className="h-4 w-4 accent-emerald-500"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Ratings & Attributes */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold">Ratings &amp; Attributes</h3>
                <button
                  type="button"
                  onClick={() => setStats(buildSuggestedStats(pos, ovr))}
                  className="flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Sparkles className="h-3 w-3 text-emerald-500" /> Auto-Fill from OVR
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <label className="space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>Overall Rating (OVR)</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">{ovr}</span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={99}
                    value={ovr}
                    onChange={(e) => handleOvrOrPosChange(pos, Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>Potential (POT)</span>
                    <span className="font-mono text-sky-600 dark:text-sky-400 tabular-nums">{Math.max(ovr, potentialOvr)}</span>
                  </div>
                  <input
                    type="range"
                    min={ovr}
                    max={99}
                    value={Math.max(ovr, potentialOvr)}
                    onChange={(e) => setPotentialOvr(Number(e.target.value))}
                    className="w-full accent-sky-500"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-xs">
                {([
                  ['pac', 'PAC'],
                  ['sho', 'SHO'],
                  ['pas', 'PAS'],
                  ['def', 'DEF'],
                  ['phy', 'PHY'],
                  ['sta', 'STA'],
                ] as [keyof PlayerAttributes, string][]).map(([key, label]) => (
                  <label key={key} className="space-y-1">
                    <span className="font-mono font-semibold text-slate-500">{label}</span>
                    <input
                      type="number"
                      min={30}
                      max={99}
                      value={stats[key]}
                      onChange={(e) =>
                        setStats((prev) => ({
                          ...prev,
                          [key]: Math.max(30, Math.min(99, Number(e.target.value))),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-mono text-center"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* 3D Appearance */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-4 text-xs">
              <h3 className="text-sm font-bold">3D Avatar Appearance</h3>
              <div className="grid sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold">Hairstyle</span>
                  <select
                    value={hairStyle}
                    onChange={(e) => setHairStyle(e.target.value as HairStyle)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                  >
                    {HAIR_STYLES.map((h) => <option key={h} value={h}>{h}</option>)}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold">Hair Beads</span>
                  <select
                    value={beads}
                    onChange={(e) => setBeads(e.target.value as BeadStyle)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                  >
                    {BEAD_STYLES.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold">Facial Hair</span>
                  <select
                    value={facialHair}
                    onChange={(e) => setFacialHair(e.target.value as FacialHair)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                  >
                    {FACIAL_HAIR.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div className="space-y-1.5">
                  <div className="font-semibold">Skin Tone</div>
                  <div className="flex items-center gap-1.5">
                    {SKIN_TONES.map((tone) => (
                      <button
                        type="button"
                        key={tone}
                        onClick={() => setSkinTone(tone)}
                        aria-label={`Skin tone ${tone}`}
                        className={`h-6 w-6 rounded-full border-2 ${skinTone === tone ? 'border-emerald-500 scale-110' : 'border-slate-300 dark:border-slate-700'}`}
                        style={{ backgroundColor: tone }}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-semibold">Hair Color</div>
                  <div className="flex items-center gap-1.5">
                    {HAIR_COLORS.map((col) => (
                      <button
                        type="button"
                        key={col}
                        onClick={() => setHairColor(col)}
                        aria-label={`Hair color ${col}`}
                        className={`h-6 w-6 rounded-full border-2 ${hairColor === col ? 'border-emerald-500 scale-110' : 'border-slate-300 dark:border-slate-700'}`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold">Accessories</div>
                <div className="flex flex-wrap gap-2">
                  {ACCESSORIES.map((acc) => {
                    const active = accessories.includes(acc.id);
                    return (
                      <button
                        type="button"
                        key={acc.id}
                        onClick={() => toggleAcc(acc.id)}
                        className={`px-3 py-1 rounded-lg border font-semibold transition-colors ${
                          active
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {acc.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
