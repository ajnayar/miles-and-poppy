/* ==========================================================================
   Health Hub — Clean 3-Tab Layout with Expandable / Contractable Sections:
   1. Vax. — Presently Active & Completed (expandable/contractable, 2-line cards)
   2. Vet Visits — Weight Trend (vertical dd mmm yy X-axis) & Clinical Visit History
   3. Meds. — Preventatives (-3d Given checkbox) & Medications/Allergies/Conditions
   + Primary Vet & Hospital details beneath
   ========================================================================== */

import { icon } from '../icons.js';
import { canEditPet, getActivePet } from '../store.js';
import {
  escapeHtml,
  formatDate,
  formatDateDash,
  formatWeight,
  fromStoredLbs,
  getDueStatus,
  getOtherVaccineClinics,
  isPreventativeDueWindow,
  safeMapsHref,
  safeTelHref,
  splitVaccinesActiveAndCompleted,
  todayISO,
} from '../utils.js';

function isSectionOpen(store, key, defaultOpen = true) {
  const map = store?.healthExpandedSections;
  if (map && Object.prototype.hasOwnProperty.call(map, key)) {
    return Boolean(map[key]);
  }
  return defaultOpen;
}

function renderCollapsibleCard({ key, title, subtitle = '', isOpen, actionsHtml = '', bodyHtml = '' }) {
  return `
    <section class="card">
      <div class="health-accordion-head">
        <button
          type="button"
          class="health-accordion-trigger"
          data-action="toggle-health-section"
          data-section="${escapeHtml(key)}"
          aria-expanded="${isOpen ? 'true' : 'false'}"
        >
          <span class="health-accordion-trigger-text">
            <span class="health-accordion-trigger-title">${escapeHtml(title)}</span>
            ${subtitle ? `<span class="card-subtitle">${escapeHtml(subtitle)}</span>` : ''}
          </span>
          <span class="health-accordion-caret">
            <span>${isOpen ? 'Hide' : 'Show'}</span>
            <span aria-hidden="true">${isOpen ? '▴' : '▾'}</span>
          </span>
        </button>
        ${actionsHtml ? `<div class="health-accordion-actions">${actionsHtml}</div>` : ''}
      </div>
      ${isOpen ? `<div class="health-accordion-body">${bodyHtml}</div>` : ''}
    </section>
  `;
}

