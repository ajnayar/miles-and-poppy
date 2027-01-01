/* ==========================================================================
   Central Reactive App Store (Demo Mode + Google Drive + Offline Cache)
   ========================================================================== */

import { createDemoData } from './demo-data.js';
import {
  cacheGet,
  cacheSet,
  listPinnedTravelDocuments,
  pinTravelDocument,
  unpinTravelDocument,
  wipeAllLocalData,
} from './storage.js';
import {
  deletePetFromDrive,
  downloadDriveBlob,
  hasActiveToken,
  loadFamilyHubFromDrive,
  refreshOrSignInWithGoogle,
  revokeGoogleSession,
  saveFamilyRosterToDrive,
  saveHouseholdMetaToDrive,
  savePetToDrive,
  uploadDocumentToDrive,
} from './drive.js';
import { uid } from './utils.js';

const SETTINGS_KEY = 'pawport_settings_v1';
const DEMO_STATE_KEY = 'pawport_demo_snapshot_v1';
const DRIVE_CACHE_KEY = 'pawport_drive_snapshot_v1';

const DEFAULT_SETTINGS = {
  weightUnit: 'lbs',
  currency: 'USD',
  dateFormat: 'DMY_MMM', // 'DMY_MMM' (dd/mmm/yyyy) | 'US' | 'EU' | 'ISO'
  theme: 'auto', // 'auto' | 'light' | 'dark'
  deviceOwner: '', // '' (Auto) | 'Ajay' | 'Meg' | 'Priya' | 'Binoy' | 'Zoya' | custom
  googleClientId: '',
  rootFolderName: 'Family-Pet-Hub',
};

function loadSavedSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, dateFormatMigrated: true };
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_SETTINGS, ...parsed };
    if (!parsed.dateFormatMigrated) {
      merged.dateFormat = 'DMY_MMM';
      merged.dateFormatMigrated = true;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    }
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS, dateFormatMigrated: true };
  }
}

export function sortPetsForDisplay(pets) {
  return [...(pets || [])].sort((a, b) => {
    const oa = typeof a.featuredOrder === 'number' ? a.featuredOrder : 1000;
    const ob = typeof b.featuredOrder === 'number' ? b.featuredOrder : 1000;
    if (oa !== ob) return oa - ob;
    const ca = a.createdAt || '';
    const cb = b.createdAt || '';
    if (ca && cb && ca !== cb) return ca.localeCompare(cb);
    return (a.name || '').localeCompare(b.name || '');
  });
}

/**
 * Determine which pet should be selected by default based on whose phone/account opens the app:
 * - Meg / Ajay -> Miles
 * - Priya / Binoy / Zoya -> Poppy
 */
export function resolveViewerPetPreference(user = null, deviceOwner = '') {
  const source = String(deviceOwner || `${user?.name || ''} ${user?.email || ''}`).toLowerCase();
  if (!source.trim()) return null;
  if (/\b(meg|meghan|ajay|ajnayar)\b/.test(source) || source.includes('ajnayar')) {
    return 'miles';
  }
  if (/\b(priya|binoy|zoya)\b/.test(source)) {
    return 'poppy';
  }
  return null;
}

/**
 * Order pets so the viewer's default pet appears FIRST (index 0) and receives the default selection box.
 */
export function sortPetsForViewer(pets, user = null, households = [], deviceOwner = '') {
  const base = sortPetsForDisplay(pets);
  if (base.length <= 1) return base;

  const prefPetSlug = resolveViewerPetPreference(user, deviceOwner);
  let targetIdx = -1;

  if (prefPetSlug) {
    targetIdx = base.findIndex((p) => (p.name || '').toLowerCase().includes(prefPetSlug));
  }

  if (targetIdx < 0 && (user?.name || deviceOwner)) {
    const needle = String(deviceOwner || user?.name || '').trim().toLowerCase();
    targetIdx = base.findIndex((p) =>
      (p.owners || []).some((o) => {
        const ol = String(o).toLowerCase();
        return ol === needle || (needle && (ol.includes(needle) || needle.includes(ol)));
      })
    );
  }

  if (targetIdx < 0 && Array.isArray(households) && households.length) {
    const editableIds = new Set(households.filter((h) => h.canEdit).map((h) => h.id));
    targetIdx = base.findIndex((p) => editableIds.has(p.householdId));
  }

  if (targetIdx <= 0) return base;
  return [base[targetIdx], ...base.slice(0, targetIdx), ...base.slice(targetIdx + 1)];
}

