/* ==========================================================================
   Google Identity Services (OAuth) + Google Drive API v3 Backend
   - Zero secrets or Folder IDs hardcoded in public repo
   - Auto-discovers shared "Family-Pet-Hub" root folder after Google Sign-In
   - Enforces Google Drive's native Viewer / Editor household permissions
   - Optimistic concurrency checks via modifiedTime on JSON writes
   ========================================================================== */

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const OAUTH_SCOPES = 'https://www.googleapis.com/auth/drive openid email profile';
const ROOT_FOLDER_NAME = 'Family-Pet-Hub';
const GIS_SRC = 'https://accounts.google.com/gsi/client';

const SESSION_TOKEN_KEY = 'pawport_oauth_token_v1';

let tokenClient = null;
let accessToken = null;
let tokenExpiresAt = 0;
let gisLoadedPromise = null;

function saveSessionToken(tok, expiresAt) {
  accessToken = tok;
  tokenExpiresAt = expiresAt;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SESSION_TOKEN_KEY, JSON.stringify({ token: tok, expiresAt }));
    }
  } catch {
    // sessionStorage unavailable (private browsing / restricted context)
  }
}

function restoreSessionToken() {
  if (accessToken && Date.now() < tokenExpiresAt - 30_000) return true;
  try {
    if (typeof sessionStorage === 'undefined') return false;
    const raw = sessionStorage.getItem(SESSION_TOKEN_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (parsed?.token && Number(parsed.expiresAt) > Date.now() + 30_000) {
      accessToken = parsed.token;
      tokenExpiresAt = Number(parsed.expiresAt);
      return true;
    }
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // ignore corrupted sessionStorage
  }
  return false;
}

function clearSessionToken() {
  accessToken = null;
  tokenExpiresAt = 0;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

function loadGISScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisLoadedPromise) return gisLoadedPromise;

  gisLoadedPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services script.'));
    document.head.appendChild(script);
  });

  return gisLoadedPromise;
}

export function hasActiveToken() {
  return restoreSessionToken();
}

/**
 * Sign in via Google Identity Services OAuth 2.0 Token Flow (implicit browser token).
 * Note: Personal Google Cloud apps in Testing mode restrict sign-in strictly to
 * your allowlisted family Gmail accounts.
 */
export async function signInWithGoogle(clientId, prompt = 'consent', loginHint = '') {
  if (!clientId || !clientId.trim().endsWith('.apps.googleusercontent.com')) {
    throw new Error('Please enter a valid Google OAuth Client ID ending in .apps.googleusercontent.com');
  }
  await loadGISScript();

  return await new Promise((resolve, reject) => {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: OAUTH_SCOPES,
      callback: async (resp) => {
        if (resp.error) {
          reject(new Error(resp.error_description || resp.error));
          return;
        }
        const grantedScopes = String(resp.scope || '').split(/\s+/);
        if (!grantedScopes.includes('https://www.googleapis.com/auth/drive')) {
          reject(
            new Error(
              'Google Drive permission checkbox was not checked. Please tap Sign In again and check "See, edit, create, and delete all of your Google Drive files" on Google’s permission screen.'
            )
          );
          return;
        }
        const expiresAt = Date.now() + Number(resp.expires_in || 3600) * 1000;
        saveSessionToken(resp.access_token, expiresAt);
        try {
          const profile = await fetchUserProfile();
          resolve(profile);
        } catch (err) {
          reject(err);
        }
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Google Sign-In popup was closed or blocked.'));
      },
    });
    const req = { prompt };
    if (loginHint && String(loginHint).includes('@')) {
      req.hint = String(loginHint).trim();
    }
    tokenClient.requestAccessToken(req);
  });
}

/**
 * Attempt silent token refresh (prompt: '') first so returning users do not
 * have to repeatedly click through Google's full permission screen. Falls back
 * to interactive consent only when required.
 */
export async function refreshOrSignInWithGoogle(clientId, options = {}) {
  const { forceConsent = false, loginHint = '' } = options;
  if (forceConsent) {
    return signInWithGoogle(clientId, 'consent', loginHint);
  }
  try {
    return await signInWithGoogle(clientId, '', loginHint);
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    // If the user explicitly closed the popup, do not immediately reopen it.
    if (msg.includes('popup_closed') || msg.includes('popup was closed')) {
      throw err;
    }
    return signInWithGoogle(clientId, 'consent', loginHint);
  }
}

