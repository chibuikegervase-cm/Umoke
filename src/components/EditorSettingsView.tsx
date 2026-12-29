import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Database, Download, Image as ImageIcon, Lock, RotateCcw, Save, Trash2, Unlock, Upload } from 'lucide-react';
import type { BeadStyle, CurrencyCode, GameState, HairStyle, SaveSlotMeta, ThemeMode } from '../types/game';
import { deleteSaveSlot, exportSaveToJson, listSaveSlots, loadGameState, saveGameState } from '../engine/storage';
import { CURRENCY_META } from '../engine/currency';
import { getCrestDataUri } from '../assets/offline/crests';
import { getCompetitionLogoUri } from '../assets/offline/trophies';
import { hasSeasonStarted, isEditorLocked, sanitizeGameState } from '../engine/simulation';

interface EditorSettingsViewProps {
  state: GameState;
  initialEditPlayerId?: string;
  onUpdateState: (mutator: (draft: GameState) => void, msg?: string) => void;
  onReplaceState: (newState: GameState, msg?: string) => void;
  onUpdateClubLogo?: (clubId: string, dataUri?: string) => void;
  onUpdateCompLogo?: (compId: string, dataUri?: string) => void;
  onExportDatapack?: () => string;
  onImportDatapack?: (rawObj: unknown) => { ok: boolean; msg: string };
}

const HAIR_STYLES: HairStyle[] = ['shortCrop', 'buzz', 'afro', 'fade', 'braids', 'dreads', 'ponytail', 'mohawk', 'curly', 'slickBack', 'bald'];
const BEAD_STYLES: BeadStyle[] = ['none', 'goldBeads', 'whiteBeads', 'clubColorBeads', 'mixedBeads'];