export const store = {
  /** @type {'auth' | 'demo' | 'drive'} */
  mode: 'auth',
  user: null,
  households: [],
  pets: [],
  familyMembers: [],
  rootFolderId: null,
  familyFileId: null,
  activePetId: null,
  activeView: 'overview', // overview | health | ask-vet | boarding | finance | reminders | passport | settings
  healthSubTab: 'vaccines', // vaccines | meds | visits
  vaccineCompletedSort: 'date', // date | type
  healthExpandedSections: {
    activeVaccs: true,
    completedVaccs: false,
    weightChart: true,
    visits: false,
    preventatives: true,
    meds: false,
  },
  navMenuOpen: false,
  financeYearFilter: String(new Date().getFullYear()), // YYYY | all
  financeExpandedCategory: null, // expanded category name or null
  pendingUberRide: (() => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('pawport_pending_uber_v1') : null;
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })(),
  recordsSection: 'all',
  passportSubTab: 'booklet', // booklet | travel | vault
  boardingSubTab: 'grooming', // grooming | readiness | directory | care
  remindersFilter: 'all', // all | pet id
  remindersExpandedGroups: {}, // { week?: boolean, month?: boolean, later?: boolean }
  settings: loadSavedSettings(),
  pinnedDocIds: new Set(),
  pinnedDocsList: [],
  isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  syncing: false,
  lastSyncedAt: null,
  lastSyncError: null,
  driveRootFound: true,
  demoRoleSim: 'owner', // 'owner' | 'sister' | 'sitter'
  listeners: new Set(),
};

export function subscribe(fn) {
  store.listeners.add(fn);
  return () => store.listeners.delete(fn);
}

export function notify() {
  for (const fn of store.listeners) {
    try {
      fn(store);
    } catch (err) {
      console.error('Subscriber error:', err);
    }
  }
}

export function applyTheme(theme = store.settings.theme) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme || 'auto');
  }
}

export function updateSettings(partial) {
  store.settings = { ...store.settings, ...partial };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(store.settings));
  } catch {
    // ignore
  }
  applyTheme(store.settings.theme);
  if ('deviceOwner' in partial && store.pets.length) {
    store.pets = sortPetsForViewer(store.pets, store.user, store.households, store.settings.deviceOwner);
    store.activePetId = store.pets[0]?.id || null;
  }
  notify();
}

export function setPendingUberRide(rideOrNull) {
  store.pendingUberRide = rideOrNull;
  try {
    if (typeof localStorage !== 'undefined') {
      if (rideOrNull) {
        localStorage.setItem('pawport_pending_uber_v1', JSON.stringify(rideOrNull));
      } else {
        localStorage.removeItem('pawport_pending_uber_v1');
      }
    }
  } catch {
    // ignore
  }
  notify();
}

export function getActivePet() {
  if (!store.pets.length) return null;
  return store.pets.find((p) => p.id === store.activePetId) || store.pets[0];
}

export function getHousehold(householdId) {
  return store.households.find((h) => h.id === householdId) || null;
}

export function canEditHousehold(householdId) {
  const hh = getHousehold(householdId);
  return Boolean(hh?.canEdit);
}

export function canEditPet(pet) {
  if (!pet) return false;
  return canEditHousehold(pet.householdId);
}

export function getEditableHouseholds() {
  return store.households.filter((h) => h.canEdit);
}

export function getAllOwnerNames() {
  const set = new Set(store.familyMembers || []);
  for (const pet of store.pets || []) {
    for (const o of pet.owners || []) {
      if (o) set.add(o);
    }
  }
  return Array.from(set);
}

export async function refreshPinnedDocs() {
  const docs = await listPinnedTravelDocuments();
  store.pinnedDocsList = docs;
  store.pinnedDocIds = new Set(docs.map((d) => d.docId));
  notify();
}

/**
 * Boot app: restore cached Demo or Drive offline snapshot if available.
 */
