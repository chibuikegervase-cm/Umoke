import type { GameState, SaveSlotMeta } from '../types/game';

const DB_NAME = 'pitchcrown_offline_db';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const STORE_META = 'meta';
export const AUTOSAVE_KEY = 'autosave';
export const SAVE_SLOT_IDS = ['slot_1', 'slot_2', 'slot_3', 'slot_4', 'slot_5', 'slot_6'] as const;

export function getSlotDisplayLabel(slotId: string): string {
  if (slotId === AUTOSAVE_KEY) return 'Auto-Save';
  const m = slotId.match(/^slot_(\d+)$/);
  if (m) return `Save Slot ${m[1]}`;
  if (/^\d+$/.test(slotId)) return `Save Slot ${slotId}`;
  return `Save ${slotId}`;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SAVES)) db.createObjectStore(STORE_SAVES);
      if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveGameState(state: GameState, slotId: string = AUTOSAVE_KEY, label?: string): Promise<SaveSlotMeta> {
  const serialized = JSON.stringify(state);
  const club = state.clubs[state.userClubId];
  const meta: SaveSlotMeta = {
    slotId,
    label: label ?? getSlotDisplayLabel(slotId),
    clubName: club?.name ?? 'Unknown Club',
    clubId: club?.id,
    coachName: state.userCoachName,
    trophiesCount: club?.trophies?.length ?? 0,
    isRetired: Boolean(state.isUserRetired),
    careerMode: state.careerMode ?? 'club',
    seasonLabel: state.settings.seasonLabel,
    currentDate: state.settings.currentDate,
    savedAt: new Date().toISOString(),
    sizeBytes: serialized.length,
  };

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_SAVES, STORE_META], 'readwrite');
      tx.objectStore(STORE_SAVES).put(serialized, slotId);
      tx.objectStore(STORE_META).put(meta, slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      localStorage.setItem(`pc_save_${slotId}`, serialized);
      localStorage.setItem(`pc_meta_${slotId}`, JSON.stringify(meta));
    } catch {
      // Ignore quota errors gracefully
    }
  }
  return meta;
}

export async function loadGameState(slotId = AUTOSAVE_KEY): Promise<GameState | null> {
  try {
    const db = await openDB();
    const raw = await new Promise<string | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_SAVES).get(slotId);
      req.onsuccess = () => resolve(req.result as string | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (raw) return JSON.parse(raw) as GameState;
  } catch {
    try {
      const raw = localStorage.getItem(`pc_save_${slotId}`);
      if (raw) return JSON.parse(raw) as GameState;
    } catch {
      return null;
    }
  }
  return null;
}

export async function listSaveSlots(): Promise<SaveSlotMeta[]> {
  try {
    const db = await openDB();
    const items = await new Promise<SaveSlotMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).getAll();
      req.onsuccess = () => resolve((req.result as SaveSlotMeta[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch {
    const items: SaveSlotMeta[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('pc_meta_')) {
        try {
          items.push(JSON.parse(localStorage.getItem(k)!) as SaveSlotMeta);
        } catch {
          // skip
        }
      }
    }
    return items.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }
}

export async function deleteSaveSlot(slotId: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_SAVES, STORE_META], 'readwrite');
      tx.objectStore(STORE_SAVES).delete(slotId);
      tx.objectStore(STORE_META).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    localStorage.removeItem(`pc_save_${slotId}`);
    localStorage.removeItem(`pc_meta_${slotId}`);
  }
}

export function exportSaveToJson(state: GameState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const clubShort = state.clubs[state.userClubId]?.shortName ?? 'save';
  a.download = `pitchcrown_${clubShort}_${state.settings.seasonLabel.replace('/', '-')}_${state.settings.currentDate}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
