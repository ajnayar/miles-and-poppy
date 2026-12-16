/* ==========================================================================
   Family Pet Hub Overview — All Households, Urgent Reminders, Quick Access
   ========================================================================== */

import { icon } from '../icons.js';
import {
  canEditHousehold,
  canEditPet,
  getEditableHouseholds,
} from '../store.js';
import {
  collectReminders,
  escapeHtml,
  formatAge,
  formatDate,
  formatWeight,
  getDueStatus,
} from '../utils.js';

function getLatestWeightLbs(pet) {
  const dated = (pet.visits || [])
    .filter((v) => v.weightLbs !== null && v.weightLbs !== undefined && v.weightLbs !== '')
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return dated[0]?.weightLbs ?? null;
}

function getPetAlertSummary(pet) {
  const rems = collectReminders([pet]);
  const overdue = rems.filter((r) => r.status.code === 'overdue').length;
  const soon = rems.filter((r) => r.status.code === 'soon').length;
  if (overdue > 0) return { label: `${overdue} overdue`, badgeClass: 'badge-danger' };
  if (soon > 0) return { label: `${soon} due soon`, badgeClass: 'badge-warn' };
  return { label: 'All current', badgeClass: 'badge-ok' };
}

export function renderOverviewView(store) {
  const { pets, households, settings } = store;
  const allReminders = collectReminders(pets);
  const urgentReminders = allReminders.filter((r) => r.days !== null && r.days <= 14);
  const editableHouseholds = getEditableHouseholds();

  const groupedByHousehold = households.map((hh) => ({
    household: hh,
    pets: pets.filter((p) => p.householdId === hh.id),
  }));

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">Family Pet Hub</div>
        <h1>Our Family’s Dogs &amp; Pets</h1>
        <p class="secondary" style="margin-top:4px;">
          ${pets.length} pet${pets.length === 1 ? '' : 's'} across ${households.length} household${households.length === 1 ? '' : 's'} ·
          Everyone can view all passports &amp; care guides; Drive enforces edit rights per household.
        </p>
      </div>
      <div class="page-header-actions">
        ${
          editableHouseholds.length
            ? `<button type="button" class="btn btn-primary" data-action="open-modal" data-modal="pet-form">
                 ${icon('plus')} Add Pet
               </button>`
            : ''
        }
        ${
          store.mode === 'drive'
            ? `<button type="button" class="btn" data-action="sync-drive" ${store.syncing ? 'disabled' : ''}>
                 ${icon('refresh')} ${store.syncing ? 'Syncing…' : 'Sync Drive'}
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
               Common fixes: (1) On Google’s sign-in screen, check the box for <strong>“See, edit, create, and delete all of your Google Drive files”</strong>, and (2) verify <strong>Google Drive API</strong> is enabled in your Google Cloud project.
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
               Create a shared Google Drive folder named <strong>${escapeHtml(settings.rootFolderName)}</strong> with a subfolder for each household (e.g., <code>Our-Household</code>, <code>Sister-Family</code>), or ask the family owner to share it with your Google account.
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
      store.mode === 'drive' && !store.lastSyncError && store.driveRootFound && households.length === 0
        ? `<div class="card">
             <h2>No Household Subfolders Loaded Yet</h2>
             <p class="secondary" style="margin-top:6px;">
               Tap <strong>Reconnect &amp; Grant Drive Access</strong> below to refresh your Google Drive permissions and pull <code>Our-Household</code>, <code>Sister-Family</code>, and <code>Parents-Household</code> from <code>${escapeHtml(settings.rootFolderName)}</code>.
             </p>
             <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
               <button type="button" class="btn btn-primary btn-sm" data-action="reconnect-drive" ${store.syncing ? 'disabled' : ''}>
                 ${icon('cloud')} Reconnect &amp; Grant Drive Access
               </button>
             </div>
           </div>`
        : ''
    }

    ${
      store.mode === 'demo'
        ? `<section class="card" aria-label="Demo Permission Simulator">
             <div class="card-header" style="margin-bottom:8px;">
               <div>
                 <h3>Interactive Family Permission Simulator</h3>
                 <p class="card-subtitle">Preview how Google Drive’s two-tier household permissions behave for different family members.</p>
               </div>
             </div>
             <div style="display:flex; gap:8px; flex-wrap:wrap;">
               <button type="button" class="btn btn-sm ${store.demoRoleSim === 'owner' ? 'btn-primary' : ''}" data-action="demo-role" data-role="owner">
                 You &amp; Spouse (Edit Our Dogs · View Sister’s)
               </button>
               <button type="button" class="btn btn-sm ${store.demoRoleSim === 'sister' ? 'btn-primary' : ''}" data-action="demo-role" data-role="sister">
                 Sister &amp; BIL (Edit Luna · View Your Dogs)
               </button>
               <button type="button" class="btn btn-sm ${store.demoRoleSim === 'sitter' ? 'btn-primary' : ''}" data-action="demo-role" data-role="sitter">
                 Parents Dogsitting (Temp Editor on Our Dogs)
               </button>
             </div>
           </section>`
        : ''
    }

    <section class="grid-metrics" aria-label="Family summary metrics">
      <div class="metric-card">
        <span class="metric-label">Family Pets</span>
        <span class="metric-value">${pets.length}</span>
        <span class="metric-note">${households.length} connected households</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Due Within 14 Days</span>
        <span class="metric-value">${urgentReminders.length}</span>
        <span class="metric-note">${allReminders.filter((r) => r.status.code === 'overdue').length} overdue items</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Upcoming Trips</span>
        <span class="metric-value">${pets.reduce((n, p) => n + (p.travelPlans?.length || 0), 0)}</span>
        <span class="metric-note">International travel checklists</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Offline Travel Pack</span>
        <span class="metric-value">${store.pinnedDocIds.size}</span>
        <span class="metric-note">Pinned document scans</span>
      </div>
    </section>

    ${
      urgentReminders.length
        ? `<section class="card" aria-label="Upcoming action items">
             <div class="card-header">
               <div>
                 <h2>Attention Needed Soon</h2>
                 <p class="card-subtitle">Vaccines, preventatives, vet follow-ups, and travel deadlines in the next 14 days.</p>
               </div>
               <button type="button" class="btn btn-sm" data-action="nav" data-view="reminders">View All Reminders</button>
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
                         ${r.notes ? `<span>${escapeHtml(r.notes)}</span>` : ''}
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

    ${groupedByHousehold
      .map(({ household, pets: hhPets }) => {
        const editable = canEditHousehold(household.id);
        return `
          <section aria-label="${escapeHtml(household.name)}">
            <div class="page-header" style="margin-bottom: 12px;">
              <div>
                <h2 style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                  ${escapeHtml(household.name)}
                  <span class="badge ${editable ? 'badge-ok' : 'badge-neutral'}">
                    ${editable ? 'Editor Access' : 'View-Only'}
                  </span>
                </h2>
                <p class="card-subtitle">${escapeHtml(household.ownerLabel || '')} · Drive folder: <code>${escapeHtml(household.folderName || household.name)}</code></p>
              </div>
              ${
                editable
                  ? `<button type="button" class="btn btn-sm" data-action="open-modal" data-modal="pet-form" data-household-id="${escapeHtml(household.id)}">
                       ${icon('plus')} Add Pet to ${escapeHtml(household.name)}
                     </button>`
                  : ''
              }
            </div>

            ${
              hhPets.length
                ? `<div class="grid-2">
                     ${hhPets
                       .map((pet) => {
                         const alert = getPetAlertSummary(pet);
                         const latestWeight = getLatestWeightLbs(pet);
                         const rabies = (pet.vaccines || []).find((v) =>
                           (v.name || '').toLowerCase().includes('rabies')
                         );
                         const rabiesStatus = rabies ? getDueStatus(rabies.nextDueDate) : null;
                         return `
                           <article class="pet-card">
                             <div class="pet-card-top">
                               <img
                                 class="pet-card-avatar"
                                 src="${escapeHtml(pet.photoUrl || './assets/icons/icon.svg')}"
                                 alt="Portrait of ${escapeHtml(pet.name)}"
                                 width="68"
                                 height="68"
                               >
                               <div class="pet-card-info">
                                 <div class="pet-card-name">
                                   ${escapeHtml(pet.name)}
                                   <span class="badge ${alert.badgeClass}">${escapeHtml(alert.label)}</span>
                                 </div>
                                 <div class="pet-card-breed">
                                   ${escapeHtml(pet.breed || pet.species || 'Dog')} · ${escapeHtml(pet.sex || '—')}
                                 </div>
                                 <div class="pet-card-chips" style="margin-top:6px;">
                                   <span class="badge badge-gold">${escapeHtml(pet.passport?.passportNumber || 'No Passport #')}</span>
                                   ${canEditPet(pet) ? '' : '<span class="badge badge-neutral">Read-Only</span>'}
                                 </div>
                               </div>
                             </div>

                             <div class="pet-card-stats">
                               <div class="pet-mini-stat">
                                 <span class="pet-mini-label">Age</span>
                                 <span class="pet-mini-val">${escapeHtml(formatAge(pet.dob))}</span>
                               </div>
                               <div class="pet-mini-stat">
                                 <span class="pet-mini-label">Weight</span>
                                 <span class="pet-mini-val">${escapeHtml(formatWeight(latestWeight, settings.weightUnit))}</span>
                               </div>
                               <div class="pet-mini-stat">
                                 <span class="pet-mini-label">Rabies</span>
                                 <span class="pet-mini-val">${escapeHtml(rabiesStatus ? rabiesStatus.label : 'Missing')}</span>
                               </div>
                             </div>

                             <div class="pet-card-actions">
                               <button type="button" class="btn btn-primary btn-sm" data-action="select-pet-view" data-pet-id="${escapeHtml(pet.id)}" data-view="passport">
                                 ${icon('passport')} Passport
                               </button>
                               <button type="button" class="btn btn-sm" data-action="select-pet-view" data-pet-id="${escapeHtml(pet.id)}" data-view="health">
                                 ${icon('heart')} Health
                               </button>
                               <button type="button" class="btn btn-sm" data-action="select-pet-view" data-pet-id="${escapeHtml(pet.id)}" data-view="boarding">
                                 ${icon('boarding')} Care &amp; Boarding
                               </button>
                               <button type="button" class="btn btn-sm btn-ghost" data-action="print-pdf" data-pdf="passport" data-pet-id="${escapeHtml(pet.id)}" title="Print or save PDF">
                                 ${icon('print')} PDF
                               </button>
                             </div>
                           </article>
                         `;
                       })
                       .join('')}
                   </div>`
                : `<div class="empty-state">
                     <p>No pets added in <strong>${escapeHtml(household.name)}</strong> yet.</p>
                     ${
                       editable
                         ? `<button type="button" class="btn btn-sm btn-primary" data-action="open-modal" data-modal="pet-form" data-household-id="${escapeHtml(household.id)}">
                              ${icon('plus')} Create First Pet Page
                            </button>`
                         : '<p class="field-hint">Members of this household can add their own pets once they sign in.</p>'
                     }
                   </div>`
            }
          </section>
        `;
      })
      .join('')}
  `;
}
