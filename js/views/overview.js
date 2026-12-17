/* ==========================================================================
   Family Home Screen — Big Photo-Cards (Miles & Poppy + Newly Added Pets)
   Zero household group clutter; top + Add Pet button; owners shown per pet.
   ========================================================================== */

import { icon } from '../icons.js';
import { getEditableHouseholds } from '../store.js';
import {
  collectReminders,
  escapeHtml,
  formatAge,
  formatDate,
} from '../utils.js';

function getPetAlertSummary(pet) {
  const rems = collectReminders([pet]);
  if (!rems.length) return null;
  const overdue = rems.filter((r) => r.status.code === 'overdue').length;
  const soon = rems.filter((r) => r.status.code === 'soon').length;
  if (overdue > 0) return { label: `${overdue} overdue`, badgeClass: 'badge-danger' };
  if (soon > 0) return { label: `${soon} due soon`, badgeClass: 'badge-warn' };
  return { label: 'All current', badgeClass: 'badge-ok' };
}

function hasCustomPhoto(pet) {
  const url = String(pet?.photoUrl || '').trim();
  return Boolean(url && !url.endsWith('icon.svg'));
}

export function renderOverviewView(store) {
  const { pets, settings } = store;
  const editableHouseholds = getEditableHouseholds();
  const canAdd = editableHouseholds.length > 0;
  const allReminders = collectReminders(pets);
  const urgentReminders = allReminders.filter((r) => r.days !== null && r.days <= 14);

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">Family Pet Hub</div>
        <h1>Miles &amp; Poppy</h1>
        <p class="secondary" style="margin-top:4px;">
          Tap a pet to open their auto-generated Passport, Health Hub, Boarding &amp; Care Guide.
        </p>
      </div>
      <div class="page-header-actions">
        ${
          canAdd
            ? `<button type="button" class="btn btn-primary" data-action="open-modal" data-modal="pet-form">
                 ${icon('plus')} Add Pet
               </button>`
            : ''
        }
        ${
          store.mode === 'drive'
            ? `<button type="button" class="btn" data-action="sync-drive" ${store.syncing ? 'disabled' : ''}>
                 ${icon('refresh')} ${store.syncing ? 'Syncing…' : 'Sync'}
               </button>`
            : ''
        }
      </div>
    </header>

    ${
      store.mode === 'drive' && store.lastSyncError
        ? `<div class="card" style="border-color: var(--terracotta-600); background: var(--danger-bg);">
             <h2 style="color: var(--danger-text);">Google Drive Sync Issue</h2>
             <p style="margin-top:6px; color: var(--ink-primary);">${escapeHtml(store.lastSyncError)}</p>
             <p class="secondary" style="margin-top:6px; font-size:0.86rem;">
               Make sure the Google Drive checkbox is checked on Google’s sign-in screen and that <strong>Google Drive API</strong> is enabled in Google Cloud.
             </p>
             <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
               <button type="button" class="btn btn-primary btn-sm" data-action="reconnect-drive" ${store.syncing ? 'disabled' : ''}>
                 ${icon('cloud')} Reconnect &amp; Grant Drive Access
               </button>
               <button type="button" class="btn btn-sm" data-action="sync-drive" ${store.syncing ? 'disabled' : ''}>
                 ${icon('refresh')} Retry Sync
               </button>
             </div>
           </div>`
        : ''
    }

    ${
      store.mode === 'drive' && !store.lastSyncError && !store.driveRootFound
        ? `<div class="card" style="border-color: var(--terracotta-600);">
             <h2>Folder “${escapeHtml(settings.rootFolderName)}” not found in your Drive</h2>
             <p class="secondary" style="margin-top:6px;">
               Ask the family owner to share <strong>${escapeHtml(settings.rootFolderName)}</strong> with your Google account, then tap Reconnect below.
             </p>
             <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
               <button type="button" class="btn btn-primary btn-sm" data-action="reconnect-drive" ${store.syncing ? 'disabled' : ''}>
                 ${icon('cloud')} Reconnect Google Drive
               </button>
             </div>
           </div>`
        : ''
    }

    ${
      pets.length
        ? `<section class="pet-photo-grid" aria-label="Family pets">
             ${pets
               .map((pet) => {
                 const alert = getPetAlertSummary(pet);
                 const photoReady = hasCustomPhoto(pet);
                 const initial = (pet.name || 'P').trim().charAt(0).toUpperCase();
                 const owners = Array.isArray(pet.owners) && pet.owners.length ? pet.owners : [];
                 const age = formatAge(pet.dob);
                 const subParts = [
                   pet.breed || pet.species || 'Dog',
                   age !== '—' ? age : '',
                 ].filter(Boolean);

                 return `
                   <button
                     type="button"
                     class="pet-photo-card"
                     data-action="select-pet-view"
                     data-pet-id="${escapeHtml(pet.id)}"
                     data-view="passport"
                     aria-label="Open ${escapeHtml(pet.name)}'s profile and passport"
                   >
                     <div class="pet-photo-media">
                       ${
                         photoReady
                           ? `<img class="pet-hero-img" src="${escapeHtml(pet.photoUrl)}" alt="Photo of ${escapeHtml(pet.name)}">`
                           : `<div class="pet-photo-placeholder">
                                <div class="pet-photo-monogram">${escapeHtml(initial)}</div>
                                <span class="pet-photo-placeholder-hint">Tap to open &amp; add photo</span>
                              </div>`
                       }
                       ${
                         alert
                           ? `<span class="badge ${alert.badgeClass} pet-photo-status">${escapeHtml(alert.label)}</span>`
                           : ''
                       }
                     </div>

                     <div class="pet-photo-body">
                       <div class="pet-photo-title-row">
                         <span class="pet-photo-name">${escapeHtml(pet.name)}</span>
                         <span class="badge badge-gold">Open &rarr;</span>
                       </div>
                       <div class="pet-photo-sub">
                         ${escapeHtml(subParts.join(' · ') || 'Tap to add breed, birthday & medical details')}
                       </div>
                       <div class="pet-photo-owners">
                         <span class="pet-photo-owners-label">Owners</span>
                         ${
                           owners.length
                             ? owners
                                 .map((o) => `<span class="badge badge-neutral">${escapeHtml(o)}</span>`)
                                 .join('')
                             : '<span class="field-hint">Not linked yet</span>'
                         }
                       </div>
                     </div>
                   </button>
                 `;
               })
               .join('')}
           </section>`
        : `<section class="empty-state">
             <h2>No pets added yet</h2>
             <p>Tap <strong>+ Add Pet</strong> above to create your first family pet card.</p>
             ${
               canAdd
                 ? `<button type="button" class="btn btn-primary" data-action="open-modal" data-modal="pet-form">
                      ${icon('plus')} Add Pet
                    </button>`
                 : ''
             }
           </section>`
    }

    ${
      urgentReminders.length
        ? `<section class="card" aria-label="Upcoming action items">
             <div class="card-header">
               <div>
                 <h2>Attention Needed Soon</h2>
                 <p class="card-subtitle">Vaccines, preventatives, vet follow-ups, and travel deadlines within 14 days.</p>
               </div>
               <button type="button" class="btn btn-sm" data-action="nav" data-view="reminders">All Reminders</button>
             </div>
             <div class="record-list">
               ${urgentReminders
                 .slice(0, 4)
                 .map(
                   (r) => `
                   <div class="record-row">
                     <div class="record-row-main">
                       <div class="record-row-title">
                         <span>${escapeHtml(r.petName)}</span>
                         <span class="badge badge-neutral">${escapeHtml(r.category)}</span>
                         <span class="badge ${r.status.badgeClass}">${escapeHtml(r.status.label)}</span>
                       </div>
                       <div class="record-row-meta">
                         <span>${escapeHtml(r.title)}</span>
                         <span class="tabular">Due ${escapeHtml(formatDate(r.dueDate, settings.dateFormat))}</span>
                       </div>
                     </div>
                     <button type="button" class="btn btn-sm" data-action="select-pet-view" data-pet-id="${escapeHtml(r.petId)}" data-view="${r.category === 'Travel' ? 'passport' : r.category === 'Boarding' ? 'boarding' : 'health'}">
                       Open
                     </button>
                   </div>`
                 )
                 .join('')}
             </div>
           </section>`
        : ''
    }
  `;
}