export function renderHealthView(store) {
  const pet = getActivePet();
  if (!pet) {
    return `<div class="empty-state"><p>Select or add a pet to view their Health Hub.</p></div>`;
  }
  const editable = canEditPet(pet);
  const validTabs = new Set(['vaccines', 'meds', 'visits']);
  const sub = validTabs.has(store.healthSubTab) ? store.healthSubTab : 'vaccines';
  const ownersText = (pet.owners || []).length ? `Owners: ${pet.owners.join(', ')}` : 'Family Pet';
  const { active: activeVaccs } = splitVaccinesActiveAndCompleted(pet);
  const medsCount = (pet.preventatives?.length || 0) + (pet.medications?.length || 0);

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">${escapeHtml(ownersText)} · ${editable ? 'Editor' : 'View-Only'}</div>
        <h1>${escapeHtml(pet.name)}’s Health Hub</h1>
      </div>
      <div class="page-header-actions">
        <button type="button" class="btn" data-action="print-pdf" data-pdf="passport" data-pet-id="${escapeHtml(pet.id)}">
          ${icon('print')} Health PDF
        </button>
      </div>
    </header>

    <div class="subtabs" role="tablist" aria-label="Health sections">
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'vaccines'}" data-action="subtab" data-group="health" data-tab="vaccines">
        Vax. (${activeVaccs.length})
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'visits'}" data-action="subtab" data-group="health" data-tab="visits">
        Vet Visits (${pet.visits?.length || 0})
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'meds'}" data-action="subtab" data-group="health" data-tab="meds">
        Meds. (${medsCount})
      </button>
    </div>

    ${sub === 'vaccines' ? renderVaccinesTab(pet, editable, store.settings, store) : ''}
    ${sub === 'visits' ? renderVisitsTab(pet, editable, store.settings, store) : ''}
    ${sub === 'meds' ? renderMedsSection(pet, editable, store.settings, store) : ''}

    ${renderTopVetDirectoryCard(pet, editable)}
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
                 ${icon('plus')} Add Vet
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
                    ${tel ? `<a class="btn ${isER ? 'btn-danger' : 'btn-primary'}" href="${escapeHtml(tel)}">${icon('phone')} Call</a>` : ''}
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
                              <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="vets" data-item-id="${escapeHtml(v.id)}" data-label="${escapeHtml(v.clinic)}" aria-label="Delete clinic">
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

      ${
        otherClinics.length
          ? `<div class="vet-other-visited">
               <strong>Other hospitals on record:</strong> ${escapeHtml(otherClinics.join(', '))}
             </div>`
          : ''
      }
    </section>
  `;
}

function renderVaccinesTab(pet, editable, settings, store) {
  const df = settings.dateFormat;
  const completedSort = store.vaccineCompletedSort === 'type' ? 'type' : 'date';
  const { active, completed } = splitVaccinesActiveAndCompleted(pet, todayISO(), completedSort);
  const activeOpen = isSectionOpen(store, 'activeVaccs', true);
  const completedOpen = isSectionOpen(store, 'completedVaccs', false);

  const activeBody = active.length
    ? `<div class="summary-vax-list">
         ${active
           .map((v) => {
             const st = v._status;
             const badgeLabel = st.code === 'ok' ? 'Active' : st.label;
             const badgeClass = st.code === 'ok' ? 'badge-ok' : st.badgeClass;
             return `
               <div class="summary-vax-row" ${st.code === 'overdue' ? 'style="border-color: rgba(181,72,58,0.38);"' : ''}>
                 <div class="summary-vax-head">
                   <div class="summary-vax-title">
                     <strong>${escapeHtml(v.name)}</strong>
                     <span class="badge ${badgeClass}">${escapeHtml(badgeLabel)}</span>
                     ${v.isOptional ? `<span class="badge badge-neutral">Optional</span>` : ''}
                   </div>
                   ${
                     editable
                       ? `<div class="vax-inline-actions">
                            <label class="vax-give-toggle" title="Uncheck to mark Optional · Not Giving">
                              <input type="checkbox" checked data-action="toggle-vaccine-give" data-id="${escapeHtml(v.id)}">
                              <span>Give</span>
                            </label>
                            <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="vaccine-form" data-id="${escapeHtml(v.id)}" aria-label="Edit ${escapeHtml(v.name)}" title="Edit">
                              ${icon('edit')}
                            </button>
                            <button type="button" class="btn btn-sm btn-ghost btn-danger-ghost" data-action="delete-item" data-list="vaccines" data-item-id="${escapeHtml(v.id)}" data-label="${escapeHtml(v.name)}" aria-label="Delete ${escapeHtml(v.name)}" title="Delete">
                              ${icon('trash')}
                            </button>
                          </div>`
                       : ''
                   }
                 </div>
                 <div class="summary-vax-details">
                   <span class="tabular"><strong>${v.nextDueDate ? `Due ${escapeHtml(formatDateDash(v.nextDueDate))}` : 'No booster due'}</strong></span>
                   ${v.dateGiven ? `<span class="tabular">Given: ${escapeHtml(formatDate(v.dateGiven, df))}</span>` : ''}
                   ${v.vetClinic ? `<span>${escapeHtml(v.vetClinic)}</span>` : ''}
                   ${v.brand ? `<span>${escapeHtml(v.brand)}${v.lotNumber ? ` (${escapeHtml(v.lotNumber)})` : ''}</span>` : ''}
                 </div>
                 ${v.notes ? `<div class="summary-vax-notes field-hint">${escapeHtml(v.notes)}</div>` : ''}
               </div>`;
           })
           .join('')}
       </div>`
    : `<div class="empty-state"><p>No presently active vaccinations logged yet.</p></div>`;

  const completedBody = completed.length
    ? `${
        completed.length > 1
          ? `<div class="sort-pill-group" role="group" aria-label="Sort completed vaccinations" style="margin-bottom:12px;">
               <button type="button" class="chip-btn ${completedSort === 'date' ? 'active' : ''}" data-action="vaccine-completed-sort" data-sort="date">
                 By Date
               </button>
               <button type="button" class="chip-btn ${completedSort === 'type' ? 'active' : ''}" data-action="vaccine-completed-sort" data-sort="type">
                 By Type
               </button>
             </div>`
          : ''
      }
      <div class="summary-vax-list">
        ${completed
          .map((v) => {
            const isSkipped = v.giveDecision === 'skip';
            return `
              <div class="summary-vax-row">
                <div class="summary-vax-head">
                  <div class="summary-vax-title">
                    <strong>${escapeHtml(v.name)}</strong>
                    <span class="badge badge-neutral">${escapeHtml(v._completedLabel)}</span>
                    ${v.doseStage ? `<span class="badge badge-gold">${escapeHtml(v.doseStage)}</span>` : ''}
                  </div>
                  ${
                    editable
                      ? `<div class="vax-inline-actions">
                           ${
                             isSkipped
                               ? `<label class="vax-give-toggle" title="Check to re-enable Give &amp; Reminders">
                                    <input type="checkbox" data-action="toggle-vaccine-give" data-id="${escapeHtml(v.id)}">
                                    <span>Give</span>
                                  </label>`
                               : ''
                           }
                           <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="vaccine-form" data-id="${escapeHtml(v.id)}" aria-label="Edit ${escapeHtml(v.name)}" title="Edit">
                             ${icon('edit')}
                           </button>
                           <button type="button" class="btn btn-sm btn-ghost btn-danger-ghost" data-action="delete-item" data-list="vaccines" data-item-id="${escapeHtml(v.id)}" data-label="${escapeHtml(v.name)}" aria-label="Delete ${escapeHtml(v.name)}" title="Delete">
                             ${icon('trash')}
                           </button>
                         </div>`
                      : ''
                  }
                </div>
                <div class="summary-vax-details">
                  ${v.dateGiven ? `<span class="tabular"><strong>Given: ${escapeHtml(formatDate(v.dateGiven, df))}</strong></span>` : ''}
                  ${v.nextDueDate ? `<span class="tabular">Prior Due: ${escapeHtml(formatDateDash(v.nextDueDate))}</span>` : ''}
                  ${v.vetClinic ? `<span>${escapeHtml(v.vetClinic)}</span>` : ''}
                  ${v.brand ? `<span>${escapeHtml(v.brand)}${v.lotNumber ? ` (${escapeHtml(v.lotNumber)})` : ''}</span>` : ''}
                </div>
                ${v.notes ? `<div class="summary-vax-notes field-hint">${escapeHtml(v.notes)}</div>` : ''}
              </div>`;
          })
          .join('')}
      </div>`
    : `<div class="empty-state"><p>No completed vaccination history yet.</p></div>`;

  return `
    <div role="tabpanel" style="display:flex; flex-direction:column; gap:14px;">
      ${renderCollapsibleCard({
        key: 'activeVaccs',
        title: `Presently Active (${active.length})`,
        subtitle: 'Current vaccinations with upcoming due dates.',
        isOpen: activeOpen,
        actionsHtml: editable
          ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="vaccine-form">
               ${icon('plus')} Log Vaccine
             </button>`
          : '',
        bodyHtml: activeBody,
      })}

      ${renderCollapsibleCard({
        key: 'completedVaccs',
        title: `Completed (${completed.length})`,
        subtitle: 'Complete history of renewed, completed, and skipped vaccinations.',
        isOpen: completedOpen,
        bodyHtml: completedBody,
      })}
    </div>
  `;
}

function renderPreventativeGivenToggle(petId, p) {
  const win = isPreventativeDueWindow(p);
  if (!win.isRecurring) return '';
  if (win.active) {
    return `
      <label class="vax-give-toggle is-ready" title="Mark given today (auto-advances next due date without re-entering details)">
        <input type="checkbox" data-action="mark-preventative-given" data-pet-id="${escapeHtml(petId)}" data-id="${escapeHtml(p.id)}">
        <span>Given</span>
      </label>
    `;
  }
  return `
    <label class="vax-give-toggle is-disabled" title="Activates 3 days before due date (${win.days}d remaining)">
      <input type="checkbox" disabled>
      <span>Given (-3d)</span>
    </label>
  `;
}

function renderMedsSection(pet, editable, settings, store) {
  const df = settings.dateFormat;
  const prevOpen = isSectionOpen(store, 'preventatives', true);
  const medsOpen = isSectionOpen(store, 'meds', false);

  const prevBody = pet.preventatives?.length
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
                     ? `<div class="row-actions-clean">
                          ${renderPreventativeGivenToggle(pet.id, p)}
                          <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="preventative-form" data-id="${escapeHtml(p.id)}" aria-label="Edit preventative">
                            ${icon('edit')}
                          </button>
                          <button type="button" class="btn btn-sm btn-ghost btn-danger-ghost" data-action="delete-item" data-list="preventatives" data-item-id="${escapeHtml(p.id)}" data-label="${escapeHtml(p.name)}" aria-label="Delete preventative">
                            ${icon('trash')}
                          </button>
                        </div>`
                     : ''
                 }
               </div>`;
           })
           .join('')}
       </div>`
    : `<div class="empty-state"><p>No recurring preventatives added.</p></div>`;

  const medsBody = `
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
                <span>${escapeHtml(m.dosage || '')}${m.schedule ? ` · ${escapeHtml(m.schedule)}` : ''}</span>
              </div>
              ${m.notes ? `<span class="field-hint">${escapeHtml(m.notes)}</span>` : ''}
            </div>
            ${
              editable
                ? `<div class="row-actions-clean">
                     <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="med-form" data-id="${escapeHtml(m.id)}" aria-label="Edit medication">
                       ${icon('edit')}
                     </button>
                     <button type="button" class="btn btn-sm btn-ghost btn-danger-ghost" data-action="delete-item" data-list="medications" data-item-id="${escapeHtml(m.id)}" data-label="${escapeHtml(m.name)}" aria-label="Delete medication">
                       ${icon('trash')}
                     </button>
                   </div>`
                : ''
            }
          </div>`
        )
        .join('')}
    </div>
  `;

  return `
    <div role="tabpanel" style="display:flex; flex-direction:column; gap:14px;">
      ${renderCollapsibleCard({
        key: 'preventatives',
        title: `Preventatives & Dewormers (${pet.preventatives?.length || 0})`,
        subtitle: 'Heartworm, flea, tick (e.g., Simparica Trio), and deworming treatments.',
        isOpen: prevOpen,
        actionsHtml: editable
          ? `<button type="button" class="btn btn-sm btn-primary" data-action="open-modal" data-modal="preventative-form">
               ${icon('plus')} Add Preventative
             </button>`
          : '',
        bodyHtml: prevBody,
      })}

      ${renderCollapsibleCard({
        key: 'meds',
        title: `Medications, Allergies & Conditions (${pet.medications?.length || 0})`,
        subtitle: 'Prescriptions and health flags for vets and caretakers.',
        isOpen: medsOpen,
        actionsHtml: editable
          ? `<button type="button" class="btn btn-sm" data-action="open-modal" data-modal="health-flags-form">
               ${icon('edit')} Flags
             </button>
             <button type="button" class="btn btn-sm btn-primary" data-action="open-modal" data-modal="med-form">
               ${icon('plus')} Add Med
             </button>`
          : '',
        bodyHtml: medsBody,
      })}
    </div>
  `;
}

function renderWeightChartSVG(visits, settings) {
  const points = (visits || [])
    .filter((v) => v.date && v.weightLbs !== null && v.weightLbs !== undefined && v.weightLbs !== '')
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((v) => ({
      date: v.date,
      label: formatDate(v.date, 'DMY_MMM'), // always 'dd mmm yy'
      val: fromStoredLbs(v.weightLbs, settings.weightUnit),
    }));

  if (points.length < 2) {
    return `<p class="muted" style="padding:14px 0;">Log at least 2 vet visits with weight recorded to plot a weight trend chart.</p>`;
  }

  const W = 680;
  const H = 242;
  const padL = 52;
  const padR = 24;
  const padT = 24;
  const padB = 76;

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
  const xAxisY = H - padB;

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
              <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="currentColor" opacity="0.65">${t} ${escapeHtml(settings.weightUnit)}</text>
            `;
          })
          .join('')}
        <line x1="${padL}" y1="${xAxisY}" x2="${W - padR}" y2="${xAxisY}" stroke="currentColor" stroke-opacity="0.2"/>
        <polygon points="${area}" fill="url(#wtFill)"/>
        <polyline points="${poly}" fill="none" stroke="#3E6254" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        ${points
          .map((p, i) => {
            const cx = xFor(i);
            const cy = yFor(p.val);
            const labelY = xAxisY + 10;
            return `
              <circle cx="${cx}" cy="${cy}" r="5" fill="#B48A3E" stroke="#FAF7F2" stroke-width="2"/>
              <text x="${cx}" y="${cy - 10}" text-anchor="middle" font-size="11.5" font-weight="600" fill="currentColor">${p.val}</text>
              <text x="${cx}" y="${labelY}" transform="rotate(-90 ${cx.toFixed(1)} ${labelY})" text-anchor="end" dominant-baseline="middle" font-size="10.5" fill="currentColor" opacity="0.72">${escapeHtml(p.label)}</text>
            `;
          })
          .join('')}
      </svg>
    </div>
  `;
}

function renderVisitsTab(pet, editable, settings, store) {
  const df = settings.dateFormat;
  const visits = [...(pet.visits || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const chartOpen = isSectionOpen(store, 'weightChart', true);
  const visitsOpen = isSectionOpen(store, 'visits', false);

  const visitsBody = visits.length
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
                   ? `<div class="row-actions-clean">
                        <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="visit-form" data-id="${escapeHtml(v.id)}" aria-label="Edit visit">
                          ${icon('edit')}
                        </button>
                        <button type="button" class="btn btn-sm btn-ghost btn-danger-ghost" data-action="delete-item" data-list="visits" data-item-id="${escapeHtml(v.id)}" data-label="${escapeHtml(v.reason || 'Vet Visit')}" aria-label="Delete visit">
                          ${icon('trash')}
                        </button>
                      </div>`
                   : ''
               }
             </div>`
           )
           .join('')}
       </div>`
    : `<div class="empty-state"><p>No vet visits logged yet.</p></div>`;

  return `
    <div role="tabpanel" style="display:flex; flex-direction:column; gap:14px;">
      ${renderCollapsibleCard({
        key: 'weightChart',
        title: `Weight Trend (${settings.weightUnit})`,
        subtitle: 'Automatically plots every vet visit where weight is recorded.',
        isOpen: chartOpen,
        actionsHtml: editable
          ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="visit-form">
               ${icon('plus')} Log Vet Visit
             </button>`
          : '',
        bodyHtml: renderWeightChartSVG(pet.visits || [], settings),
      })}

      ${renderCollapsibleCard({
        key: 'visits',
        title: `Clinical Visit History (${visits.length})`,
        subtitle: 'Diagnoses, exam weights, and scheduled follow-ups.',
        isOpen: visitsOpen,
        bodyHtml: visitsBody,
      })}
    </div>
  `;
}
