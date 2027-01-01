/* ==========================================================================
   Family Home Screen — Clean Big Photo-Cards (Miles & Poppy + Added Pets)
   - Top-left (? Ask the Vet) & Top-right (Bell Reminders) corner badges
   - Full-width dynamically sized 15-digit Microchip overlay
   - Latest Rabies Vax # & License row
   - Owners & Phone icon with fixed-column aligned rows (1 owner per line)
   ========================================================================== */

import { icon } from '../icons.js';
import { getActivePet, getEditableHouseholds, sortPetsForViewer } from '../store.js';
import {
  collectReminders,
  escapeHtml,
  formatAge,
  formatMicrochip,
  getLatestRabiesVaxNumber,
} from '../utils.js';

function getPetPendingAlert(pet) {
  const rems = collectReminders([pet]);
  const overdue = rems.filter((r) => r.status.code === 'overdue');
  const soon = rems.filter((r) => r.status.code === 'soon');
  if (!overdue.length && !soon.length) return null;
  const parts = [];
  if (overdue.length) parts.push(`${overdue.length} overdue`);
  if (soon.length) parts.push(`${soon.length} due soon`);
  const topTitle = (overdue[0] || soon[0])?.title || 'Action pending';
  return {
    count: overdue.length + soon.length,
    urgent: overdue.length > 0,
    summary: `${parts.join(', ')} — ${topTitle}`,
  };
}

function hasCustomPhoto(pet) {
  const url = String(pet?.photoUrl || '').trim();
  return Boolean(url && !url.endsWith('icon.svg'));
}

function getOwnerRows(pet) {
  const contacts = Array.isArray(pet.ownerContacts) ? pet.ownerContacts.filter((c) => c?.name) : [];
  if (contacts.length) {
    return contacts.map((c) => ({
      name: String(c.name || '').trim(),
      phone: String(c.phone || '').trim(),
    }));
  }
  const owners = Array.isArray(pet.owners) ? pet.owners.filter(Boolean) : [];
  if (owners.length) {
    const fallbackPhone = String(pet.passport?.ownerPhone || '').trim();
    return owners.map((name, idx) => ({
      name: String(name).trim(),
      phone: idx === 0 ? fallbackPhone : '',
    }));
  }
  return [];
}