export async function revokeGoogleSession() {
  const tok = accessToken;
  clearSessionToken();
  if (tok && window.google?.accounts?.oauth2?.revoke) {
    await new Promise((resolve) => {
      window.google.accounts.oauth2.revoke(tok, () => resolve());
    });
  }
}

async function driveFetch(url, options = {}) {
  restoreSessionToken();
  if (!accessToken) {
    throw new Error('Google Drive session expired. Please tap Reconnect Google Drive.');
  }
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    clearSessionToken();
    throw new Error('Google session expired (401). Please tap Reconnect Google Drive to refresh.');
  }
  if (!res.ok) {
    let msg = `Drive API error (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error?.message) msg = body.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res;
}

async function fetchUserProfile() {
  const res = await driveFetch('https://www.googleapis.com/oauth2/v3/userinfo');
  const data = await res.json();
  return {
    name: data.name || data.email || 'Family Member',
    email: data.email || '',
    picture: data.picture || '',
  };
}

/**
 * Auto-discover the shared "Family-Pet-Hub" root folder (or optional user-specified name).
 */
export async function findRootFolder(folderName = ROOT_FOLDER_NAME) {
  const safeName = folderName.replace(/'/g, "\\'");
  const q = `name='${safeName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,capabilities(canEdit,canAddChildren))',
    includeItemsFromAllDrives: 'true',
    supportsAllDrives: 'true',
    pageSize: '10',
  });
  const res = await driveFetch(`${DRIVE_API}/files?${params}`);
  const data = await res.json();
  return data.files?.[0] || null;
}

/**
 * Create a folder in Google Drive (used when owner initializes Family-Pet-Hub).
 */
export async function createFolder(name, parentId = null) {
  const metadata = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
    ...(parentId ? { parents: [parentId] } : {}),
  };
  const res = await driveFetch(`${DRIVE_API}/files?fields=id,name,capabilities(canEdit,canAddChildren)`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(metadata),
  });
  return res.json();
}

/**
 * Load family.json roster + all pet JSON files from Family-Pet-Hub (root & household subfolders).
 */
