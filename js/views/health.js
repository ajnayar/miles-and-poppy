/* ==========================================================================
   Health Hub — Clean, Flat 3-Tab Layout (Zero Nested Sub-Tabs):
   1. Vaccinations — Divided strictly into "Presently Active" & "Completed"
   2. Medications & Preventatives — Preventatives (-3d Given checkbox) & Meds
   3. Vet Visits — Weight Trend Chart & Clinical Visit History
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

    ${renderTopVetDirectoryCard(pet, editable)}

    <div class="subtabs" role="tablist" aria-label="Health sections">
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'vaccines'}" data-action="subtab" data-group="health" data-tab="vaccines">
        Vaccinations (${activeVaccs.length} Active)
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'meds'}" data-action="subtab" data-group="health" data-tab="meds">
        Medications (${medsCount})
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'visits'}" data-action="subtab" data-group="health" data-tab="visits">
        Vet Visits (${pet.visits?.length || 0})
      </button>
    </div>

    ${sub === 'vaccines' ? renderVaccinesTab(pet, editable, store.settings, store) : ''}
    ${sub === 'meds' ? renderMedsSection(pet, editable, store.settings) : ''}
    ${sub === 'visits' ? renderVisitsTab(pet, editable, store.settings) : ''}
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

  return `
    <div role="tabpanel" style="display:flex; flex-direction:column; gap:18px;">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 style="display:flex; align-items:center; gap:8px;">
              Presently Active
              <span class="badge badge-ok">${active.length}</span>
            </h2>
            <p class="card-subtitle">Current vaccinations with upcoming due dates.</p>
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
          active.length
            ? `<div class="summary-vax-list">
                 ${active
                   .map((v) => {
                     const st = v._status;
                     const badgeLabel =
                       st.code === 'ok'
                         ? 'Active'
                         : st.label;
                     const badgeClass =
                       st.code === 'ok'
                         ? 'badge-ok'
                         : st.badgeClass;
                     return `
                       <div class="summary-vax-row" ${st.code === 'overdue' ? 'style="border-color: rgba(181,72,58,0.38);"' : ''}>
                         <div class="record-row-main">
                           <div class="summary-vax-title">
                             <strong>${escapeHtml(v.name)}</strong>
                             <span class="badge ${badgeClass}">${escapeHtml(badgeLabel)}</span>
                             ${v.isOptional ? `<span class="badge badge-neutral">Optional</span>` : ''}
                           </div>
                           <div class="vax-next-below tabular">
                             ${v.nextDueDate ? `Due ${escapeHtml(formatDateDash(v.nextDueDate))}` : 'No booster due'}
                           </div>
                           <div class="record-row-meta">
                             ${v.dateGiven ? `<span class="tabular">Given: ${escapeHtml(formatDate(v.dateGiven, df))}</span>` : ''}
                             ${v.vetClinic ? `<span>${escapeHtml(v.vetClinic)}</span>` : ''}
                             ${v.brand ? `<span>${escapeHtml(v.brand)}${v.lotNumber ? ` (${escapeHtml(v.lotNumber)})` : ''}</span>` : ''}
                           </div>
                           ${v.notes ? `<div class="field-hint">${escapeHtml(v.notes)}</div>` : ''}
                         </div>
                         ${
                           editable
                             ? `<div class="row-actions-clean">
                                  <label class="vax-give-toggle" title="Uncheck to mark Optional · Not Giving">
                                    <input type="checkbox" checked data-action="toggle-vaccine-give" data-id="${escapeHtml(v.id)}">
                                    <span>Give</span>
                                  </label>
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="vaccine-form" data-id="${escapeHtml(v.id)}" aria-label="Edit ${escapeHtml(v.name)}">
                                    ${icon('edit')} Edit
                                  </button>
                                  <button type="button" class="btn btn-sm btn-ghost btn-danger-ghost" data-action="delete-item" data-list="vaccines" data-item-id="${escapeHtml(v.id)}" data-label="${escapeHtml(v.name)}" aria-label="Delete ${escapeHtml(v.name)}">
                                    ${icon('trash')}
                                  </button>
                                </div>`
                             : ''
                         }
                       </div>`;
                   })
                   .join('')}
               </div>`
            : `<div class="empty-state"><p>No presently active vaccinations logged yet.</p></div>`
        }
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 style="display:flex; align-items:center; gap:8px;">
              Completed
              <span class="badge badge-neutral">${completed.length}</span>
            </h2>
            <p class="card-subtitle">Complete history of renewed, completed, and skipped vaccinations.</p>
          </div>
          ${
            completed.length > 1
              ? `<div class="sort-pill-group" role="group" aria-label="Sort completed vaccinations">
                   <button type="button" class="chip-btn ${completedSort === 'date' ? 'active' : ''}" data-action="vaccine-completed-sort" data-sort="date">
                     By Date
                   </button>
                   <button type="button" class="chip-btn ${completedSort === 'type' ? 'active' : ''}" data-action="vaccine-completed-sort" data-sort="type">
                     By Type
                   </button>
                 </div>`
              : ''
          }
        </div>

        ${
          completed.length
            ? `<div class="summary-vax-list">
                 ${completed
                   .map((v) => {
                     const isSkipped = v.giveDecision === 'skip';
                     return `
                       <div class="summary-vax-row">
                         <div class="record-row-main">
                           <div class="summary-vax-title">
                             <strong>${escapeHtml(v.name)}</strong>
                             <span class="badge badge-neutral">${escapeHtml(v._completedLabel)}</span>
                             ${v.doseStage ? `<span class="badge badge-gold">${escapeHtml(v.doseStage)}</span>` : ''}
                           </div>
                           <div class="record-row-meta">
                             ${v.dateGiven ? `<span class="tabular"><strong>Given:</strong> ${escapeHtml(formatDate(v.dateGiven, df))}</span>` : ''}
                             ${v.nextDueDate ? `<span class="tabular">Prior Due: ${escapeHtml(formatDateDash(v.nextDueDate))}</span>` : ''}
                             ${v.vetClinic ? `<span>${escapeHtml(v.vetClinic)}</span>` : ''}
                             ${v.brand ? `<span>${escapeHtml(v.brand)}${v.lotNumber ? ` (${escapeHtml(v.lotNumber)})` : ''}</span>` : ''}
                           </div>
                           ${v.notes ? `<div class="field-hint">${escapeHtml(v.notes)}</div>` : ''}
                         </div>
                         ${
                           editable
                             ? `<div class="row-actions-clean">
                                  ${
                                    isSkipped
                                      ? `<label class="vax-give-toggle" title="Check to re-enable Give &amp; Reminders">
                                           <input type="checkbox" data-action="toggle-vaccine-give" data-id="${escapeHtml(v.id)}">
                                           <span>Give</span>
                                         </label>`
                                      : ''
                                  }
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="vaccine-form" data-id="${escapeHtml(v.id)}" aria-label="Edit ${escapeHtml(v.name)}">
                                    ${icon('edit')} Edit
                                  </button>
                                  <button type="button" class="btn btn-sm btn-ghost btn-danger-ghost" data-action="delete-item" data-list="vaccines" data-item-id="${escapeHtml(v.id)}" data-label="${escapeHtml(v.name)}" aria-label="Delete ${escapeHtml(v.name)}">
                                    ${icon('trash')}
                                  </button>
                                </div>`
                             : ''
                         }
                       </div>`;
                   })
                   .join('')}
               </div>`
            : `<div class="empty-state"><p>No completed vaccination history yet.</p></div>`
        }
      </section>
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

function renderMedsSection(pet, editable, settings) {
  const df = settings.dateFormat;
  return `
    <div class="grid-2" role="tabpanel">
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
            : `<div class="empty-state"><p>No recurring preventatives added.</p></div>`
        }
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2>Medications, Allergies &amp; Conditions</h2>
            <p class="card-subtitle">Prescriptions and health flags for vets and caretakers.</p>
          </div>
          ${
            editable
              ? `<div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                   <button type="button" class="btn btn-sm" data-action="open-modal" data-modal="health-flags-form">
                     ${icon('edit')} Edit Flags
                   </button>
                   <button type="button" class="btn btn-sm btn-primary" data-action="open-modal" data-modal="med-form">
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
    <div role="tabpanel" style="display:flex; flex-direction:column; gap:18px;">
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
            : `<div class="empty-state"><p>No vet visits logged yet.</p></div>`
        }
      </section>
    </div>
  `;
}
