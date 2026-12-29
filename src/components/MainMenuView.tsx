import { useEffect, useState } from 'react';
import {
  ArrowRight,
  FolderOpen,
  HardDrive,
  Play,
  Plus,
  Save,
  Shield,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import type { GameState, SaveSlotMeta } from '../types/game';
import {
  AUTOSAVE_KEY,
  deleteSaveSlot,
  listSaveSlots,
  loadGameState,
  SAVE_SLOT_IDS,
  saveGameState,
} from '../engine/storage';
import { sanitizeGameState } from '../engine/simulation';

interface MainMenuViewProps {
  currentState?: GameState | null;
  activeSlotId?: string | null;
  onResumeCurrent?: () => void;
  onLoadSave: (state: GameState, slotId: string) => void;
  onStartNewCareer: (targetSlotId: string) => void;
  onNotify?: (msg: string) => void;
}

export function MainMenuView({
  currentState,
  activeSlotId,
  onResumeCurrent,
  onLoadSave,
  onStartNewCareer,
  onNotify,
}: MainMenuViewProps) {
  const [slots, setSlots] = useState<SaveSlotMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const list = await listSaveSlots();
      setSlots(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const byId = new Map<string, SaveSlotMeta>();
  for (const s of slots) {
    byId.set(s.slotId, s);
  }
  const autoSave = byId.get(AUTOSAVE_KEY);

  const handleLoad = async (slotId: string) => {
    setBusySlot(slotId);
    setErrorMsg(null);
    try {
      const raw = await loadGameState(slotId);
      if (!raw) {
        setErrorMsg(`No saved career found in ${slotId}.`);
        return;
      }
      const clean = sanitizeGameState(raw);
      onLoadSave(clean, slotId);
    } catch {
      setErrorMsg(`Failed to load save slot ${slotId}. File may be corrupted.`);
    } finally {
      setBusySlot(null);
    }
  };

  const handleSaveCurrentToSlot = async (slotId: string, index: number) => {
    if (!currentState) return;
    setBusySlot(slotId);
    setErrorMsg(null);
    try {
      await saveGameState(currentState, slotId, `Save Slot ${index + 1}`);
      await refresh();
      onNotify?.(`Saved current career to Slot ${index + 1}.`);
    } catch {
      setErrorMsg(`Could not write to Save Slot ${index + 1}.`);
    } finally {
      setBusySlot(null);
    }
  };

  const handleDelete = async (slotId: string, label: string) => {
    setBusySlot(slotId);
    try {
      await deleteSaveSlot(slotId);
      await refresh();
      onNotify?.(`Deleted ${label}.`);
    } finally {
      setBusySlot(null);
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const text = await file.text();
      const parsed = sanitizeGameState(JSON.parse(text) as GameState);
      const firstEmpty = SAVE_SLOT_IDS.find((id) => !byId.has(id)) ?? SAVE_SLOT_IDS[0];
      await saveGameState(parsed, firstEmpty);
      await refresh();
      onLoadSave(parsed, firstEmpty);
      onNotify?.(`Imported ${file.name} into ${firstEmpty.replace('_', ' ')}.`);
    } catch {
      setErrorMsg(`Could not import ${file.name}. Make sure it is a valid PitchCrown .json save.`);
    } finally {
      e.target.value = '';
    }
  };

  const isLightBlue = currentState?.settings.theme === 'lightBlue';

  return (
    <div
      className={`min-h-screen text-slate-900 dark:text-slate-100 p-4 sm:p-8 flex flex-col ${
        isLightBlue ? 'bg-[#e6f2ff]' : 'bg-[#fdf2f2] dark:bg-[#160b0e]'
      }`}
    >
      <div className="max-w-6xl w-full mx-auto space-y-6 my-auto">
        {/* Header / Brand */}
        <div
          className={`rounded-2xl border bg-white/95 dark:bg-[#1f1015] p-6 sm:p-8 shadow-sm ${
            isLightBlue ? 'border-sky-200' : 'border-rose-200 dark:border-rose-900/50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="h-12 w-12 rounded-xl bg-rose-600 flex items-center justify-center shadow-sm">
                <Trophy className="h-6 w-6 text-white" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-rose-600 dark:text-rose-400">
                  PitchCrown Offline Career Hub
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  Main Menu &amp; 6 Save Slots
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  Choose any saved career below to continue, start fresh in an empty slot, or import a portable .json save.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentState && onResumeCurrent && (
                <button
                  onClick={onResumeCurrent}
                  className="flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors"
                >
                  <ArrowRight className="h-4 w-4" />
                  Resume {currentState.clubs[currentState.userClubId]?.shortName ?? 'Career'}
                </button>
              )}
              {autoSave && (
                <button
                  onClick={() => handleLoad(AUTOSAVE_KEY)}
                  disabled={busySlot === AUTOSAVE_KEY}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 px-4 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 transition-colors"
                >
                  <Play className="h-3.5 w-3.5" />
                  Continue Autosave ({autoSave.clubName})
                </button>
              )}
              <label className="flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 px-4 py-2.5 text-xs font-semibold cursor-pointer transition-colors">
                <Upload className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                Import .json
                <input type="file" accept=".json,application/json" className="hidden" onChange={handleImportJson} />
              </label>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}
        </div>

        {/* 6 Save Slots Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SAVE_SLOT_IDS.map((slotId, index) => {
            const meta = byId.get(slotId);
            const isActive = activeSlotId === slotId;
            const isBusy = busySlot === slotId;

            return (
              <div
                key={slotId}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all shadow-sm ${
                  isActive
                    ? 'border-rose-500 bg-white dark:bg-[#241117] ring-1 ring-rose-500/30'
                    : meta
                    ? 'border-rose-200 dark:border-rose-900/50 bg-white/95 dark:bg-[#1f1015] hover:border-rose-400 dark:hover:border-rose-700'
                    : 'border-dashed border-rose-300 dark:border-rose-900/60 bg-rose-50/70 dark:bg-[#1a0d11]/70'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      Slot {index + 1} {isActive ? '· Active' : ''}
                    </span>
                    {meta ? (
                      <span className="flex items-center gap-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        <HardDrive className="h-3 w-3" />
                        {(meta.sizeBytes / 1024).toFixed(0)} KB
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-400">Empty</span>
                    )}
                  </div>

                  {meta ? (
                    <>
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center shrink-0">
                          <Shield className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-base truncate">{meta.clubName}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                            {meta.coachName ? `Coach: ${meta.coachName}` : meta.label}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-rose-100 dark:border-rose-900/40 text-xs">
                        <div>
                          <div className="text-[10px] uppercase text-slate-500">Season</div>
                          <div className="font-mono font-bold">{meta.seasonLabel}</div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase text-slate-500">Date</div>
                          <div className="font-mono font-semibold text-[11px]">{meta.currentDate}</div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase text-slate-500">Trophies</div>
                          <div className="font-mono font-bold text-amber-600 dark:text-amber-400">
                            {meta.trophiesCount ?? 0}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                        <span className="capitalize">{meta.careerMode ?? 'club'} mode</span>
                        {meta.isRetired && <span className="font-bold text-amber-600 dark:text-amber-400">· Retired Spectator</span>}
                        <span>· Saved {new Date(meta.savedAt).toLocaleDateString()}</span>
                      </div>
                    </>
                  ) : (
                    <div className="py-5 text-center space-y-1">
                      <FolderOpen className="h-7 w-7 text-rose-300 dark:text-rose-800 mx-auto" />
                      <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">Empty Save Slot</div>
                      <div className="text-[11px] text-slate-400">Start a new 2026/27 career or save your active game here.</div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-rose-100 dark:border-rose-900/40">
                  {meta ? (
                    <>
                      <button
                        disabled={isBusy}
                        onClick={() => handleLoad(slotId)}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3 py-2 text-xs font-bold text-white transition-colors"
                      >
                        <Play className="h-3.5 w-3.5" /> {isBusy ? 'Loading...' : 'Load & Play'}
                      </button>
                      {currentState && (
                        <button
                          disabled={isBusy}
                          onClick={() => handleSaveCurrentToSlot(slotId, index)}
                          className="rounded-lg border border-rose-300 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/40 px-2.5 py-2 text-xs font-semibold"
                          title="Overwrite this slot with current career"
                        >
                          <Save className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        disabled={isBusy}
                        onClick={() => handleDelete(slotId, `Save Slot ${index + 1}`)}
                        className="rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 px-2.5 py-2 text-xs"
                        title="Delete save slot"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        disabled={isBusy}
                        onClick={() => onStartNewCareer(slotId)}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 px-3 py-2 text-xs font-bold text-white transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" /> New Career
                      </button>
                      {currentState && (
                        <button
                          disabled={isBusy}
                          onClick={() => handleSaveCurrentToSlot(slotId, index)}
                          className="flex items-center justify-center gap-1 rounded-lg border border-rose-300 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/40 px-3 py-2 text-xs font-semibold"
                        >
                          <Save className="h-3.5 w-3.5" /> Save Here
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer note */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 px-1">
          <span>{loading ? 'Scanning offline browser storage...' : `${slots.length} stored save record(s) found offline (IndexedDB / localStorage)`}</span>
          <span>100% Offline · All 6 save slots stay locally on your device</span>
        </div>
      </div>
    </div>
  );
}
