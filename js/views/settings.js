/* ==========================================================================
   Settings, Locale Preferences, Offline Travel Pack & Privacy Wipe View
   ========================================================================== */

import { icon } from '../icons.js';
import { escapeHtml } from '../utils.js';

export function renderSettingsView(store) {
  const { settings, pinnedDocsList, mode, user, lastSyncedAt } = store;
  const totalPinnedKb = (pinnedDocsList || []).reduce(
    (sum, d) => sum + Math.max(1, Math.round(Number(d.size || 0) / 1024)),
    0
  );

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">Preferences &amp; Privacy</div>
        <h1>Settings &amp; Offline Security</h1>
      </div>
    </header>

    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <div>
            <h2>Units, Currency &amp; Appearance</h2>
            <p class="card-subtitle">Saved per device/user without modifying shared family records.</p>
          </div>
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="set-weight-unit">Weight Unit</label>
            <select id="set-weight-unit" data-setting="weightUnit">
              <option value="lbs" ${settings.weightUnit === 'lbs' ? 'selected' : ''}>Pounds (lbs)</option>
              <option value="kg" ${settings.weightUnit === 'kg' ? 'selected' : ''}>Kilograms (kg)</option>
            </select>
          </div>

          <div class="field">
            <label for="set-currency">Display Currency</label>
            <select id="set-currency" data-setting="currency">
              <option value="USD" ${settings.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
              <option value="EUR" ${settings.currency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
              <option value="GBP" ${settings.currency === 'GBP' ? 'selected' : ''}>GBP (£)</option>
              <option value="INR" ${settings.currency === 'INR' ? 'selected' : ''}>INR (₹)</option>
              <option value="CAD" ${settings.currency === 'CAD' ? 'selected' : ''}>CAD ($)</option>
              <option value="AUD" ${settings.currency === 'AUD' ? 'selected' : ''}>AUD ($)</option>
            </select>
          </div>

          <div class="field">
            <label for="set-date-format">Date Display Format (Saved as ISO yyyy/mm/dd)</label>
            <select id="set-date-format" data-setting="dateFormat">
              <option value="DMY_MMM" ${settings.dateFormat === 'DMY_MMM' ? 'selected' : ''}>DD/MMM/YYYY (21/Dec/2026 — Default)</option>
              <option value="ISO" ${settings.dateFormat === 'ISO' ? 'selected' : ''}>YYYY/MM/DD (2026/12/21 — ISO)</option>
              <option value="US" ${settings.dateFormat === 'US' ? 'selected' : ''}>MM/DD/YYYY (12/21/2026 — US)</option>
              <option value="EU" ${settings.dateFormat === 'EU' ? 'selected' : ''}>DD/MM/YYYY (21/12/2026 — Numeric)</option>
            </select>
          </div>

          <div class="field">
            <label for="set-theme">Theme</label>
            <select id="set-theme" data-setting="theme">
              <option value="auto" ${settings.theme === 'auto' ? 'selected' : ''}>Automatic (System)</option>
              <option value="light" ${settings.theme === 'light' ? 'selected' : ''}>Light (Warm Ivory)</option>
              <option value="dark" ${settings.theme === 'dark' ? 'selected' : ''}>Dark (Slate Navy)</option>
            </select>
          </div>

          <div class="field full">
            <label for="set-device-owner">This Mobile / Device Belongs To (Default Pet Box)</label>
            <select id="set-device-owner" data-setting="deviceOwner">
              <option value="" ${!settings.deviceOwner ? 'selected' : ''}>Auto-Detect from Signed-In Google Account</option>
              <option value="Ajay" ${settings.deviceOwner === 'Ajay' ? 'selected' : ''}>Ajay (Defaults to Miles first)</option>
              <option value="Meg" ${settings.deviceOwner === 'Meg' ? 'selected' : ''}>Meg (Defaults to Miles first)</option>
              <option value="Priya" ${settings.deviceOwner === 'Priya' ? 'selected' : ''}>Priya (Defaults to Poppy first)</option>
              <option value="Binoy" ${settings.deviceOwner === 'Binoy' ? 'selected' : ''}>Binoy (Defaults to Poppy first)</option>
              <option value="Zoya" ${settings.deviceOwner === 'Zoya' ? 'selected' : ''}>Zoya (Defaults to Poppy first)</option>
            </select>
            <span class="field-hint">Auto-selects Miles on Ajay or Meg’s phone, and Poppy on Priya, Binoy, or Zoya’s phone.</span>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2>Google Drive Connection &amp; Sync</h2>
            <p class="card-subtitle">
              Current Mode: <strong>${mode === 'drive' ? 'Live Google Drive' : 'Interactive Demo Mode'}</strong>
            </p>
          </div>
        </div>

        <div class="record-list">
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Signed-In Account</span>
              <strong>${escapeHtml(user?.name || '—')}</strong>
              <span class="field-hint">${escapeHtml(user?.email || '')}</span>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Last Local Snapshot Sync</span>
              <span class="tabular">${lastSyncedAt ? escapeHtml(new Date(lastSyncedAt).toLocaleString()) : 'Not synced yet'}</span>
            </div>
          </div>
        </div>

        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:14px;">
          ${
            mode === 'drive'
              ? `<button type="button" class="btn btn-primary" data-action="sync-drive" ${store.syncing ? 'disabled' : ''}>
                   ${icon('refresh')} Sync Google Drive Now
                 </button>`
              : `<button type="button" class="btn btn-sage" data-action="go-auth">
                   ${icon('cloud')} Switch to Live Google Drive
                 </button>
                 <button type="button" class="btn" data-action="reset-demo">
                   ${icon('refresh')} Reset Demo Data
                 </button>`
          }
        </div>
      </section>
    </div>

    <section class="card">
      <div class="card-header">
        <div>
          <h2>Offline Travel Pack (${pinnedDocsList.length} Pinned Scan${pinnedDocsList.length === 1 ? '' : 's'} · ${totalPinnedKb} KB)</h2>
          <p class="card-subtitle">
            Text passport and vet records stay cached automatically for weak-signal clinics or airports. Heavy scans remain online-only unless you explicitly pin them here.
          </p>
        </div>
      </div>
      ${
        pinnedDocsList.length
          ? `<div class="record-list">
               ${pinnedDocsList
                 .map(
                   (d) => `
                   <div class="record-row">
                     <div class="record-row-main">
                       <strong>${escapeHtml(d.name)}</strong>
                       <span class="field-hint">${Math.max(1, Math.round((d.size || 0) / 1024))} KB · Pinned ${escapeHtml(new Date(d.pinnedAt).toLocaleDateString())}</span>
                     </div>
                     <button type="button" class="btn btn-sm" data-action="unpin-doc-direct" data-doc-id="${escapeHtml(d.docId)}">
                       Remove Offline Copy
                     </button>
                   </div>`
                 )
                 .join('')}
             </div>`
          : `<p class="muted">No document scans pinned for offline viewing. Open any pet’s Document Vault to pin scans before a trip.</p>`
      }
    </section>

    <section class="card" style="border-color: rgba(181, 72, 58, 0.35);">
      <div class="card-header">
        <div>
          <h2>Device Privacy &amp; Instant Cache Wipe</h2>
          <p class="card-subtitle">
            Revokes your Google OAuth session token and permanently deletes all locally cached pet records, settings, and pinned Offline Travel Pack files from this browser.
          </p>
        </div>
      </div>
      <button type="button" class="btn btn-danger" data-action="signout-wipe">
        ${icon('logout')} Sign Out &amp; Wipe Local Cache
      </button>
    </section>
  `;
}
