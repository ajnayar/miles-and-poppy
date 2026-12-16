/* ==========================================================================
   Auth & Onboarding View — Zero-Cost Google Drive Sign-In + Demo Mode
   ========================================================================== */

import { icon } from '../icons.js';
import { escapeHtml } from '../utils.js';

export function renderAuthView(store) {
  const savedClientId = escapeHtml(store.settings.googleClientId || '');
  const savedRoot = escapeHtml(store.settings.rootFolderName || 'Family-Pet-Hub');

  return `
    <main id="main-content" class="auth-page">
      <section class="auth-card" aria-label="Welcome to Miles &amp; Poppy">
        <div class="auth-hero">
          <div>
            <div class="brand-lockup" style="border-bottom-color: rgba(250,247,242,0.16); padding-left: 0; margin-bottom: 22px;">
              <img src="./assets/icons/icon.svg" alt="Miles &amp; Poppy emblem" width="42" height="42">
              <div>
                <div class="brand-title" style="color:#FAF7F2;">Miles &amp; Poppy</div>
                <div class="brand-sub" style="color:#DFBF7A;">Family Pet Passport</div>
              </div>
            </div>
            <h1>Your family’s private Pet Passport &amp; Health Hub.</h1>
            <p style="margin-top: 12px;">
              Keep international pet passports, microchip records, rabies titers, vet contacts,
              boarding readiness, and care guides in one calm, mobile-first app—at <strong>$0/month</strong>.
            </p>
          </div>

          <ul class="auth-trust-list">
            <li>${icon('shield')}<span><strong>Double-Locked Privacy:</strong> Restricted to allowlisted family Google accounts via OAuth Testing mode + Google Drive folder permissions.</span></li>
            <li>${icon('cloud')}<span><strong>Your Google Drive Only:</strong> Zero third-party databases and zero personal data stored in the public GitHub repo.</span></li>
            <li>${icon('lock')}<span><strong>Household Roles:</strong> Each family household edits its own pets while everyone can view passports and care guides.</span></li>
          </ul>
        </div>

        <div class="auth-panel">
          <div>
            <div class="eyebrow">Explore Immediately</div>
            <h2>Try Interactive Demo Mode</h2>
            <p class="secondary" style="margin-top: 6px; font-size: 0.9rem;">
              Test multi-household permissions, international travel checklists, kennel vaccine checks,
              weight charts, and printable PDFs with realistic sample dogs before connecting Drive.
            </p>
            <button type="button" class="btn btn-primary" style="width:100%; margin-top: 14px;" data-action="enter-demo">
              ${icon('passport')} Open Interactive Demo Mode
            </button>
          </div>

          <div class="auth-divider">or connect your family Google Drive</div>

          <form id="google-connect-form" class="record-list" novalidate>
            <div class="field">
              <label for="auth-client-id">Google OAuth Client ID</label>
              <input
                id="auth-client-id"
                name="clientId"
                type="text"
                autocomplete="off"
                spellcheck="false"
                placeholder="1234567890-xxxx.apps.googleusercontent.com"
                value="${savedClientId}"
                required
              >
              <span class="field-hint">Saved only on this device (never committed to GitHub). See <code>SETUP.md</code> for the 5-minute $0 setup.</span>
            </div>

            <div class="field">
              <label for="auth-root-folder">Shared Drive Root Folder Name</label>
              <input
                id="auth-root-folder"
                name="rootFolderName"
                type="text"
                value="${savedRoot}"
                required
              >
            </div>

            ${
              store.lastSyncError
                ? `<div class="care-highlight" role="alert" style="font-size:0.86rem;">
                     <strong>Could not connect to Google Drive:</strong><br>
                     ${escapeHtml(store.lastSyncError)}
                   </div>`
                : ''
            }

            <button type="submit" class="btn btn-sage" style="width:100%;" ${store.syncing ? 'disabled' : ''}>
              ${icon('cloud')} ${store.syncing ? 'Connecting to Google Drive…' : 'Sign In with Google Drive'}
            </button>
          </form>
        </div>
      </section>
    </main>
  `;
}
