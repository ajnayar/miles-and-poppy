/* ==========================================================================
   Complete Health Hub — Vaccines, Preventatives, Vets, Visits + Weight Chart,
   Expenses & Pet Insurance Claims
   ========================================================================== */

import { icon } from '../icons.js';
import { canEditPet, getActivePet } from '../store.js';
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  formatDateDash,
  formatWeight,
  fromStoredLbs,
  getDueStatus,
  getHealthYearTabs,
  getOtherVaccineClinics,
  getSummaryVaccines,
  getVaccinesForYearBucket,
  safeMapsHref,
  safeTelHref,
  todayISO,
} from '../utils.js';

export function renderHealthView(store) {
  const pet = getActivePet();
  if (!pet) {
    return `<div class="empty-state"><p>Select or add a pet to view their Health Hub.</p></div>`;
  }
  const editable = canEditPet(pet);
  const yearTabs = getHealthYearTabs();
  const validTabIds = new Set(['summary', 'records', ...yearTabs.map((t) => t.id)]);
  const sub = validTabIds.has(store.healthSubTab) ? store.healthSubTab : 'summary';
  const activeYearTab = yearTabs.find((t) => t.id === sub) || null;
  const ownersText = (pet.owners || []).length ? `Owners: ${pet.owners.join(', ')}` : 'Family Pet';

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">${escapeHtml(ownersText)} · ${editable ? 'Editor' : 'View-Only'}</div>
        <h1>${escapeHtml(pet.name)}’s Health Hub</h1>
      </div>
      <div class="page-header-actions">
        <button type="button" class="btn" data-action="print-pdf" data-pdf="passport" data-pet-id="${escapeHtml(pet.id)}">
          ${icon('print')} Vaccine &amp; Health PDF
        </button>
      </div>
    </header>

    ${renderTopVetDirectoryCard(pet, editable)}

    <div class="subtabs" role="tablist" aria-label="Health sections">
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'summary'}" data-action="subtab" data-group="health" data-tab="summary">
        Summary
      </button>
      ${yearTabs
        .map(
          (t) => `
        <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === t.id}" data-action="subtab" data-group="health" data-tab="${escapeHtml(t.id)}">
          ${escapeHtml(t.label)}
        </button>`
        )
        .join('')}
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'records'}" data-action="subtab" data-group="health" data-tab="records">
        Visits, Meds &amp; Finance
      </button>
    </div>

    ${sub === 'summary' ? renderSummaryTab(pet, editable, store.settings) : ''}
    ${activeYearTab ? renderYearVaccinesTab(pet, activeYearTab, editable, store.settings) : ''}
    ${sub === 'records' ? renderAllRecordsTab(pet, editable, store.settings, store) : ''}
  `;
}

function renderTopVetDirectoryCard(pet, editable) {
  const vets = pet.vets || [];
  const primaryVet = vets.find((v) => (v.role || '').toLowerCase().includes('primary')) || vets[0] || null;
  const secondaryVets = primaryVet ? vets.filter((v) => v.id !== primaryVet.id) : [];
  const otherClinics = getOtherVaccineClinics(pet);

  return `
    <section class="card vet-hero-card" aria-label="Veterinary Directory">
      <div class="card-header">
        <div>
          <div class="eyebrow">Veterinary Care &amp; Emergency Contact</div>
          <h2>Primary Vet &amp; Hospital</h2>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="vet-form">
                 ${icon('plus')} Add Vet / Clinic
               </button>`
            : ''
        }
      </div>

      ${
        primaryVet
          ? (() => {
              const isER = (primaryVet.role || '').toLowerCase().includes('emergency');
              const tel = safeTelHref(primaryVet.phone);
              const maps = safeMapsHref(primaryVet.address);
              return `
                <div class="vet-hero-primary">
                  <div style="flex:1; min-width:220px;">
                    <span class="badge ${isER ? 'badge-danger' : 'badge-gold'}">${escapeHtml(primaryVet.role || 'Primary Vet')}</span>
                    <div class="vet-hero-clinic">${escapeHtml(primaryVet.clinic)}</div>
                    ${primaryVet.name ? `<div class="vet-hero-doctor">${escapeHtml(primaryVet.name)}</div>` : ''}
                    <div class="vet-hero-meta">
                      ${primaryVet.phone ? `<span><strong>Tel:</strong> ${escapeHtml(primaryVet.phone)}</span>` : ''}
                      ${primaryVet.hours ? `<span><strong>Hours:</strong> ${escapeHtml(primaryVet.hours)}</span>` : ''}
                      ${primaryVet.address ? `<span><strong>Address:</strong> ${escapeHtml(primaryVet.address)}</span>` : ''}
                    </div>
                    ${primaryVet.notes ? `<div class="field-hint" style="margin-top:6px;">${escapeHtml(primaryVet.notes)}</div>` : ''}
                  </div>
                  <div class="vet-hero-actions">
                    ${tel ? `<a class="btn ${isER ? 'btn-danger' : 'btn-primary'}" href="${escapeHtml(tel)}">${icon('phone')} Call ${escapeHtml(primaryVet.phone)}</a>` : ''}
                    ${maps ? `<a class="btn" href="${escapeHtml(maps)}" target="_blank" rel="noopener noreferrer">${icon('mapPin')} Directions</a>` : ''}
                    ${
                      editable
                        ? `<button type="button" class="btn btn-sm" data-action="open-modal" data-modal="vet-form" data-id="${escapeHtml(primaryVet.id)}" aria-label="Edit vet">
                             ${icon('edit')} Edit
                           </button>`
                        : ''
                    }
                  </div>
                </div>
              `;
            })()
          : `<div class="empty-state" style="padding:14px;"><p>No primary vet or hospital added yet.</p></div>`
      }

      ${
        secondaryVets.length
          ? `<div class="vet-secondary-row">
               ${secondaryVets
                 .map((v) => {
                   const isER = (v.role || '').toLowerCase().includes('emergency');
                   const tel = safeTelHref(v.phone);
                   return `
                     <div class="vet-secondary-chip">
                       <span class="badge ${isER ? 'badge-danger' : 'badge-neutral'}">${escapeHtml(v.role || 'Vet')}</span>
                       <strong>${escapeHtml(v.clinic)}</strong>
                       ${v.name ? `<span class="secondary">(${escapeHtml(v.name)})</span>` : ''}
                       ${tel ? `<a class="btn btn-sm ${isER ? 'btn-danger' : ''}" href="${escapeHtml(tel)}">${icon('phone')} ${escapeHtml(v.phone)}</a>` : ''}
                       ${
                         editable
                           ? `<button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="vet-form" data-id="${escapeHtml(v.id)}" aria-label="Edit clinic">
                                ${icon('edit')}
                              </button>
                              <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="vets" data-item-id="${escapeHtml(v.id)}" aria-label="Delete clinic">
                                ${icon('trash')}
                              </button>`
                           : ''
                       }
                     </div>`;
                 })
                 .join('')}
             </div>`
          : ''
      }

      <div class="vet-other-visited">
        <strong>Other vets/hospitals visited:</strong>
        ${
          otherClinics.length
            ? escapeHtml(otherClinics.join(', '))
            : '<span class="muted">None recorded in vaccination history yet</span>'
        }
      </div>
    </section>
  `;
}