export async function bootStore() {
  applyTheme(store.settings.theme);
  await refreshPinnedDocs();

  const cachedDrive = await cacheGet(DRIVE_CACHE_KEY);
  if (cachedDrive && (cachedDrive.pets?.length || cachedDrive.households?.length)) {
    store.mode = 'drive';
    store.user = cachedDrive.user || { name: 'Family Member (Offline Cache)', email: '' };
    store.households = cachedDrive.households || [];
    store.pets = sortPetsForViewer(
      cachedDrive.pets || [],
      store.user,
      store.households,
      store.settings.deviceOwner
    );
    store.familyMembers = cachedDrive.familyMembers || [];
    store.rootFolderId = cachedDrive.rootFolderId || null;
    store.familyFileId = cachedDrive.familyFileId || null;
    store.lastSyncedAt = cachedDrive.syncedAt || null;
    store.activePetId = store.pets[0]?.id || null;
    notify();
    if (!store.isOffline && hasActiveToken()) {
      syncFromGoogleDrive(false).catch(() => {});
    }
    return;
  }

  notify();
}

/**
 * Enter Interactive Demo Mode (persisted in IndexedDB so edits survive reloads).
 */
export async function enterDemoMode(reset = false) {
  let snap = !reset ? await cacheGet(DEMO_STATE_KEY) : null;
  if (!snap || !snap.pets?.length) {
    snap = createDemoData();
    await cacheSet(DEMO_STATE_KEY, snap);
  }
  store.mode = 'demo';
  store.lastSyncError = null;
  store.demoRoleSim = 'owner';
  store.user = { name: 'Demo Mode', email: 'demo@example.com' };
  store.households = snap.households;
  store.familyMembers = snap.familyMembers || ['Owner 1', 'Owner 2', 'Family Member'];
  applyDemoRoleSim('owner');
  store.pets = sortPetsForViewer(snap.pets, store.user, store.households, store.settings.deviceOwner);
  store.activePetId = store.pets[0]?.id || null;
  store.activeView = 'overview';
  store.lastSyncedAt = new Date().toISOString();
  notify();
}

export function applyDemoRoleSim(role) {
  if (store.mode !== 'demo') return;
  store.demoRoleSim = role;
  store.households = store.households.map((hh) => {
    if (role === 'owner') return { ...hh, canEdit: hh.id === 'hh_ours' };
    if (role === 'sister') return { ...hh, canEdit: hh.id === 'hh_sister' };
    if (role === 'sitter') return { ...hh, canEdit: hh.id === 'hh_ours' || hh.id === 'hh_sister' };
    return hh;
  });
  notify();
}

/**
 * Sign into Google Drive and load all family household folders.
 */
export async function connectGoogleDrive(clientIdInput, rootFolderInput) {
  const clientId = (clientIdInput ?? store.settings.googleClientId).trim();
  const rootFolderName = (rootFolderInput ?? store.settings.rootFolderName).trim() || 'Family-Pet-Hub';
  updateSettings({ googleClientId: clientId, rootFolderName });

  store.syncing = true;
  store.lastSyncError = null;
  notify();
  try {
    const profile = await refreshOrSignInWithGoogle(clientId, { forceConsent: false });
    store.user = profile;
    store.mode = 'drive';
    await syncFromGoogleDrive();
  } catch (err) {
    store.lastSyncError = err?.message || 'Google Drive connection failed.';
    throw err;
  } finally {
    store.syncing = false;
    notify();
  }
}

export async function syncFromGoogleDrive(forceConsent = false) {
  if (store.mode !== 'drive') return;
  store.syncing = true;
  store.lastSyncError = null;
  notify();
  try {
    if (forceConsent || !hasActiveToken()) {
      const profile = await refreshOrSignInWithGoogle(store.settings.googleClientId, {
        forceConsent,
        loginHint: store.user?.email || '',
      });
      store.user = profile;
    }
    const res = await loadFamilyHubFromDrive(store.settings.rootFolderName || 'Family-Pet-Hub');
    store.driveRootFound = res.rootFound;
    store.rootFolderId = res.rootFolder?.id || null;
    store.familyFileId = res.familyFileId || null;
    store.familyMembers = res.familyMembers || [];
    store.households = res.households;
    store.pets = sortPetsForViewer(res.pets, store.user, store.households, store.settings.deviceOwner);
    store.lastSyncedAt = new Date().toISOString();
    if (!store.pets.find((p) => p.id === store.activePetId)) {
      store.activePetId = store.pets[0]?.id || null;
    }
    await cacheSet(DRIVE_CACHE_KEY, {
      user: store.user,
      households: store.households,
      pets: store.pets,
      familyMembers: store.familyMembers,
      rootFolderId: store.rootFolderId,
      familyFileId: store.familyFileId,
      syncedAt: store.lastSyncedAt,
    });
  } catch (err) {
    store.lastSyncError = err?.message || 'Could not load folders from Google Drive.';
    throw err;
  } finally {
    store.syncing = false;
    notify();
  }
}