export function renderOverviewView(store) {
  const { settings, user, households } = store;
  const pets = sortPetsForViewer(store.pets, user, households, settings.deviceOwner);
  const activePet = getActivePet() || pets[0] || null;
  const editableHouseholds = getEditableHouseholds();
  const canAdd = editableHouseholds.length > 0;
  const showToolbar = pets.length > 1 || store.mode === 'drive';

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">Family Pet Hub</div>
        <h1>Miles &amp; Poppy</h1>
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
        ? `<section class="pet-carousel-section" aria-label="Family pets selector">
             ${
               showToolbar
                 ? `<div class="pet-carousel-toolbar">
                      ${
                        pets.length > 1
                          ? `<div class="pet-carousel-arrows">
                               <button type="button" class="btn btn-icon btn-sm" data-action="carousel-step" data-dir="-1" aria-label="Previous pet">
                                 ${icon('chevronLeft')}
                               </button>
                               <button type="button" class="btn btn-icon btn-sm" data-action="carousel-step" data-dir="1" aria-label="Next pet">
                                 ${icon('chevronRight')}
                               </button>
                             </div>`
                          : '<div></div>'
                      }
                      ${
                        store.mode === 'drive'
                          ? `<button type="button" class="btn btn-sm" data-action="sync-drive" ${store.syncing ? 'disabled' : ''}>
                               ${icon('refresh')} ${store.syncing ? 'Syncing…' : 'Sync'}
                             </button>`
                          : ''
                      }
                    </div>`
                 : ''
             }

             <div class="pet-carousel" id="pet-carousel" role="list">
               ${pets
                 .map((pet) => {
                   const isSelected = activePet?.id === pet.id;
                   const alert = getPetPendingAlert(pet);
                   const photoReady = hasCustomPhoto(pet);
                   const initial = (pet.name || 'P').trim().charAt(0).toUpperCase();
                   const age = formatAge(pet.dob);
                   const subParts = [
                     pet.breed || pet.species || 'Dog',
                     age !== '—' ? age : '',
                   ].filter(Boolean);
                   const rabiesVaxNum = getLatestRabiesVaxNumber(pet);
                   const ownerRows = getOwnerRows(pet);

                   return `
                     <article
                       role="listitem"
                       class="pet-photo-card ${isSelected ? 'is-selected' : ''}"
                       data-pet-card="${escapeHtml(pet.id)}"
                     >
                       <div class="pet-photo-media">
                         <button
                           type="button"
                           class="pet-photo-hit"
                           data-action="select-or-open-pet"
                           data-pet-id="${escapeHtml(pet.id)}"
                           aria-pressed="${isSelected}"
                           aria-label="${
                             isSelected
                               ? `Open ${escapeHtml(pet.name)}'s Health Hub`
                               : `Select ${escapeHtml(pet.name)}`
                           }"
                         >
                           ${
                             photoReady
                               ? `<img class="pet-hero-img" src="${escapeHtml(pet.photoUrl)}" alt="Photo of ${escapeHtml(pet.name)}">`
                               : `<div class="pet-photo-placeholder">
                                    <div class="pet-photo-monogram">${escapeHtml(initial)}</div>
                                    <span class="pet-photo-placeholder-hint">Tap to open &amp; add photo</span>
                                  </div>`
                           }
                           ${
                             pet.passport?.microchipNumber || pet.passport?.cityLicense
                               ? `<div class="pet-photo-chip-bar" aria-label="Microchip number">
                                    <span class="pet-photo-chip-label">${pet.passport?.microchipNumber ? 'MICROCHIP' : 'LICENSE'}</span>
                                    <span class="pet-photo-chip-num tabular">${escapeHtml(pet.passport?.microchipNumber ? formatMicrochip(pet.passport.microchipNumber) : pet.passport?.cityLicense)}</span>
                                  </div>`
                               : ''
                           }
                         </button>

                         ${(() => {
                           const openQCount = (pet.vetQuestions || []).filter((q) => !q.answered).length;
                           const remPopulated = Boolean(alert && alert.count > 0);
                           const remTone = alert?.urgent ? 'is-urgent' : remPopulated ? 'is-soon' : '';
                           return `
                             <button
                               type="button"
                               class="pet-photo-corner-btn is-left ${openQCount > 0 ? 'is-populated is-question' : ''}"
                               data-action="select-pet-view"
                               data-pet-id="${escapeHtml(pet.id)}"
                               data-view="ask-vet"
                               title="${openQCount > 0 ? `${openQCount} open question${openQCount === 1 ? '' : 's'} for the vet — tap to view` : `Ask the Vet — add questions for ${escapeHtml(pet.name)}'s next visit`}"
                               aria-label="Ask the Vet for ${escapeHtml(pet.name)}${openQCount > 0 ? ` (${openQCount} open)` : ''}"
                             >
                               ${icon('helpCircle')}
                               ${openQCount > 0 ? `<span class="pet-photo-corner-count">${openQCount}</span>` : ''}
                             </button>

                             <button
                               type="button"
                               class="pet-photo-corner-btn is-right ${remPopulated ? `is-populated ${remTone}` : ''}"
                               data-action="select-pet-view"
                               data-pet-id="${escapeHtml(pet.id)}"
                               data-view="reminders"
                               title="${remPopulated ? escapeHtml(alert.summary) : `Reminders for ${escapeHtml(pet.name)} — all caught up`}"
                               aria-label="Reminders for ${escapeHtml(pet.name)}${remPopulated ? `: ${escapeHtml(alert.summary)}` : ' — all caught up'}"
                             >
                               ${icon('bell')}
                               ${remPopulated ? `<span class="pet-photo-corner-count">${alert.count}</span>` : ''}
                             </button>
                           `;
                         })()}
                       </div>

                       <button
                         type="button"
                         class="pet-photo-body pet-photo-body-btn"
                         data-action="select-or-open-pet"
                         data-pet-id="${escapeHtml(pet.id)}"
                       >
                         <div class="pet-photo-title-row">
                           <span class="pet-photo-name">${escapeHtml(pet.name)}</span>
                           <span class="badge ${isSelected ? 'badge-gold' : 'badge-neutral'}">
                             ${isSelected ? 'Open &rarr;' : 'Select'}
                           </span>
                         </div>
                         <div class="pet-photo-sub">
                           ${escapeHtml(subParts.join(' · ') || 'Tap to add breed, birthday & medical details')}
                         </div>
                         ${
                           rabiesVaxNum || pet.passport?.cityLicense
                             ? `<div class="pet-photo-id-row">
                                  ${rabiesVaxNum ? `<span><strong>Rabies Vax #:</strong> <span class="mono">${escapeHtml(rabiesVaxNum)}</span></span>` : ''}
                                  ${pet.passport?.cityLicense ? `<span><strong>License:</strong> <span class="mono">${escapeHtml(pet.passport.cityLicense)}</span></span>` : ''}
                                </div>`
                             : ''
                         }
                         <div class="pet-photo-owners">
                           <span class="pet-photo-owners-label">
                             Owners &amp; ${icon('phone', 'owners-phone-icon')}
                           </span>
                           ${
                             ownerRows.length
                               ? `<div class="pet-owners-grid">
                                    ${ownerRows
                                      .map(
                                        (row) => `
                                        <span class="pet-owner-name">${escapeHtml(row.name)}</span>
                                        <span class="pet-owner-phone tabular">${escapeHtml(row.phone || '—')}</span>`
                                      )
                                      .join('')}
                                  </div>`
                               : '<span class="field-hint">Not linked yet</span>'
                           }
                         </div>
                       </button>
                     </article>
                   `;
                 })
                 .join('')}
             </div>

             ${
               pets.length > 1
                 ? `<div class="pet-carousel-dots" role="tablist" aria-label="Choose pet">
                      ${pets
                        .map(
                          (pet) => `
                          <button
                            type="button"
                            class="pet-carousel-dot ${activePet?.id === pet.id ? 'active' : ''}"
                            data-action="select-or-open-pet"
                            data-pet-id="${escapeHtml(pet.id)}"
                            aria-label="${escapeHtml(pet.name)}"
                            aria-selected="${activePet?.id === pet.id}"
                          >${escapeHtml(pet.name)}</button>`
                        )
                        .join('')}
                    </div>`
                 : ''
             }
           </section>`
        : `<section class="card empty-state">
             <h2>Welcome to Miles &amp; Poppy</h2>
             <p style="margin-top:6px;">No pets yet. Tap <strong>+ Add Pet</strong> above to create your first pet card.</p>
             ${
               canAdd
                 ? `<button type="button" class="btn btn-primary" style="margin-top:14px;" data-action="open-modal" data-modal="pet-form">
                      ${icon('plus')} Add First Pet
                    </button>`
                 : ''
             }
           </section>`
    }
  `;
}