export async function loadFamilyHubFromDrive(rootFolderName = ROOT_FOLDER_NAME) {
  const root = await findRootFolder(rootFolderName);
  if (!root) {
    return {
      rootFound: false,
      rootFolder: null,
      households: [],
      pets: [],
      familyMembers: [],
      familyFileId: null,
    };
  }

  // List everything directly inside Family-Pet-Hub (subfolders + family.json + optional root pets)
  const rootParams = new URLSearchParams({
    q: `'${root.id}' in parents and trashed=false`,
    fields: 'files(id,name,mimeType,modifiedTime,size,capabilities(canEdit,canAddChildren))',
    includeItemsFromAllDrives: 'true',
    supportsAllDrives: 'true',
    orderBy: 'name',
    pageSize: '100',
  });
  const rootRes = await driveFetch(`${DRIVE_API}/files?${rootParams}`);
  const rootItems = (await rootRes.json()).files || [];

  const familyFile = rootItems.find((f) => f.name === 'family.json');
  let familyMembers = [];
  if (familyFile) {
    try {
      const fam = await readJsonFile(familyFile.id);
      if (Array.isArray(fam?.members)) familyMembers = fam.members.filter(Boolean);
    } catch {
      familyMembers = [];
    }
  }

  const hhFolders = rootItems.filter(
    (f) => f.mimeType === 'application/vnd.google-apps.folder' && f.name !== 'documents'
  );

  const households = [];
  const pets = [];

  for (const folder of hhFolders) {
    const canEdit = Boolean(folder.capabilities?.canAddChildren || folder.capabilities?.canEdit);
    const listParams = new URLSearchParams({
      q: `'${folder.id}' in parents and trashed=false`,
      fields: 'files(id,name,mimeType,modifiedTime,size,capabilities(canEdit))',
      includeItemsFromAllDrives: 'true',
      supportsAllDrives: 'true',
      pageSize: '100',
    });
    const listRes = await driveFetch(`${DRIVE_API}/files?${listParams}`);
    const children = (await listRes.json()).files || [];

    const metaFile = children.find((f) => f.name === 'household.json');
    let meta = {};
    if (metaFile) {
      try {
        meta = await readJsonFile(metaFile.id);
      } catch {
        meta = {};
      }
    }

    const docsFolder = children.find(
      (f) => f.name === 'documents' && f.mimeType === 'application/vnd.google-apps.folder'
    );

    const household = {
      id: folder.id,
      driveFolderId: folder.id,
      docsFolderId: docsFolder?.id || null,
      name: meta.name || folder.name.replace(/[-_]/g, ' '),
      folderName: folder.name,
      ownerLabel: meta.ownerLabel || (canEdit ? 'Editor' : 'Family'),
      canEdit,
      alertEmails: Array.isArray(meta.alertEmails) ? meta.alertEmails : [],
      calendarId: meta.calendarId || '',
      metaFileId: metaFile?.id || null,
    };
    households.push(household);

    const petFiles = children.filter(
      (f) => f.name.startsWith('pet-') && f.name.endsWith('.json')
    );

    for (const pf of petFiles) {
      try {
        const pet = await readJsonFile(pf.id);
        pets.push({
          ...pet,
          householdId: household.id,
          householdName: household.name,
          owners: Array.isArray(pet.owners) ? pet.owners : [],
          _driveFileId: pf.id,
          _driveModifiedTime: pf.modifiedTime,
        });
      } catch {
        // Skip unreadable JSON file without crashing family hub
      }
    }
  }

  // Also load any pet-*.json stored directly in the root folder
  const rootPetFiles = rootItems.filter(
    (f) => f.name.startsWith('pet-') && f.name.endsWith('.json')
  );
  if (rootPetFiles.length || households.length === 0) {
    const rootCanEdit = Boolean(root.capabilities?.canAddChildren || root.capabilities?.canEdit);
    const rootDocs = rootItems.find(
      (f) => f.name === 'documents' && f.mimeType === 'application/vnd.google-apps.folder'
    );
    const rootHh = {
      id: root.id,
      driveFolderId: root.id,
      docsFolderId: rootDocs?.id || null,
      name: 'Family Pets',
      folderName: root.name,
      ownerLabel: 'Family',
      canEdit: rootCanEdit,
      alertEmails: [],
      calendarId: '',
      metaFileId: null,
    };
    if (!households.some((h) => h.id === rootHh.id)) {
      households.push(rootHh);
    }
    for (const pf of rootPetFiles) {
      try {
        const pet = await readJsonFile(pf.id);
        pets.push({
          ...pet,
          householdId: rootHh.id,
          householdName: rootHh.name,
          owners: Array.isArray(pet.owners) ? pet.owners : [],
          _driveFileId: pf.id,
          _driveModifiedTime: pf.modifiedTime,
        });
      } catch {
        // ignore
      }
    }
  }

  return {
    rootFound: true,
    rootFolder: root,
    households,
    pets,
    familyMembers,
    familyFileId: familyFile?.id || null,
  };
}

/**
 * Save family.json (list of family owner names) to Family-Pet-Hub root in Drive.
 */
export async function saveFamilyRosterToDrive(rootFolderId, members, existingFileId = null) {
  if (!rootFolderId) return existingFileId;
  const payload = JSON.stringify({ members }, null, 2);
  if (existingFileId) {
    await driveFetch(
      `${UPLOAD_API}/files/${encodeURIComponent(existingFileId)}?uploadType=media`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      }
    );
    return existingFileId;
  }
  const boundary = `pawport_fam_${Date.now()}`;
  const metadata = JSON.stringify({
    name: 'family.json',
    mimeType: 'application/json',
    parents: [rootFolderId],
  });
  const multipart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${payload}\r\n--${boundary}--`;
  const res = await driveFetch(`${UPLOAD_API}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: multipart,
  });
  const created = await res.json();
  return created.id;
}

