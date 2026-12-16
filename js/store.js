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
  revokeGoogleSession,
  saveHouseholdMetaToDrive,
  savePetToDrive,
  signInWithGoogle,
  uploadDocumentToDrive,
} from './drive.js';
import { uid } from './utils.js';

const SETTINGS_KEY = 'pawport_settings_v1';
const DEMO_STATE_KEY = 'pawport_demo_snapshot_v1';
const DRIVE_CACHE_KEY = 'pawport_drive_snapshot_v1';

const DEFAULT_SETTINGS = {
  weightUnit: 'lbs',
  currency: 'USD',
  dateFormat: 'US', // 'US' | 'EU' | 'ISO'
  theme: 'auto', // 'auto' | 'light' | 'dark'
  googleClientId: '',
  rootFolderName: 'Family-Pet-Hub',
};

function loadSavedSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export const store = {
  /** @type {'auth' | 'demo' | 'drive'} */
  mode: 'auth',
  user: null,
  households: [],
  pets: [],
  activePetId: null,
  activeView: 'overview', // overview | passport | health | boarding | reminders | settings
  healthSubTab: 'vaccines', // vaccines | vets | visits | expenses
  passportSubTab: 'booklet', // booklet | travel | vault
  boardingSubTab: 'readiness', // readiness | directory | care
  remindersFilter: 'all', // all | householdId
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
    store.pets = cachedDrive.pets || [];
    store.lastSyncedAt = cachedDrive.syncedAt || null;
    store.activePetId = store.pets[0]?.id || null;
    notify();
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
  store.user = { name: 'Alex (Demo Mode)', email: 'you@example.com' };
  store.households = snap.households;
  store.pets = snap.pets;
  store.activePetId = store.pets[0]?.id || null;
  store.activeView = 'overview';
  store.lastSyncedAt = new Date().toISOString();
  applyDemoRoleSim('owner');
  notify();
}

/**
 * In Demo Mode, let the user test the exact two-tier family permission model:
 * - 'owner': Editor on Our Household, View-only on Sister & Parents
 * - 'sister': Editor on Sister & BIL, View-only on Our Household (your dogs!)
 * - 'sitter': Temporary Dogsitting Editor on Our Household + Sister
 */
export function applyDemoRoleSim(role) {
  if (store.mode !== 'demo') return;
  store.demoRoleSim = role;
  store.households = store.households.map((hh) => {
    if (role === 'owner') return { ...hh, canEdit: hh.id === 'hh_ours' };
    if (role === 'sister') return { ...hh, canEdit: hh.id === 'hh_sister' };
    if (role === 'sitter') return { ...hh, canEdit: hh.id === 'hh_ours' || hh.id === 'hh_sister' };
    return hh;
  });
  if (role === 'owner') store.user = { name: 'Alex (Our Household)', email: 'you@example.com' };
  if (role === 'sister') store.user = { name: 'Maya (Sister · Extended Family)', email: 'sister@example.com' };
  if (role === 'sitter') store.user = { name: 'Mom (Dogsitting Editor)', email: 'parents@example.com' };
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
    const profile = await signInWithGoogle(clientId, 'consent');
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
      const profile = await signInWithGoogle(store.settings.googleClientId, 'consent');
      store.user = profile;
    }
    const res = await loadFamilyHubFromDrive(store.settings.rootFolderName || 'Family-Pet-Hub');
    store.driveRootFound = res.rootFound;
    store.households = res.households;
    store.pets = res.pets;
    store.lastSyncedAt = new Date().toISOString();
    if (!store.pets.find((p) => p.id === store.activePetId)) {
      store.activePetId = store.pets[0]?.id || null;
    }
    await cacheSet(DRIVE_CACHE_KEY, {
      user: store.user,
      households: store.households,
      pets: store.pets,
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

/**
 * Persist a pet creation or update (enforces household canEdit permission).
 */
export async function savePet(updatedPet) {
  const household = getHousehold(updatedPet.householdId);
  if (!household || !household.canEdit) {
    throw new Error('Read-only household: you do not have Editor permission for this pet.');
  }

  const normalized = {
    ...updatedPet,
    id: updatedPet.id || uid('pet'),
    householdName: household.name,
  };

  if (store.mode === 'drive') {
    store.syncing = true;
    notify();
    try {
      const driveMeta = await savePetToDrive(normalized, household);
      Object.assign(normalized, driveMeta);
    } finally {
      store.syncing = false;
    }
  }

  const idx = store.pets.findIndex((p) => p.id === normalized.id);
  if (idx >= 0) {
    store.pets = [...store.pets.slice(0, idx), normalized, ...store.pets.slice(idx + 1)];
  } else {
    store.pets = [...store.pets, normalized];
  }
  store.activePetId = normalized.id;
  store.lastSyncedAt = new Date().toISOString();
  await persistActiveSnapshot();
  notify();
  return normalized;
}

export async function removePet(petId) {
  const pet = store.pets.find((p) => p.id === petId);
  if (!pet) return;
  if (!canEditPet(pet)) {
    throw new Error('Read-only household: cannot delete this pet.');
  }
  if (store.mode === 'drive' && pet._driveFileId) {
    await deletePetFromDrive(pet._driveFileId);
  }
  store.pets = store.pets.filter((p) => p.id !== petId);
  if (store.activePetId === petId) {
    store.activePetId = store.pets[0]?.id || null;
  }
  await persistActiveSnapshot();
  notify();
}

export async function updateHouseholdSettings(householdId, updates) {
  const hh = getHousehold(householdId);
  if (!hh || !hh.canEdit) {
    throw new Error('Only Editors can update household alert settings.');
  }
  const merged = { ...hh, ...updates };
  if (store.mode === 'drive') {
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
    throw new Error('Read-only household: cannot upload documents for this pet.');
  }
  const docId = uid('doc');
  let driveFileId = null;

  if (store.mode === 'drive') {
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
    uploadedAt: new Date().toISOString().slice(0, 10),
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
    });
  } else if (store.mode === 'drive') {
    await cacheSet(DRIVE_CACHE_KEY, {
      user: store.user,
      households: store.households,
      pets: store.pets,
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