function renderSummaryTab(pet, editable, settings) {
  const df = settings.dateFormat;
  const summaryVaccines = getSummaryVaccines(pet);
  const activeVaccines = summaryVaccines.filter((v) => v._isActive);
  const expiredVaccines = summaryVaccines.filter((v) => !v._isActive);

  return `
    <section class="card" role="tabpanel">
      <div class="card-header">
        <div>
          <h2>Latest Active Vaccinations</h2>
          <p class="card-subtitle">Currently valid priority immunizations with next booster dates.</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          ${
            editable
              ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="vaccine-form">
                   ${icon('plus')} Log Vaccine
                 </button>`
              : ''
          }
          <button type="button" class="btn btn-sm" data-action="subtab" data-group="health" data-tab="records">
            All Records &rarr;
          </button>
        </div>
      </div>

      ${
        activeVaccines.length
          ? `<div class="summary-vax-list">
               ${activeVaccines
                 .map((v) => {
                   const dueSoon = v._daysLeft !== null && v._daysLeft <= 30;
                   const nextText = v.nextDueDate
                     ? `(Next on - ${escapeHtml(formatDateDash(v.nextDueDate))})`
                     : '(Completed / No booster due)';
                   return `
                     <div class="summary-vax-row">
                       <div class="record-row-main">
                         <div class="summary-vax-title">
                           <strong>${escapeHtml(v.name)}</strong>
                           <span class="badge badge-ok">Active</span>
                           ${dueSoon ? `<span class="badge badge-warn">Due in ${v._daysLeft}d</span>` : ''}
                         </div>
                         <div class="vax-next-below tabular">${nextText}</div>
                         <div class="record-row-meta">
                           ${v.dateGiven ? `<span class="tabular">Last given: ${escapeHtml(formatDate(v.dateGiven, df))}</span>` : ''}
                           ${v.vetClinic ? `<span>Clinic: ${escapeHtml(v.vetClinic)}</span>` : ''}
                           ${v.doseStage ? `<span class="badge badge-gold">${escapeHtml(v.doseStage)}</span>` : ''}
                         </div>
                       </div>
                       ${
                         editable
                           ? `<button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="vaccine-form" data-id="${escapeHtml(v.id)}" aria-label="Edit ${escapeHtml(v.name)}">
                                ${icon('edit')} Edit
                              </button>`
                           : ''
                       }
                     </div>`;
                 })
                 .join('')}
             </div>`
          : `<div class="empty-state"><p>No active vaccinations currently on file.</p></div>`
      }

      ${
        expiredVaccines.length
          ? `<div style="margin-top:16px; padding-top:12px; border-top:1px dashed var(--border-subtle);">
               <div class="eyebrow" style="color: var(--danger-text); margin-bottom:8px;">Renewal Needed (Overdue)</div>
               <div class="summary-vax-list">
                 ${expiredVaccines
                   .map((v) => {
                     const st = getDueStatus(v.nextDueDate);
                     return `
                       <div class="summary-vax-row" style="border-color: rgba(181,72,58,0.35);">
                         <div class="record-row-main">
                           <div class="summary-vax-title">
                             <strong>${escapeHtml(v.name)}</strong>
                             <span class="badge ${st.badgeClass}">${escapeHtml(st.label)}</span>
                           </div>
                           <div class="vax-next-below tabular">(Next Due Date: ${escapeHtml(formatDateDash(v.nextDueDate))})</div>
                           <div class="record-row-meta">
                             ${v.dateGiven ? `<span class="tabular">Last given: ${escapeHtml(formatDate(v.dateGiven, df))}</span>` : ''}
                             ${v.vetClinic ? `<span>Clinic: ${escapeHtml(v.vetClinic)}</span>` : ''}
                           </div>
                         </div>
                         ${
                           editable
                             ? `<button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="vaccine-form" data-id="${escapeHtml(v.id)}" aria-label="Edit ${escapeHtml(v.name)}">
                                  ${icon('edit')} Edit
                                </button>`
                             : ''
                         }
                       </div>`;
                   })
                   .join('')}
               </div>
             </div>`
          : ''
      }
    </section>

    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <div>
            <h2>Active Preventatives</h2>
            <p class="card-subtitle">Heartworm, flea, tick &amp; parasite schedule.</p>
          </div>
          ${
            editable
              ? `<button type="button" class="btn btn-sm" data-action="open-modal" data-modal="preventative-form">
                   ${icon('plus')} Add
                 </button>`
              : ''
          }
        </div>
        ${
          pet.preventatives?.length
            ? `<div class="record-list">
                 ${pet.preventatives
                   .map((p) => {
                     const st = getDueStatus(p.nextDueDate);
                     return `
                       <div class="record-row">
                         <div class="record-row-main">
                           <div class="record-row-title">
                             <span>${escapeHtml(p.name)}</span>
                             <span class="badge ${st.badgeClass}">${escapeHtml(st.label)}</span>
                           </div>
                           ${p.nextDueDate ? `<div class="vax-next-below tabular">(Next on - ${escapeHtml(formatDateDash(p.nextDueDate))})</div>` : ''}
                           <div class="record-row-meta">
                             <span>${escapeHtml(p.frequency || 'Monthly')}${p.dosage ? ` · ${escapeHtml(p.dosage)}` : ''}</span>
                           </div>
                         </div>
                       </div>`;
                   })
                   .join('')}
               </div>`
            : `<div class="empty-state"><p>No recurring preventatives added.</p></div>`
        }
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2>Allergies, Meds &amp; Flags</h2>
            <p class="card-subtitle">Quick care alerts for vets and family.</p>
          </div>
          ${
            editable
              ? `<button type="button" class="btn btn-sm" data-action="open-modal" data-modal="med-form">
                   ${icon('plus')} Add Med
                 </button>`
              : ''
          }
        </div>
        <div class="record-list">
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Known Allergies</span>
              <div>${(pet.allergies || []).length ? pet.allergies.map((a) => `<span class="badge badge-danger" style="margin:3px 4px 0 0;">${escapeHtml(a)}</span>`).join('') : '<span class="muted">None recorded</span>'}</div>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Ongoing Conditions</span>
              <div>${(pet.conditions || []).length ? pet.conditions.map((c) => `<div style="margin-top:3px;">• ${escapeHtml(c)}</div>`).join('') : '<span class="muted">None recorded</span>'}</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderYearVaccinesTab(pet, tabMeta, editable, settings) {
  const df = settings.dateFormat;
  const baseISO = todayISO();
  const currentYear = Number(baseISO.slice(0, 4));
  const list = getVaccinesForYearBucket(pet, tabMeta.bucket, baseISO);
  const heading =
    tabMeta.bucket === 'older'
      ? `Vaccinations Older Than 3 Years (${tabMeta.olderThanYear - 1} & earlier)`
      : `${tabMeta.label} Vaccinations`;
  const subtitle =
    tabMeta.bucket === 'older'
      ? 'Historical immunizations administered more than 3 years ago.'
      : `Shots given in ${tabMeta.label} as well as multi-year vaccines still active during ${tabMeta.label}.`;

  return `
    <section class="card" role="tabpanel">
      <div class="card-header">
        <div>
          <h2>${escapeHtml(heading)} (${list.length})</h2>
          <p class="card-subtitle">${escapeHtml(subtitle)}</p>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="vaccine-form">
                 ${icon('plus')} Log Vaccine
               </button>`
            : ''
        }
      </div>

      ${
        list.length
          ? `<div class="summary-vax-list">
               ${list
                 .map((v) => {
                   const showDueSoon =
                     v._yearStatusLabel === 'Active' &&
                     tabMeta.bucket === currentYear &&
                     v._daysLeft !== null &&
                     v._daysLeft <= 30;
                   const nextText = v.nextDueDate
                     ? `(Next Due Date: ${escapeHtml(formatDateDash(v.nextDueDate))})`
                     : '(No booster due)';
                   return `
                     <div class="summary-vax-row">
                       <div class="record-row-main">
                         <div class="summary-vax-title">
                           <strong>${escapeHtml(v.name)}</strong>
                           <span class="badge ${v._yearBadgeClass}">${escapeHtml(v._yearStatusLabel)}</span>
                           ${showDueSoon ? `<span class="badge badge-warn">Due in ${v._daysLeft}d</span>` : ''}
                           ${v._carriedForward ? `<span class="badge badge-gold">Given ${escapeHtml(String(v._givenYear))}</span>` : ''}
                         </div>
                         <div class="vax-next-below tabular">${nextText}</div>
                         <div class="record-row-meta">
                           ${v.dateGiven ? `<span class="tabular">Given: ${escapeHtml(formatDate(v.dateGiven, df))}</span>` : ''}
                           ${v.brand ? `<span>${escapeHtml(v.brand)}${v.lotNumber ? ` (${escapeHtml(v.lotNumber)})` : ''}</span>` : ''}
                           ${v.vetClinic ? `<span>Clinic: ${escapeHtml(v.vetClinic)}</span>` : ''}
                         </div>
                         ${v.notes ? `<div class="field-hint">${escapeHtml(v.notes)}</div>` : ''}
                       </div>
                       ${
                         editable
                           ? `<div style="display:flex; gap:4px; flex-shrink:0;">
                                <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="vaccine-form" data-id="${escapeHtml(v.id)}" aria-label="Edit ${escapeHtml(v.name)}">
                                  ${icon('edit')} Edit
                                </button>
                                <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="vaccines" data-item-id="${escapeHtml(v.id)}" aria-label="Delete ${escapeHtml(v.name)}">
                                  ${icon('trash')}
                                </button>
                              </div>`
                           : ''
                       }
                     </div>`;
                 })
                 .join('')}
             </div>`
          : `<div class="empty-state"><p>No vaccinations recorded or active for ${escapeHtml(tabMeta.label)}.</p></div>`
      }
    </section>
  `;
}

function renderAllRecordsTab(pet, editable, settings, store) {
  const sec = store.recordsSection || 'all';
  return `
    <div role="tabpanel">
      <div class="records-filter-strip" aria-label="Filter health records">
        <button type="button" class="chip-btn ${sec === 'all' ? 'active' : ''}" data-action="records-section" data-section="all">All Records</button>
        <button type="button" class="chip-btn ${sec === 'vaccines' ? 'active' : ''}" data-action="records-section" data-section="vaccines">Full Vaccine Log (${pet.vaccines?.length || 0})</button>
        <button type="button" class="chip-btn ${sec === 'meds' ? 'active' : ''}" data-action="records-section" data-section="meds">Preventatives &amp; Meds</button>
        <button type="button" class="chip-btn ${sec === 'visits' ? 'active' : ''}" data-action="records-section" data-section="visits">Visits &amp; Weight (${pet.visits?.length || 0})</button>
        <button type="button" class="chip-btn ${sec === 'expenses' ? 'active' : ''}" data-action="records-section" data-section="expenses">Finance &amp; Insurance</button>
      </div>

      ${sec === 'all' || sec === 'vaccines' ? renderVaccinesSection(pet, editable, settings) : ''}
      ${sec === 'all' || sec === 'meds' ? renderMedsSection(pet, editable, settings) : ''}
      ${sec === 'all' || sec === 'visits' ? renderVisitsTab(pet, editable, settings) : ''}
      ${sec === 'all' || sec === 'expenses' ? renderExpensesTab(pet, editable, settings) : ''}
    </div>
  `;
}

function renderVaccinesSection(pet, editable, settings) {
  const df = settings.dateFormat;
  const vaccines = [...(pet.vaccines || [])].sort((a, b) =>
    (a.nextDueDate || '9999').localeCompare(b.nextDueDate || '9999')
  );

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>Full Vaccination Log</h2>
          <p class="card-subtitle">Complete shot history with brands, lot/batch numbers, clinics, and inline editing.</p>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="vaccine-form">
                 ${icon('plus')} Log Vaccine
               </button>`
            : ''
        }
      </div>

      ${
        vaccines.length
          ? `<div class="table-wrap">
               <table class="data-table">
                 <thead>
                   <tr>
                     <th>Vaccine</th>
                     <th>Given</th>
                     <th>Next Due</th>
                     <th>Status</th>
                     <th>Brand / Lot #</th>
                     <th>Clinic / Hospital</th>
                     ${editable ? '<th></th>' : ''}
                   </tr>
                 </thead>
                 <tbody>
                   ${vaccines
                     .map((v) => {
                       const st = getDueStatus(v.nextDueDate);
                       return `
                         <tr>
                           <td>
                             <strong>${escapeHtml(v.name)}</strong>
                             ${v.doseStage ? `<div><span class="badge badge-gold" style="margin-top:3px;">${escapeHtml(v.doseStage)}</span></div>` : ''}
                             ${v.notes ? `<div class="field-hint">${escapeHtml(v.notes)}</div>` : ''}
                           </td>
                           <td class="tabular">${escapeHtml(formatDate(v.dateGiven, df))}</td>
                           <td class="tabular">${v.nextDueDate ? `<span class="vax-next-inline">(Next on - ${escapeHtml(formatDateDash(v.nextDueDate))})</span>` : '—'}</td>
                           <td><span class="badge ${st.badgeClass}">${escapeHtml(st.label)}</span></td>
                           <td>${escapeHtml(v.brand || '—')}${v.lotNumber ? ` <span class="mono muted">(${escapeHtml(v.lotNumber)})</span>` : ''}</td>
                           <td>${escapeHtml(v.vetClinic || '—')}</td>
                           ${
                             editable
                               ? `<td style="white-space:nowrap;">
                                    <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="vaccine-form" data-id="${escapeHtml(v.id)}" aria-label="Edit vaccine">
                                      ${icon('edit')}
                                    </button>
                                    <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="vaccines" data-item-id="${escapeHtml(v.id)}" aria-label="Delete vaccine">
                                      ${icon('trash')}
                                    </button>
                                  </td>`
                               : ''
                           }
                         </tr>
                       `;
                     })
                     .join('')}
                 </tbody>
               </table>
             </div>`
          : `<div class="empty-state"><p>No vaccination records yet.</p></div>`
      }
    </section>
  `;
}

function renderMedsSection(pet, editable, settings) {
  const df = settings.dateFormat;
  return `
    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <div>
            <h2>Preventatives &amp; Dewormers</h2>
            <p class="card-subtitle">Heartworm, flea, tick (e.g., Simparica Trio), and deworming treatments.</p>
          </div>
          ${
            editable
              ? `<button type="button" class="btn btn-sm btn-primary" data-action="open-modal" data-modal="preventative-form">
                   ${icon('plus')} Add Preventative
                 </button>`
              : ''
          }
        </div>
        ${
          pet.preventatives?.length
            ? `<div class="record-list">
                 ${pet.preventatives
                   .map((p) => {
                     const st = getDueStatus(p.nextDueDate);
                     return `
                       <div class="record-row">
                         <div class="record-row-main">
                           <div class="record-row-title">
                             <span>${escapeHtml(p.name)}</span>
                             <span class="badge ${st.badgeClass}">${escapeHtml(st.label)}</span>
                           </div>
                           <div class="record-row-meta">
                             <span>${escapeHtml(p.frequency || 'Monthly')}${p.dosage ? ` · ${escapeHtml(p.dosage)}` : ''}</span>
                             ${p.lastGivenDate ? `<span class="tabular">Given: ${escapeHtml(formatDate(p.lastGivenDate, df))}</span>` : ''}
                             ${p.nextDueDate ? `<span class="tabular">Next: ${escapeHtml(formatDateDash(p.nextDueDate))}</span>` : ''}
                           </div>
                           ${p.notes ? `<p class="field-hint">${escapeHtml(p.notes)}</p>` : ''}
                         </div>
                         ${
                           editable
                             ? `<div style="display:flex;gap:0.25rem;align-items:center;">
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="preventative-form" data-id="${escapeHtml(p.id)}" aria-label="Edit preventative">
                                    ${icon('edit')}
                                  </button>
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="preventatives" data-item-id="${escapeHtml(p.id)}" aria-label="Delete preventative">
                                    ${icon('trash')}
                                  </button>
                                </div>`
                             : ''
                         }
                       </div>`;
                   })
                   .join('')}
               </div>`
            : `<div class="empty-state"><p>No recurring preventatives added.</p></div>`
        }
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2>Medications, Allergies &amp; Conditions</h2>
            <p class="card-subtitle">Critical health flags for vets and family caretakers.</p>
          </div>
          ${
            editable
              ? `<div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                   <button type="button" class="btn btn-sm" data-action="open-modal" data-modal="health-flags-form">
                     ${icon('edit')} Edit Flags
                   </button>
                   <button type="button" class="btn btn-sm" data-action="open-modal" data-modal="med-form">
                     ${icon('plus')} Add Med
                   </button>
                 </div>`
              : ''
          }
        </div>
        <div class="record-list">
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Known Allergies</span>
              <div>${(pet.allergies || []).length ? pet.allergies.map((a) => `<span class="badge badge-danger" style="margin:3px 4px 0 0;">${escapeHtml(a)}</span>`).join('') : '<span class="muted">None recorded</span>'}</div>
            </div>
            ${
              editable
                ? `<button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="health-flags-form" aria-label="Edit allergies and conditions">
                     ${icon('edit')}
                   </button>`
                : ''
            }
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Ongoing Conditions &amp; Notes</span>
              <div>${(pet.conditions || []).length ? pet.conditions.map((c) => `<div style="margin-top:3px;">• ${escapeHtml(c)}</div>`).join('') : '<span class="muted">None recorded</span>'}</div>
            </div>
            ${
              editable
                ? `<button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="health-flags-form" aria-label="Edit allergies and conditions">
                     ${icon('edit')}
                   </button>`
                : ''
            }
          </div>
          ${(pet.medications || [])
            .map(
              (m) => `
              <div class="record-row">
                <div class="record-row-main">
                  <div class="record-row-title">
                    <span>${escapeHtml(m.name)}</span>
                    <span class="badge ${m.active ? 'badge-ok' : 'badge-neutral'}">${m.active ? 'Active' : 'Completed'}</span>
                  </div>
                  <div class="record-row-meta">
                    <span>${escapeHtml(m.dosage || '')} · ${escapeHtml(m.schedule || '')}</span>
                  </div>
                  ${m.notes ? `<span class="field-hint">${escapeHtml(m.notes)}</span>` : ''}
                </div>
                ${
                  editable
                    ? `<div style="display:flex;gap:0.25rem;align-items:center;">
                         <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="med-form" data-id="${escapeHtml(m.id)}" aria-label="Edit medication">
                           ${icon('edit')}
                         </button>
                         <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="medications" data-item-id="${escapeHtml(m.id)}" aria-label="Delete medication">
                           ${icon('trash')}
                         </button>
                       </div>`
                    : ''
                }
              </div>`
            )
            .join('')}
        </div>
      </section>
    </div>
  `;
}

function renderWeightChartSVG(visits, settings) {
  const points = (visits || [])
    .filter((v) => v.date && v.weightLbs !== null && v.weightLbs !== undefined && v.weightLbs !== '')
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((v) => ({
      date: v.date,
      label: formatDate(v.date, settings.dateFormat),
      val: fromStoredLbs(v.weightLbs, settings.weightUnit),
    }));

  if (points.length < 2) {
    return `<p class="muted" style="padding:14px 0;">Log at least 2 vet visits with weight recorded to plot a weight trend chart.</p>`;
  }

  const W = 680;
  const H = 195;
  const padL = 48;
  const padR = 24;
  const padT = 22;
  const padB = 34;

  const vals = points.map((p) => p.val);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const span = Math.max(2, maxV - minV);
  const yMin = Math.floor(minV - span * 0.25);
  const yMax = Math.ceil(maxV + span * 0.25);

  const xFor = (i) => padL + (i / (points.length - 1)) * (W - padL - padR);
  const yFor = (v) => padT + ((yMax - v) / (yMax - yMin || 1)) * (H - padT - padB);

  const poly = points.map((p, i) => `${xFor(i).toFixed(1)},${yFor(p.val).toFixed(1)}`).join(' ');
  const area = `${padL},${H - padB} ${poly} ${xFor(points.length - 1).toFixed(1)},${H - padB}`;

  const ticks = [yMin, Number(((yMin + yMax) / 2).toFixed(1)), yMax];

  return `
    <div class="chart-box">
      <svg class="weight-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight history chart in ${escapeHtml(settings.weightUnit)}">
        <defs>
          <linearGradient id="wtFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3E6254" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#3E6254" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        ${ticks
          .map((t) => {
            const y = yFor(t);
            return `
              <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.12" stroke-dasharray="3 4"/>
              <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="currentColor" opacity="0.6">${t} ${escapeHtml(settings.weightUnit)}</text>
            `;
          })
          .join('')}
        <polygon points="${area}" fill="url(#wtFill)"/>
        <polyline points="${poly}" fill="none" stroke="#3E6254" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        ${points
          .map((p, i) => {
            const cx = xFor(i);
            const cy = yFor(p.val);
            return `
              <circle cx="${cx}" cy="${cy}" r="5" fill="#B48A3E" stroke="#FAF7F2" stroke-width="2"/>
              <text x="${cx}" y="${cy - 10}" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor">${p.val}</text>
              <text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.65">${escapeHtml(p.label)}</text>
            `;
          })
          .join('')}
      </svg>
    </div>
  `;
}

function renderVisitsTab(pet, editable, settings) {
  const df = settings.dateFormat;
  const visits = [...(pet.visits || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>Weight Trend (${escapeHtml(settings.weightUnit)})</h2>
          <p class="card-subtitle">Automatically plots every vet visit where weight is recorded.</p>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="visit-form">
                 ${icon('plus')} Log Vet Visit
               </button>`
            : ''
        }
      </div>
      ${renderWeightChartSVG(pet.visits || [], settings)}
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2>Clinical Visit History</h2>
          <p class="card-subtitle">Diagnoses, exam weights, and scheduled follow-ups.</p>
        </div>
      </div>
      ${
        visits.length
          ? `<div class="record-list">
               ${visits
                 .map(
                   (v) => `
                   <div class="record-row">
                     <div class="record-row-main">
                       <div class="record-row-title">
                         <span>${escapeHtml(v.reason)}</span>
                         <span class="badge badge-neutral tabular">${escapeHtml(formatDate(v.date, df))}</span>
                         ${v.weightLbs ? `<span class="badge badge-gold tabular">${escapeHtml(formatWeight(v.weightLbs, settings.weightUnit))}</span>` : ''}
                       </div>
                       <div class="record-row-meta">
                         <span>${escapeHtml(v.clinic || '')} ${v.vet ? `· ${escapeHtml(v.vet)}` : ''}</span>
                         ${v.diagnosis ? `<span><strong>Summary:</strong> ${escapeHtml(v.diagnosis)}</span>` : ''}
                       </div>
                       ${
                         v.followUpDate
                           ? `<div style="margin-top:4px;"><span class="badge badge-warn">Follow-up ${escapeHtml(formatDate(v.followUpDate, df))}: ${escapeHtml(v.followUpReason || 'Recheck')}</span></div>`
                           : ''
                       }
                       ${v.notes ? `<p class="field-hint">${escapeHtml(v.notes)}</p>` : ''}
                     </div>
                     ${
                       editable
                         ? `<div style="display:flex;gap:0.25rem;align-items:center;">
                              <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="visit-form" data-id="${escapeHtml(v.id)}" aria-label="Edit visit">
                                ${icon('edit')}
                              </button>
                              <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="visits" data-item-id="${escapeHtml(v.id)}" aria-label="Delete visit">
                                ${icon('trash')}
                              </button>
                            </div>`
                         : ''
                     }
                   </div>`
                 )
                 .join('')}
             </div>`
          : `<div class="empty-state"><p>No vet visits logged yet.</p></div>`
      }
    </section>
  `;
}

function renderExpensesTab(pet, editable, settings) {
  const expenses = [...(pet.expenses || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalReimbursed = expenses.reduce((sum, e) => sum + Number(e.reimbursedAmount || 0), 0);
  const pendingCount = expenses.filter((e) => e.claimStatus === 'Pending' || e.claimStatus === 'Submitted').length;
  const netCost = Math.max(0, totalSpent - totalReimbursed);

  return `
    <section class="grid-metrics">
      <div class="metric-card">
        <span class="metric-label">Total Logged Spend</span>
        <span class="metric-value">${escapeHtml(formatCurrency(totalSpent, settings.currency))}</span>
        <span class="metric-note">${expenses.length} recorded bills</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Insurance Reimbursed</span>
        <span class="metric-value">${escapeHtml(formatCurrency(totalReimbursed, settings.currency))}</span>
        <span class="metric-note">${escapeHtml(pet.passport?.insuranceProvider || 'No insurer on file')}</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Net Out-of-Pocket</span>
        <span class="metric-value">${escapeHtml(formatCurrency(netCost, settings.currency))}</span>
        <span class="metric-note">After reimbursements</span>
      </div>
      <div class="metric-card">
        <span class="metric-label">Open Claims</span>
        <span class="metric-value">${pendingCount}</span>
        <span class="metric-note">Pending insurer decision</span>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2>Finance Ledger (Vet, Daycare, Boarding &amp; Insurance)</h2>
          <p class="card-subtitle">Automatically accounts for Daycare &amp; Grooming pack charges, vet bills, and insurance reimbursements for ${escapeHtml(pet.name)}.</p>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="expense-form">
                 ${icon('dollar')} Log Expense / Claim
               </button>`
            : ''
        }
      </div>

      ${
        expenses.length
          ? `<div class="table-wrap">
               <table class="data-table">
                 <thead>
                   <tr>
                     <th>Date</th>
                     <th>Category</th>
                     <th>Vendor &amp; Description</th>
                     <th>Amount</th>
                     <th>Claim Status</th>
                     <th>Reimbursed</th>
                     ${editable ? '<th style="text-align:right;">Actions</th>' : ''}
                   </tr>
                 </thead>
                 <tbody>
                   ${expenses
                     .map((e) => {
                       const claimBadge =
                         e.claimStatus === 'Reimbursed' || e.claimStatus === 'Approved'
                           ? 'badge-ok'
                           : e.claimStatus === 'Pending' || e.claimStatus === 'Submitted'
                             ? 'badge-warn'
                             : e.claimStatus === 'Denied'
                               ? 'badge-danger'
                               : 'badge-neutral';
                       const isDaycare = e.sourceType === 'daycarePack' || String(e.category || '').toLowerCase().includes('daycare');
                       return `
                         <tr>
                           <td class="tabular">${escapeHtml(formatDate(e.date, settings.dateFormat))}</td>
                           <td><span class="badge ${isDaycare ? 'badge-gold' : 'badge-neutral'}">${escapeHtml(e.category)}</span></td>
                           <td><strong>${escapeHtml(e.vendor)}</strong><div class="field-hint">${escapeHtml(e.description)}</div></td>
                           <td class="tabular"><strong>${escapeHtml(formatCurrency(e.amount, settings.currency))}</strong></td>
                           <td><span class="badge ${claimBadge}">${escapeHtml(e.claimStatus || 'Not Claimed')}</span></td>
                           <td class="tabular">${escapeHtml(formatCurrency(e.reimbursedAmount || 0, settings.currency))}</td>
                           ${
                             editable
                               ? `<td>
                                    <div style="display:flex;gap:0.25rem;justify-content:flex-end;align-items:center;white-space:nowrap;">
                                      <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="expense-form" data-id="${escapeHtml(e.id)}" aria-label="Edit expense" title="Edit">
                                        ${icon('edit')} Edit
                                      </button>
                                      <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="expense-repeat-form" data-id="${escapeHtml(e.id)}" title="Repeat Monthly">
                                        ${icon('calendar')} Repeat
                                      </button>
                                      <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="expenses" data-item-id="${escapeHtml(e.id)}" aria-label="Delete expense">
                                        ${icon('trash')}
                                      </button>
                                    </div>
                                  </td>`
                               : ''
                           }
                         </tr>
                       `;
                     })
                     .join('')}
                 </tbody>
               </table>
             </div>`
          : `<div class="empty-state"><p>No expenses or insurance claims logged yet.</p></div>`
      }
    </section>
  `;
}