export async function addFamilyMembers(newNames) {
  const cleaned = (newNames || []).map((n) => n.trim()).filter(Boolean);
  if (!cleaned.length) return;
  const merged = Array.from(new Set([...(store.familyMembers || []), ...cleaned]));
  if (merged.length === (store.familyMembers || []).length) return;
  store.familyMembers = merged;
  if (store.mode === 'drive' && store.rootFolderId) {
    try {
      store.familyFileId = await saveFamilyRosterToDrive(
        store.rootFolderId,
        merged,
        store.familyFileId
      );
    } catch {
      // Non-owners can still save custom owners on their pet JSON without writing root family.json
    }
  }
  await persistActiveSnapshot();
  notify();
}

/**
 * Persist a pet creation or update (enforces household canEdit permission).
 */
async function ensureDriveAuth() {
  if (store.mode !== 'drive') return;
  if (hasActiveToken()) return;
  if (!store.settings.googleClientId) {
    throw new Error('Google Drive session expired. Please reconnect with your Google OAuth Client ID.');
  }
  const profile = await refreshOrSignInWithGoogle(store.settings.googleClientId, {
    forceConsent: false,
    loginHint: store.user?.email || '',
  });
  store.user = profile;
}

export async function savePet(updatedPet) {
  const household = getHousehold(updatedPet.householdId);
  if (!household || !household.canEdit) {
    throw new Error('Read-only access: you do not have Editor permission for this pet.');
  }

  const nowIso = new Date().toISOString();
  const normalized = {
    ...updatedPet,
    id: updatedPet.id || uid('pet'),
    householdName: household.name,
    owners: Array.isArray(updatedPet.owners) ? updatedPet.owners : [],
    createdAt: updatedPet.createdAt || nowIso,
    updatedAt: nowIso,
  };

  if (store.mode === 'drive') {
    store.syncing = true;
    notify();
    try {
      await ensureDriveAuth();
      const driveMeta = await savePetToDrive(normalized, household);
      Object.assign(normalized, driveMeta);
    } finally {
      store.syncing = false;
    }
  }

  const idx = store.pets.findIndex((p) => p.id === normalized.id);
  const nextRaw = idx >= 0
    ? [...store.pets.slice(0, idx), normalized, ...store.pets.slice(idx + 1)]
    : [...store.pets, normalized];
  store.pets = sortPetsForViewer(nextRaw, store.user, store.households, store.settings.deviceOwner);
  store.activePetId = normalized.id;
  store.lastSyncedAt = nowIso;
  await persistActiveSnapshot();
  notify();
  return normalized;
}

export async function removePet(petId) {
  const pet = store.pets.find((p) => p.id === petId);
  if (!pet) return;
  if (!canEditPet(pet)) {
    throw new Error('Read-only access: cannot delete this pet.');
  }
  if (store.mode === 'drive' && pet._driveFileId) {
    await ensureDriveAuth();
    await deletePetFromDrive(pet._driveFileId);
  }
  store.pets = store.pets.filter((p) => p.id !== petId);
  if (store.activePetId === petId) {
    store.activePetId = store.pets[0]?.id || null;
  }
  await persistActiveSnapshot();
  notify();
}

/**
 * Restore pet profiles and family member names from a validated JSON backup.
 * Supports:
 * - mode === 'merge' (default): updates matching pets by id/name and adds new ones without deleting others.
 * - mode === 'replace': replaces pets in editable households with the backup's pets (preserves read-only households).
 * Enforces household canEdit permissions and updates existing Drive files in place.
 */