export function EditorSettingsView({
  state,
  initialEditPlayerId,
  onUpdateState,
  onReplaceState,
  onUpdateClubLogo,
  onUpdateCompLogo,
  onExportDatapack,
  onImportDatapack,
}: EditorSettingsViewProps) {
  const [slots, setSlots] = useState<SaveSlotMeta[]>([]);
  const [importNotice, setImportNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [datapackNotice, setDatapackNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [logoTargetType, setLogoTargetType] = useState<'club' | 'competition'>('club');
  const [selectedLogoClubId, setSelectedLogoClubId] = useState<string>(state.userClubId);
  const [selectedLogoCompId, setSelectedLogoCompId] = useState<string>(state.competitions[0]?.id ?? 'comp_ucl');
  const [editPlayerId, setEditPlayerId] = useState<string>(
    initialEditPlayerId ?? state.clubs[state.userClubId].rosterIds[0] ?? ''
  );
  const userClub = state.clubs[state.userClubId];
  const editedPlayer = state.players[editPlayerId];
  const seasonStarted = hasSeasonStarted(state);
  const seasonLocked = Boolean(state.settings.editorPermanentlyClosed || seasonStarted);
  const editorLocked = isEditorLocked(state);

  useEffect(() => {
    if (initialEditPlayerId) setEditPlayerId(initialEditPlayerId);
  }, [initialEditPlayerId]);

  const refreshSlots = async () => {
    const list = await listSaveSlots();
    setSlots(list);
  };

  useEffect(() => {
    refreshSlots();
  }, []);

  const handleManualSave = async (slotId: string) => {
    await saveGameState(state, slotId, `Slot ${slotId}`);
    refreshSlots();
  };

  const handleLoadSlot = async (slotId: string) => {
    const loaded = await loadGameState(slotId);
    if (loaded) onReplaceState(sanitizeGameState(loaded), `Loaded ${slotId}.`);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as GameState;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !parsed.clubs ||
        !parsed.players ||
        !Array.isArray(parsed.leagues) ||
        !Array.isArray(parsed.competitions) ||
        !parsed.settings
      ) {
        setImportNotice({ ok: false, msg: 'Invalid PitchCrown file: missing clubs, players, leagues, or settings.' });
        return;
      }
      const sanitized = sanitizeGameState(parsed);
      onReplaceState(sanitized, `Imported in-game file (${file.name})!`);
      setImportNotice({ ok: true, msg: `Imported ${file.name} (${sanitized.settings.seasonLabel} · ${sanitized.settings.currentDate}).` });
    } catch {
      setImportNotice({ ok: false, msg: `Could not read ${file.name}. Ensure it is a valid PitchCrown .json export.` });
    } finally {
      input.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Core Preferences (Theme, 6 Currencies incl. NGN, Auto-Save ON/OFF, Audio) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-4">
        <h2 className="text-base font-bold">Game Settings (100% Offline)</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Theme</span>
            <select
              value={state.settings.theme}
              onChange={(e) => onUpdateState((d) => { d.settings.theme = e.target.value as ThemeMode; })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
            >
              <option value="cleanLight">Light Red (Rose)</option>
              <option value="lightBlue">Light Blue (Sky)</option>
              <option value="cleanDark">Clean Dark (Obsidian)</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Currency (6 Currencies)</span>
            <select
              value={state.settings.currency}
              onChange={(e) => onUpdateState((d) => { d.settings.currency = e.target.value as CurrencyCode; })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
            >
              {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((c) => (
                <option key={c} value={c}>
                  {c} — {CURRENCY_META[c].name} ({CURRENCY_META[c].symbol.trim()})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Youth Growth Multiplier ({state.settings.youthGrowthMultiplier}x)</span>
            <input
              type="range"
              min={1}
              max={6}
              step={0.5}
              value={state.settings.youthGrowthMultiplier}
              onChange={(e) => onUpdateState((d) => { d.settings.youthGrowthMultiplier = Number(e.target.value); })}
              className="w-full accent-emerald-500 mt-2"
            />
          </label>

          <label className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3">
            <span className="font-semibold">Auto-Save</span>
            <input
              type="checkbox"
              checked={state.settings.autoSaveEnabled}
              onChange={(e) => onUpdateState((d) => { d.settings.autoSaveEnabled = e.target.checked; })}
              className="h-4 w-4 accent-emerald-500"
            />
          </label>

          <label className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3">
            <span className="font-semibold">Anti-Sacking Protection</span>
            <input
              type="checkbox"
              checked={state.settings.antiSackingEnabled}
              onChange={(e) => onUpdateState((d) => { d.settings.antiSackingEnabled = e.target.checked; })}
              className="h-4 w-4 accent-emerald-500"
            />
          </label>

          <label className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3">
            <span className="font-semibold">Stadium &amp; UI Audio</span>
            <input
              type="checkbox"
              checked={state.settings.audioEnabled}
              onChange={(e) => onUpdateState((d) => { d.settings.audioEnabled = e.target.checked; })}
              className="h-4 w-4 accent-emerald-500"
            />
          </label>

          <div className="flex items-center justify-between rounded-lg border border-amber-500/40 bg-amber-500/8 p-3 sm:col-span-2 lg:col-span-3">
            <div className="pr-3">
              <div className="font-semibold flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                In-Game Editor Status ({seasonLocked ? 'Closed Permanently' : 'Pre-Season Only'})
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {seasonLocked
                  ? 'The season has started — the in-game editor and custom player creator are closed permanently for this entire save.'
                  : 'Pre-season open (2026-08-01). Once you advance past pre-season or play a match, editing closes totally for this save.'}
              </div>
            </div>
            <span className={`rounded-md border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 ${
              seasonLocked
                ? 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            }`}>
              {seasonLocked ? 'Permanently Closed' : 'Pre-Season Open'}
            </span>
          </div>
        </div>
      </div>

      {/* In-Game Editor (Pre-Season Only — Closed Totally Once Season Begins) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              {editorLocked ? <Lock className="h-4 w-4 text-amber-500" /> : <Unlock className="h-4 w-4 text-emerald-500" />}
              Full In-Game Editor
            </h2>
            <p className="text-xs text-slate-500">
              {editorLocked
                ? `Closed totally for this save — no club, owner, or player data can be edited once the season has started.`
                : "Pre-season window: edit club budgets, owners, academy levels, or any player's OVR, age, hairstyle, beads, and value before kickoff."}
            </p>
          </div>
          <span className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
            editorLocked
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
          }`}>
            {editorLocked ? 'Closed Permanently' : 'Unlocked · Pre-Season'}
          </span>
        </div>

        {editorLocked ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 px-4 py-6 text-center space-y-1.5">
            <Lock className="h-6 w-6 text-amber-500 mx-auto" />
            <div className="text-sm font-bold text-amber-800 dark:text-amber-200">
              Season Started — In-Game Editor Closed Totally for This Save
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              Once a season begins, the in-game editor locks permanently for this save across all current and future seasons. Start a New Career Save to customize pre-season ratings again.
            </p>
          </div>
        ) : (
        <>
        {/* Club Editor */}
        <div className="grid sm:grid-cols-3 gap-4 text-xs pb-4 border-b border-slate-200 dark:border-slate-800">
          <label className="space-y-1">
            <span className="font-semibold">Club Budget (USD)</span>
            <input
              type="number"
              value={userClub.budget}
              onChange={(e) => { if (!editorLocked) onUpdateState((d) => { d.clubs[d.userClubId].budget = Math.max(0, Number(e.target.value)); }); }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Club Owner Name</span>
            <input
              type="text"
              value={userClub.ownerName}
              onChange={(e) => onUpdateState((d) => { d.clubs[d.userClubId].ownerName = e.target.value; })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Academy Level (1–5)</span>
            <input
              type="number"
              min={1}
              max={5}
              value={userClub.youthAcademy.level}
              onChange={(e) => onUpdateState((d) => {
                const lv = Math.max(1, Math.min(5, Number(e.target.value))) as 1 | 2 | 3 | 4 | 5;
                d.clubs[d.userClubId].youthAcademy.level = lv;
                d.clubs[d.userClubId].youthAcademy.value = lv * 22_000_000;
              })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 font-mono"
            />
          </label>
        </div>

        {/* Player Editor */}
        <div className="space-y-3 text-xs">
          <label className="block space-y-1 max-w-sm">
            <span className="font-semibold">Select Player to Edit</span>
            <select
              value={editPlayerId}
              onChange={(e) => setEditPlayerId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
            >
              {editedPlayer && !userClub.rosterIds.includes(editedPlayer.id) && (
                <option value={editedPlayer.id}>
                  {editedPlayer.name} ({editedPlayer.ovr} OVR · {editedPlayer.pos} · {editedPlayer.clubId ? state.clubs[editedPlayer.clubId]?.shortName ?? 'Club' : 'Free'})
                </option>
              )}
              {userClub.rosterIds.map((id) => {
                const p = state.players[id];
                return p ? <option key={id} value={id}>{p.name} ({p.ovr} OVR · {p.pos})</option> : null;
              })}
            </select>
          </label>

          {editedPlayer && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <label className="space-y-1">
                <span>OVR</span>
                <input
                  type="number"
                  min={40}
                  max={99}
                  value={editedPlayer.ovr}
                  onChange={(e) => onUpdateState((d) => { d.players[editPlayerId].ovr = Math.max(40, Math.min(99, Number(e.target.value))); })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span>Age</span>
                <input
                  type="number"
                  min={15}
                  max={42}
                  value={editedPlayer.age}
                  onChange={(e) => onUpdateState((d) => { d.players[editPlayerId].age = Math.max(15, Math.min(42, Number(e.target.value))); })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span>Value (USD)</span>
                <input
                  type="number"
                  value={editedPlayer.value}
                  onChange={(e) => onUpdateState((d) => { d.players[editPlayerId].value = Math.max(0, Number(e.target.value)); })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span>Hairstyle</span>
                <select
                  value={editedPlayer.avatar.hairStyle}
                  onChange={(e) => onUpdateState((d) => { d.players[editPlayerId].avatar.hairStyle = e.target.value as HairStyle; })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5"
                >
                  {HAIR_STYLES.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span>Hair Beads</span>
                <select
                  value={editedPlayer.avatar.beads}
                  onChange={(e) => onUpdateState((d) => { d.players[editPlayerId].avatar.beads = e.target.value as BeadStyle; })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5"
                >
                  {BEAD_STYLES.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </label>
            </div>
          )}
        </div>
        </>
        )}
      </div>

      {/* Custom Logos & JSON Datapack Importer (100% Offline) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-sky-500" />
              Custom Club &amp; Competition Logos (100% Offline)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Import local PNG, JPG, WebP, or SVG logos stored as offline data URIs inside your save — zero internet needed.
            </p>
          </div>
          <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold">
            <button
              onClick={() => setLogoTargetType('club')}
              className={`px-3 py-1 rounded-md ${logoTargetType === 'club' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
            >
              Clubs
            </button>
            <button
              onClick={() => setLogoTargetType('competition')}
              className={`px-3 py-1 rounded-md ${logoTargetType === 'competition' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}
            >
              Competitions
            </button>
          </div>
        </div>

        {logoTargetType === 'club' ? (
          (() => {
            const clubList = Object.values(state.clubs).sort((a, b) => a.name.localeCompare(b.name));
            const activeLogoClub = state.clubs[selectedLogoClubId] ?? userClub;
            return (
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <img
                  src={getCrestDataUri(activeLogoClub)}
                  alt={activeLogoClub.name}
                  className="h-14 w-14 object-contain rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 bg-slate-50 dark:bg-slate-900"
                />
                <select
                  value={activeLogoClub.id}
                  onChange={(e) => setSelectedLogoClubId(e.target.value)}
                  className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                >
                  {clubList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.shortName}){c.customLogoDataUri ? ' · Custom Logo' : ''}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3.5 py-2 font-semibold text-white cursor-pointer whitespace-nowrap">
                  <Upload className="h-3.5 w-3.5" /> Import Club Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          if (onUpdateClubLogo) onUpdateClubLogo(activeLogoClub.id, reader.result);
                          else onUpdateState((d) => { if (d.clubs[activeLogoClub.id]) d.clubs[activeLogoClub.id].customLogoDataUri = reader.result as string; });
                          setDatapackNotice({ ok: true, msg: `Imported custom logo for ${activeLogoClub.name}.` });
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {activeLogoClub.customLogoDataUri && (
                  <button
                    onClick={() => {
                      if (onUpdateClubLogo) onUpdateClubLogo(activeLogoClub.id, undefined);
                      else onUpdateState((d) => { if (d.clubs[activeLogoClub.id]) d.clubs[activeLogoClub.id].customLogoDataUri = undefined; });
                    }}
                    className="flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset Crest
                  </button>
                )}
              </div>
            );
          })()
        ) : (
          (() => {
            const activeLogoComp = state.competitions.find((c) => c.id === selectedLogoCompId) ?? state.competitions[0];
            if (!activeLogoComp) return null;
            return (
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <img
                  src={getCompetitionLogoUri(activeLogoComp)}
                  alt={activeLogoComp.name}
                  className="h-14 w-14 object-contain rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 bg-slate-50 dark:bg-slate-900"
                />
                <select
                  value={activeLogoComp.id}
                  onChange={(e) => setSelectedLogoCompId(e.target.value)}
                  className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2"
                >
                  {state.competitions.map((comp) => (
                    <option key={comp.id} value={comp.id}>
                      {comp.name} ({comp.shortName}){comp.customLogoDataUri ? ' · Custom Logo' : ''}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3.5 py-2 font-semibold text-white cursor-pointer whitespace-nowrap">
                  <Upload className="h-3.5 w-3.5" /> Import Competition Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          if (onUpdateCompLogo) onUpdateCompLogo(activeLogoComp.id, reader.result);
                          else onUpdateState((d) => {
                            const target = d.competitions.find((c) => c.id === activeLogoComp.id);
                            if (target) target.customLogoDataUri = reader.result as string;
                          });
                          setDatapackNotice({ ok: true, msg: `Imported custom logo for ${activeLogoComp.name}.` });
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {activeLogoComp.customLogoDataUri && (
                  <button
                    onClick={() => {
                      if (onUpdateCompLogo) onUpdateCompLogo(activeLogoComp.id, undefined);
                      else onUpdateState((d) => {
                        const target = d.competitions.find((c) => c.id === activeLogoComp.id);
                        if (target) target.customLogoDataUri = undefined;
                      });
                    }}
                    className="flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset Logo
                  </button>
                )}
              </div>
            );
          })()
        )}

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Database className="h-4 w-4 text-emerald-500" />
              JSON Datapack &amp; Database Import / Export
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Export or apply modular JSON database packs (clubs, players, ratings, stadiums, competitions, logos, coaches).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onExportDatapack && (
              <button
                onClick={() => {
                  const json = onExportDatapack();
                  const blob = new Blob([json], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `pitchcrown-datapack-${state.settings.seasonLabel.replace('/', '-')}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  setDatapackNotice({ ok: true, msg: 'Exported JSON Datapack database file.' });
                }}
                className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" /> Export JSON Datapack
              </button>
            )}
            {onImportDatapack && (
              <label className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-3 py-1.5 text-xs font-semibold hover:bg-emerald-500/20 cursor-pointer">
                <Upload className="h-3.5 w-3.5" /> Import JSON Datapack
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const input = e.target;
                    const file = input.files?.[0];
                    if (!file) return;
                    try {
                      const raw = JSON.parse(await file.text());
                      const res = onImportDatapack(raw);
                      setDatapackNotice(res);
                    } catch {
                      setDatapackNotice({ ok: false, msg: `Failed to parse ${file.name} as JSON.` });
                    } finally {
                      input.value = '';
                    }
                  }}
                />
              </label>
            )}
          </div>
        </div>

        {datapackNotice && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
              datapackNotice.ok
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
            }`}
          >
            {datapackNotice.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
            <span>{datapackNotice.msg}</span>
          </div>
        )}
      </div>

      {/* Offline Saves & In-Game File Export/Import */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Offline Saves & In-Game File Import / Export</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Export your complete world save or edited datapack to a portable .json file and import it back anytime offline.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                exportSaveToJson(state);
                setImportNotice({ ok: true, msg: 'Exported PitchCrown in-game .json save file.' });
              }}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" /> Export In-Game File
            </button>
            <label className="flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 px-3 py-1.5 text-xs font-semibold hover:bg-sky-500/20 cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Import In-Game File
              <input type="file" accept=".json,application/json" onChange={handleImportJson} className="hidden" />
            </label>
          </div>
        </div>

        {importNotice && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
              importNotice.ok
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
            }`}
          >
            {importNotice.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
            <span>{importNotice.msg}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {['slot_1', 'slot_2', 'slot_3', 'slot_4', 'slot_5', 'slot_6'].map((s, idx) => (
            <button
              key={s}
              onClick={() => handleManualSave(s)}
              className="flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Save className="h-3.5 w-3.5" /> Save Slot {idx + 1}
            </button>
          ))}
        </div>

        {slots.length > 0 && (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {slots.map((sl) => (
              <div key={sl.slotId} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <div className="font-semibold">{sl.label} · {sl.clubName}</div>
                  <div className="text-slate-500 font-mono">
                    {sl.seasonLabel} · {sl.currentDate} · {(sl.sizeBytes / 1024).toFixed(0)} KB
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleLoadSlot(sl.slotId)} className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 hover:bg-slate-100 dark:hover:bg-slate-800">
                    Load
                  </button>
                  <button
                    onClick={async () => { await deleteSaveSlot(sl.slotId); refreshSlots(); }}
                    className="rounded border border-red-500/30 p-1 text-red-500 hover:bg-red-500/10"
                    aria-label="Delete save"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