async function readJsonFile(fileId) {
  const res = await driveFetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`);
  return res.json();
}

/**
 * Save a pet JSON record to its household folder in Google Drive.
 * Checks modifiedTime for optimistic concurrency before overwriting existing files.
 */
export async function savePetToDrive(pet, household) {
  if (!household?.driveFolderId) {
    throw new Error('Missing Google Drive household folder.');
  }
  const cleanPet = { ...pet };
  const fileId = cleanPet._driveFileId;
  const knownModified = cleanPet._driveModifiedTime;
  delete cleanPet._driveFileId;
  delete cleanPet._driveModifiedTime;

  const jsonBody = JSON.stringify(cleanPet, null, 2);

  if (fileId) {
    // Optimistic concurrency check
    if (knownModified) {
      const checkRes = await driveFetch(
        `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=modifiedTime`
      );
      const latest = await checkRes.json();
      if (latest.modifiedTime && latest.modifiedTime !== knownModified) {
        throw new Error(
          'Another family member updated this pet just now. Please tap Sync to pull the latest version before saving.'
        );
      }
    }
    const res = await driveFetch(
      `${UPLOAD_API}/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,modifiedTime`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: jsonBody,
      }
    );
    const updated = await res.json();
    return { _driveFileId: updated.id, _driveModifiedTime: updated.modifiedTime };
  }

  // Create new pet JSON file using multipart upload
  const fileName = `pet-${cleanPet.id}.json`;
  const boundary = `pawport_${Date.now()}`;
  const metadata = JSON.stringify({
    name: fileName,
    mimeType: 'application/json',
    parents: [household.driveFolderId],
  });
  const multipart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${jsonBody}\r\n` +
    `--${boundary}--`;

  const res = await driveFetch(
    `${UPLOAD_API}/files?uploadType=multipart&fields=id,modifiedTime`,
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body: multipart,
    }
  );
  const created = await res.json();
  return { _driveFileId: created.id, _driveModifiedTime: created.modifiedTime };
}

export async function deletePetFromDrive(driveFileId) {
  if (!driveFileId) return;
  await driveFetch(`${DRIVE_API}/files/${encodeURIComponent(driveFileId)}`, {
    method: 'DELETE',
  });
}

/**
 * Save household.json (alert emails & calendar ID for Apps Script reminders).
 */
export async function saveHouseholdMetaToDrive(household) {
  const payload = JSON.stringify(
    {
      name: household.name,
      ownerLabel: household.ownerLabel || '',
      alertEmails: household.alertEmails || [],
      calendarId: household.calendarId || '',
    },
    null,
    2
  );

  if (household.metaFileId) {
    await driveFetch(
      `${UPLOAD_API}/files/${encodeURIComponent(household.metaFileId)}?uploadType=media`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      }
    );
    return household.metaFileId;
  }

  const boundary = `pawport_hh_${Date.now()}`;
  const metadata = JSON.stringify({
    name: 'household.json',
    mimeType: 'application/json',
    parents: [household.driveFolderId],
  });
  const multipart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${payload}\r\n--${boundary}--`;
  const res = await driveFetch(`${UPLOAD_API}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: multipart,
  });
  const created = await res.json();
  return created.id;
}

/**
 * Upload a binary document (PDF or image scan) into household/documents/.
 */
export async function uploadDocumentToDrive(file, household) {
  let docsFolderId = household.docsFolderId;
  if (!docsFolderId) {
    const folder = await createFolder('documents', household.driveFolderId);
    docsFolderId = folder.id;
    household.docsFolderId = docsFolderId;
  }

  const metadata = new Blob(
    [
      JSON.stringify({
        name: file.name,
        parents: [docsFolderId],
      }),
    ],
    { type: 'application/json' }
  );

  const form = new FormData();
  form.append('metadata', metadata);
  form.append('file', file);

  const res = await driveFetch(
    `${UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,size`,
    {
      method: 'POST',
      body: form,
    }
  );
  return res.json();
}

/**
 * Download an authenticated Drive file as a Blob (never relies on public links).
 */
export async function downloadDriveBlob(driveFileId) {
  const res = await driveFetch(`${DRIVE_API}/files/${encodeURIComponent(driveFileId)}?alt=media`);
  return res.blob();
}