export async function restoreFromJsonBackup(parsedBackup, { mode = 'merge' } = {}) {
  const editableHouseholds = getEditableHouseholds();
  if (!editableHouseholds.length) {
    throw new Error('Read-only access: only Editors can restore a JSON backup.');
  }
  if (!parsedBackup || !Array.isArray(parsedBackup.pets) || !parsedBackup.pets.length) {
    throw new Error('Backup contains no valid pet profiles to restore.');
  }

  const defaultHousehold = editableHouseholds[0];
  const resolveTargetHousehold = (backupPet, matchedExisting) => {
    if (matchedExisting) {
      const existingHh = getHousehold(matchedExisting.householdId);
      if (existingHh?.canEdit) return existingHh;
    }
    const byId = editableHouseholds.find((h) => h.id === backupPet.householdId);
    if (byId) return byId;
    const byName = editableHouseholds.find(
      (h) => h.name.toLowerCase() === String(backupPet.householdName || '').toLowerCase()
    );
    return byName || defaultHousehold;
  };

  if (store.mode === 'drive') {
    store.syncing = true;
    notify();
  }

  try {
    if (store.mode === 'drive') {
      await ensureDriveAuth();
    }

    const nowIso = new Date().toISOString();
    const existingPets = [...store.pets];
    const usedExistingIds = new Set();
    const restoredPets = [];
    let addedCount = 0;
    let updatedCount = 0;
    let skippedReadOnlyCount = 0;

    for (const rawPet of parsedBackup.pets) {
      const matched =
        existingPets.find((p) => p.id === rawPet.id && !usedExistingIds.has(p.id)) ||
        existingPets.find(
          (p) =>
            p.name.trim().toLowerCase() === rawPet.name.trim().toLowerCase() &&
            !usedExistingIds.has(p.id)
        );

      if (matched && !canEditPet(matched)) {
        skippedReadOnlyCount += 1;
        continue;
      }

      const targetHh = resolveTargetHousehold(rawPet, matched);
      const nextPet = {
        ...rawPet,
        id: matched ? matched.id : rawPet.id || uid('pet'),
        householdId: targetHh.id,
        householdName: targetHh.name,
        owners: Array.isArray(rawPet.owners) ? rawPet.owners : [],
        createdAt: matched?.createdAt || rawPet.createdAt || nowIso,
        updatedAt: nowIso,
      };
      if (matched?._driveFileId) {
        nextPet._driveFileId = matched._driveFileId;
      }

      if (store.mode === 'drive') {
        const driveMeta = await savePetToDrive(nextPet, targetHh);
        Object.assign(nextPet, driveMeta);
      }

      if (matched) {
        usedExistingIds.add(matched.id);
        updatedCount += 1;
      } else {
        addedCount += 1;
      }
      restoredPets.push(nextPet);
    }

    if (mode === 'replace') {
      // Remove any existing editable pets that were NOT in the backup
      const toRemove = existingPets.filter(
        (p) => canEditPet(p) && !usedExistingIds.has(p.id)
      );
      if (store.mode === 'drive') {
        for (const oldPet of toRemove) {
          if (oldPet._driveFileId) {
            await deletePetFromDrive(oldPet._driveFileId);
          }
        }
      }
      const readOnlyPets = existingPets.filter((p) => !canEditPet(p));
      store.pets = sortPetsForViewer(
        [...readOnlyPets, ...restoredPets],
        store.user,
        store.households,
        store.settings.deviceOwner
      );
    } else {
      const untouchedPets = existingPets.filter((p) => !usedExistingIds.has(p.id));
      store.pets = sortPetsForViewer(
        [...untouchedPets, ...restoredPets],
        store.user,
        store.households,
        store.settings.deviceOwner
      );
    }

    if (Array.isArray(parsedBackup.familyMembers) && parsedBackup.familyMembers.length) {
      await addFamilyMembers(parsedBackup.familyMembers);
    }

    if (!store.pets.find((p) => p.id === store.activePetId)) {
      store.activePetId = store.pets[0]?.id || null;
    }
    store.lastSyncedAt = nowIso;
    await persistActiveSnapshot();
    notify();

    return {
      restoredCount: restoredPets.length,
      addedCount,
      updatedCount,
      skippedReadOnlyCount,
    };
  } finally {
    if (store.mode === 'drive') {
      store.syncing = false;
      notify();
    }
  }
}

export async function updateHouseholdSettings(householdId, updates) {
  const hh = getHousehold(householdId);
  if (!hh || !hh.canEdit) {
    throw new Error('Only Editors can update alert settings.');
  }
  const merged = { ...hh, ...updates };
  if (store.mode === 'drive') {
    await ensureDriveAuth();
    merged.metaFileId = await saveHouseholdMetaToDrive(merged);
  }
  store.households = store.households.map((h) => (h.id === householdId ? merged : h));
  await persistActiveSnapshot();
  notify();
}

/**
 * Upload a document to a pet's vault (Drive documents/ folder or local Demo IndexedDB).
 */
export async function addPetDocument(pet, file, category = 'Other') {
  if (!canEditPet(pet)) {
    throw new Error('Read-only access: cannot upload documents for this pet.');
  }
  const docId = uid('doc');
  let driveFileId = null;

  if (store.mode === 'drive') {
    await ensureDriveAuth();
    const hh = getHousehold(pet.householdId);
    const uploaded = await uploadDocumentToDrive(file, hh);
    driveFileId = uploaded.id;
  }

  const docMeta = {
    id: docId,
    name: file.name,
    category,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    uploadedAt: new Date().toISOString().slice(0, 10).replace(/-/g, '/'),
    driveFileId,
  };

  // In Demo Mode, store the uploaded blob locally so previewing works immediately
  if (store.mode === 'demo') {
    await pinTravelDocument({ ...docMeta, petId: pet.id }, file);
    await refreshPinnedDocs();
  }

  const nextPet = {
    ...pet,
    documents: [...(pet.documents || []), docMeta],
  };
  await savePet(nextPet);
  return docMeta;
}

/**
 * Fetch a document Blob (checks Offline Travel Pack first, then Drive or demo text).
 */
export async function resolveDocumentBlob(pet, doc) {
  const { getPinnedTravelDocument } = await import('./storage.js');
  const pinned = await getPinnedTravelDocument(doc.id);
  if (pinned?.blob) return pinned.blob;

  if (store.mode === 'drive' && doc.driveFileId) {
    await ensureDriveAuth();
    return await downloadDriveBlob(doc.driveFileId);
  }

  if (doc.demoContent) {
    return new Blob([doc.demoContent], { type: 'text/plain;charset=utf-8' });
  }
  throw new Error('Document is online-only. Connect to Google Drive or pin it to your Offline Travel Pack.');
}

export async function togglePinDocument(pet, doc) {
  if (store.pinnedDocIds.has(doc.id)) {
    await unpinTravelDocument(doc.id);
    await refreshPinnedDocs();
    return false;
  }
  const blob = await resolveDocumentBlob(pet, doc);
  await pinTravelDocument({ ...doc, petId: pet.id }, blob);
  await refreshPinnedDocs();
  return true;
}

async function persistActiveSnapshot() {
  if (store.mode === 'demo') {
    await cacheSet(DEMO_STATE_KEY, {
      households: store.households,
      pets: store.pets,
      familyMembers: store.familyMembers,
    });
  } else if (store.mode === 'drive') {
    await cacheSet(DRIVE_CACHE_KEY, {
      user: store.user,
      households: store.households,
      pets: store.pets,
      familyMembers: store.familyMembers,
      rootFolderId: store.rootFolderId,
      familyFileId: store.familyFileId,
      syncedAt: store.lastSyncedAt,
    });
  }
}

/**
 * One-tap Sign Out & Wipe Local Cache (revokes Google OAuth token + clears all local storage).
 */
export async function signOutAndWipe() {
  try {
    await revokeGoogleSession();
  } catch {
    // ignore
  }
  await wipeAllLocalData();
  store.mode = 'auth';
  store.user = null;
  store.households = [];
  store.pets = [];
  store.activePetId = null;
  store.activeView = 'overview';
  store.pinnedDocIds = new Set();
  store.pinnedDocsList = [];
  store.settings = { ...DEFAULT_SETTINGS };
  applyTheme('auto');
  notify();
}
