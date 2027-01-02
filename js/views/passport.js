/* ==========================================================================
   Auto-Generated Live Pet Passport + Travel Compliance + Document Vault
   Dynamically generated and updated from all entered profile, owner, vet,
   weight, allergy, vaccination, and titer data.
   ========================================================================== */

import { icon } from '../icons.js';
import { canEditPet, getActivePet } from '../store.js';
import {
  buildPassportMRZ,
  computeTravelWindows,
  escapeHtml,
  formatAge,
  formatDate,
  formatMicrochip,
  formatWeight,
  getDueStatus,
  getEffectivePassportId,
  getEffectiveVaccineStatus,
  getLatestVaccineByFamily,
  safeTelHref,
  splitVaccinesActiveAndCompleted,
} from '../utils.js';

function getLatestWeightLbs(pet) {
  const dated = [...(pet.visits || [])]
    .filter((v) => v.weightLbs !== null && v.weightLbs !== undefined && v.weightLbs !== '')
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return dated[0]?.weightLbs ?? null;
}

export function renderPassportView(store) {
  const pet = getActivePet();
  if (!pet) {
    return `<div class="empty-state"><p>Select or add a pet to open their Pet Passport.</p></div>`;
  }

  const editable = canEditPet(pet);
  const sub = store.passportSubTab || 'booklet';
  const df = store.settings.dateFormat;
  const ownersText = (pet.owners || []).length ? `Owners: ${pet.owners.join(', ')}` : 'Family Pet';

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">${escapeHtml(ownersText)} · ${editable ? 'Editor' : 'View-Only'}</div>
        <h1>${escapeHtml(pet.name)}’s Pet Passport</h1>
      </div>
      <div class="page-header-actions">
        <button type="button" class="btn" data-action="nav" data-view="overview">
          ${icon('arrowLeft')} Family Hub
        </button>
        <button type="button" class="btn" data-action="print-pdf" data-pdf="passport" data-pet-id="${escapeHtml(pet.id)}">
          ${icon('print')} Export Passport PDF
        </button>
        ${
          editable
            ? `<button type="button" class="btn btn-primary" data-action="open-modal" data-modal="pet-form" data-pet-id="${escapeHtml(pet.id)}">
                 ${icon('edit')} Edit Details
               </button>`
            : ''
        }
      </div>
    </header>

    <div class="subtabs" role="tablist" aria-label="Passport sections">
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'booklet'}" data-action="subtab" data-group="passport" data-tab="booklet">
        Auto-Generated Passport
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'travel'}" data-action="subtab" data-group="passport" data-tab="travel">
        Travel Compliance (${pet.travelPlans?.length || 0})
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'vault'}" data-action="subtab" data-group="passport" data-tab="vault">
        Document Vault (${pet.documents?.length || 0})
      </button>
    </div>

    ${sub === 'booklet' ? renderBookletTab(pet, editable, store.settings) : ''}
    ${sub === 'travel' ? renderTravelTab(pet, editable, df) : ''}
    ${sub === 'vault' ? renderVaultTab(pet, editable, store) : ''}
  `;
}

function renderBookletTab(pet, editable, settings) {
  const df = settings.dateFormat;
  const pp = pet.passport || {};
  const mrz = buildPassportMRZ(pet);
  const passportId = getEffectivePassportId(pet);
  const isManualPassport = Boolean(String(pp.passportNumber || '').trim());
  const latestWeight = getLatestWeightLbs(pet);
  const ownersList = (pet.owners || []).length
    ? pet.owners.join(', ')
    : pp.ownerPrimary || 'Not linked yet';
  const primaryVet =
    (pet.vets || []).find((v) => (v.role || '').toLowerCase().includes('primary')) ||
    (pet.vets || [])[0];
  const erVet = (pet.vets || []).find((v) => (v.role || '').toLowerCase().includes('emergency'));
  const { active: activeVaccines, completed: completedVaccines } = splitVaccinesActiveAndCompleted(pet);
  const totalVaccines = activeVaccines.length + completedVaccines.length;
  const hasPhoto = Boolean(pet.photoUrl && !String(pet.photoUrl).endsWith('icon.svg'));
  const updatedStr = pet.updatedAt
    ? formatDate(pet.updatedAt.slice(0, 10), df)
    : formatDate(pp.issueDate, df);

  // Quick-fill prompts for missing core items
  const missingPrompts = [];
  if (editable && !hasPhoto) {
    missingPrompts.push({ label: '+ Add Photo', modal: 'pet-form', petId: pet.id });
  }
  if (editable && !pp.microchipNumber) {
    missingPrompts.push({ label: '+ Add Microchip #', modal: 'pet-form', petId: pet.id });
  }
  if (editable && !totalVaccines) {
    missingPrompts.push({ label: '+ Log First Vaccine', modal: 'vaccine-form', petId: '' });
  }
  if (editable && !primaryVet) {
    missingPrompts.push({ label: '+ Add Primary Vet', modal: 'vet-form', petId: '' });
  }

  return `
    <div class="passport-auto-strip">
      <div>
        <strong>Auto-Generated Digital Pet Passport</strong> · Automatically compiled and kept up to date whenever you enter profile, microchip, owner, weight, vet, or vaccination details.
        ${updatedStr !== '—' ? `<span class="muted"> (Updated ${escapeHtml(updatedStr)})</span>` : ''}
      </div>
      ${
        missingPrompts.length
          ? `<div style="display:flex; gap:6px; flex-wrap:wrap;">
               ${missingPrompts
                 .map(
                   (m) => `
                   <button type="button" class="btn btn-sm" data-action="open-modal" data-modal="${m.modal}" ${m.petId ? `data-pet-id="${escapeHtml(m.petId)}"` : ''}>
                     ${escapeHtml(m.label)}
                   </button>`
                 )
                 .join('')}
             </div>`
          : '<span class="badge badge-ok">Passport Complete</span>'
      }
    </div>

    <section class="passport-booklet" aria-label="Auto-Generated Pet Passport">
      <div class="passport-cover-bar">
        <div class="passport-cover-title">
          <img src="./assets/icons/icon.svg" alt="" width="38" height="38">
          <div>
            <div class="passport-kicker">${isManualPassport ? 'Official Companion Animal Passport' : 'Digital Family Pet Passport · Auto-Generated'}</div>
            <div class="passport-doc-name">${escapeHtml(pet.name)}${pet.breed ? ` — ${escapeHtml(pet.breed)}` : ''}</div>
          </div>
        </div>
        <div class="passport-number-block">
          <div class="passport-number-label">${isManualPassport ? 'Passport No.' : 'Auto Document ID'} · ${escapeHtml(pp.issuingCountry || 'USA')}</div>
          <div class="passport-number-val">${escapeHtml(passportId)}</div>
        </div>
      </div>

      <div class="passport-spread">
        <div class="passport-photo-col">
          ${
            hasPhoto
              ? `<img class="passport-photo" src="${escapeHtml(pet.photoUrl)}" alt="Passport photograph of ${escapeHtml(pet.name)}" width="184" height="184">`
              : `<div class="passport-photo" style="display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,#162B41,#2D4E42);color:#E5C882;font-family:var(--font-serif);font-size:3.2rem;font-weight:700;">
                   ${escapeHtml((pet.name || 'P').charAt(0).toUpperCase())}
                 </div>`
          }
          <div class="passport-stamp">
            ${escapeHtml(pet.species || 'Dog')} · ${escapeHtml(formatAge(pet.dob))}
          </div>
        </div>

        <div class="passport-fields">
          <div class="p-field">
            <span class="p-label">Name</span>
            <span class="p-value">${escapeHtml(pet.name)}</span>
          </div>
          <div class="p-field">
            <span class="p-label">Species / Breed</span>
            <span class="p-value">${escapeHtml(pet.species || 'Dog')}${pet.breed ? ` · ${escapeHtml(pet.breed)}` : ''}</span>
          </div>
          <div class="p-field">
            <span class="p-label">Sex</span>
            <span class="p-value">${escapeHtml(pet.sex || '—')}</span>
          </div>
          <div class="p-field">
            <span class="p-label">Date of Birth</span>
            <span class="p-value tabular">${escapeHtml(formatDate(pet.dob, df))}</span>
          </div>
          <div class="p-field">
            <span class="p-label">Latest Weight</span>
            <span class="p-value tabular">${escapeHtml(formatWeight(latestWeight, settings.weightUnit))}</span>
          </div>
          <div class="p-field">
            <span class="p-label">Coat Color</span>
            <span class="p-value">${escapeHtml(pet.coatColor || '—')}</span>
          </div>
          <div class="p-field span-3">
            <span class="p-label">Registered Owner(s)</span>
            <span class="p-value">${escapeHtml(ownersList)}${pp.ownerPhone ? ` · ${escapeHtml(pp.ownerPhone)}` : ''}</span>
          </div>
          ${
            pet.markings
              ? `<div class="p-field span-3">
                   <span class="p-label">Distinguishing Markings</span>
                   <span class="p-value">${escapeHtml(pet.markings)}</span>
                 </div>`
              : ''
          }
          <div class="p-field span-2">
            <span class="p-label">ISO Microchip / Transponder No.</span>
            <span class="p-value mono">${escapeHtml(formatMicrochip(pp.microchipNumber) || 'Not entered yet')}</span>
          </div>
          <div class="p-field">
            <span class="p-label">Implant Date</span>
            <span class="p-value tabular">${escapeHtml(formatDate(pp.microchipDate, df))}</span>
          </div>
          <div class="p-field span-2">
            <span class="p-label">Microchip Registry &amp; Location</span>
            <span class="p-value">${escapeHtml([pp.microchipRegistry, pp.microchipLocation].filter(Boolean).join(' · ') || '—')}</span>
          </div>
          <div class="p-field">
            <span class="p-label">License / Insurance</span>
            <span class="p-value">${escapeHtml([pp.insuranceProvider, pp.cityLicense].filter(Boolean).join(' · ') || '—')}</span>
          </div>
        </div>
      </div>

      <!-- Live Auto-Synced Vaccination Stamp Section inside the Passport -->
      <div class="passport-section-divider">
        <div class="card-header" style="margin-bottom:10px;">
          <div>
            <div class="p-label">Section IV · Auto-Synced Vaccination Record</div>
            <h3 style="margin-top:2px;">Active Immunizations (${activeVaccines.length})</h3>
          </div>
          ${
            editable
              ? `<button type="button" class="btn btn-sm" data-action="open-modal" data-modal="vaccine-form">
                   ${icon('plus')} Log Vaccine
                 </button>`
              : ''
          }
        </div>
        ${
          activeVaccines.length
            ? `<div class="table-wrap">
                 <table class="data-table">
                   <thead>
                     <tr>
                       <th>Vaccine</th>
                       <th>Given</th>
                       <th>Valid Until</th>
                       <th>Status</th>
                       <th>Brand / Lot #</th>
                       <th>Veterinarian / Clinic</th>
                     </tr>
                   </thead>
                   <tbody>
                     ${activeVaccines
                       .map((v) => {
                         const st = v._status;
                         const badgeLabel = st.code === 'ok' ? 'Active' : st.label;
                         const badgeClass = st.code === 'ok' ? 'badge-ok' : st.badgeClass;
                         return `
                           <tr>
                             <td>
                               <strong>${escapeHtml(v.name)}</strong>
                               ${v.isOptional ? `<span class="badge badge-neutral" style="margin-left:4px;">Optional</span>` : ''}
                               ${v.doseStage ? `<div class="field-hint">${escapeHtml(v.doseStage)}</div>` : ''}
                             </td>
                             <td class="tabular">${escapeHtml(formatDate(v.dateGiven, df))}</td>
                             <td class="tabular">${v.nextDueDate ? escapeHtml(formatDate(v.nextDueDate, df)) : '—'}</td>
                             <td><span class="badge ${badgeClass}">${escapeHtml(badgeLabel)}</span></td>
                             <td>${escapeHtml(v.brand || '—')}${v.lotNumber ? ` <span class="mono muted">(${escapeHtml(v.lotNumber)})</span>` : ''}</td>
                             <td>${escapeHtml(v.vetClinic || '—')}</td>
                           </tr>
                         `;
                       })
                       .join('')}
                   </tbody>
                 </table>
               </div>`
            : `<p class="muted" style="font-size:0.88rem;">No active vaccinations currently on file — add any vaccine in the Health Hub or via <strong>+ Log Vaccine</strong> and it will automatically stamp onto this passport.</p>`
        }

        ${
          completedVaccines.length
            ? `<details class="passport-completed-details">
                 <summary class="passport-completed-summary">
                   <span>Completed &amp; Past Vaccinations (${completedVaccines.length})</span>
                   <span class="passport-completed-hint" aria-hidden="true"></span>
                 </summary>
                 <div class="table-wrap" style="margin-top:10px;">
                   <table class="data-table">
                     <thead>
                       <tr>
                         <th>Vaccine</th>
                         <th>Given</th>
                         <th>Prior Valid Until</th>
                         <th>Status</th>
                         <th>Brand / Lot #</th>
                         <th>Veterinarian / Clinic</th>
                       </tr>
                     </thead>
                     <tbody>
                       ${completedVaccines
                         .map((v) => {
                           return `
                             <tr>
                               <td>
                                 <strong>${escapeHtml(v.name)}</strong>
                                 ${v.doseStage ? `<div class="field-hint">${escapeHtml(v.doseStage)}</div>` : ''}
                               </td>
                               <td class="tabular">${escapeHtml(formatDate(v.dateGiven, df))}</td>
                               <td class="tabular">${v.nextDueDate ? escapeHtml(formatDate(v.nextDueDate, df)) : '—'}</td>
                               <td><span class="badge badge-neutral">${escapeHtml(v._completedLabel)}</span></td>
                               <td>${escapeHtml(v.brand || '—')}${v.lotNumber ? ` <span class="mono muted">(${escapeHtml(v.lotNumber)})</span>` : ''}</td>
                               <td>${escapeHtml(v.vetClinic || '—')}</td>
                             </tr>
                           `;
                         })
                         .join('')}
                     </tbody>
                   </table>
                 </div>
               </details>`
            : ''
        }
      </div>

      <div class="passport-mrz" aria-label="Machine readable passport summary">
        <div>${escapeHtml(mrz.line1)}</div>
        <div>${escapeHtml(mrz.line2)}</div>
      </div>
    </section>

    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <div>
            <h2>Auto-Synced Vet, Insurance &amp; Medical Flags</h2>
            <p class="card-subtitle">Pulled automatically from ${escapeHtml(pet.name)}’s Health Hub.</p>
          </div>
          ${
            editable && !primaryVet
              ? `<button type="button" class="btn btn-sm" data-action="open-modal" data-modal="vet-form">
                   ${icon('plus')} Add Vet
                 </button>`
              : ''
          }
        </div>
        <div class="record-list">
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Primary Veterinarian</span>
              <strong>${escapeHtml(primaryVet ? `${primaryVet.clinic}${primaryVet.name ? ` (${primaryVet.name})` : ''}` : pp.issuingVet || 'Not added yet')}</strong>
              ${
                primaryVet?.phone
                  ? `<a href="${escapeHtml(safeTelHref(primaryVet.phone))}" style="font-size:0.85rem; margin-top:2px;">${escapeHtml(primaryVet.phone)}</a>`
                  : ''
              }
            </div>
          </div>
          ${
            erVet && erVet !== primaryVet
              ? `<div class="record-row">
                   <div class="record-row-main">
                     <span class="p-label">24/7 Emergency Vet</span>
                     <strong>${escapeHtml(erVet.clinic)}</strong>
                     ${erVet.phone ? `<a href="${escapeHtml(safeTelHref(erVet.phone))}" style="font-size:0.85rem;">${escapeHtml(erVet.phone)}</a>` : ''}
                   </div>
                 </div>`
              : ''
          }
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Pet Insurance &amp; License</span>
              <strong>${escapeHtml(pp.insuranceProvider || 'No Insurance Recorded')}${pp.insurancePolicy ? ` · ${escapeHtml(pp.insurancePolicy)}` : ''}</strong>
              <span class="secondary" style="font-size:0.84rem;">
                ${pp.insurancePhone ? `Claims: ${escapeHtml(pp.insurancePhone)} · ` : ''}License: ${escapeHtml(pp.cityLicense || '—')}
              </span>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Allergies &amp; Medical Alerts</span>
              <div>
                ${
                  (pet.allergies || []).length
                    ? pet.allergies
                        .map((a) => `<span class="badge badge-danger" style="margin:3px 4px 0 0;">${escapeHtml(a)}</span>`)
                        .join('')
                    : '<span class="muted">None recorded</span>'
                }
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2>Rabies Serological / FAVN Titer Tests</h2>
            <p class="card-subtitle">Required for international destinations such as EU/UK re-entry, Japan, or Australia.</p>
          </div>
          ${
            editable
              ? `<button type="button" class="btn btn-sm btn-primary" data-action="open-modal" data-modal="titer-form">
                   ${icon('plus')} Add Titer
                 </button>`
              : ''
          }
        </div>
        ${
          pet.titerTests?.length
            ? `<div class="record-list">
                 ${pet.titerTests
                   .map(
                     (t) => `
                     <div class="record-row">
                       <div class="record-row-main">
                         <div class="record-row-title">
                           <span>${escapeHtml(t.labName)}</span>
                           <span class="badge ${Number(t.resultIuMl) >= 0.5 ? 'badge-ok' : 'badge-danger'}">
                             ${escapeHtml(t.resultIuMl)} IU/mL · ${escapeHtml(t.status || (Number(t.resultIuMl) >= 0.5 ? 'PASS' : 'REVIEW'))}
                           </span>
                         </div>
                         <div class="record-row-meta">
                           <span>Sample: ${escapeHtml(formatDate(t.sampleDate, df))}</span>
                           ${t.certificateNo ? `<span class="mono">${escapeHtml(t.certificateNo)}</span>` : ''}
                         </div>
                         ${t.notes ? `<p class="secondary" style="font-size:0.83rem;">${escapeHtml(t.notes)}</p>` : ''}
                       </div>
                       ${
                         editable
                           ? `<div style="display:flex; gap:4px; align-items:center;">
                                <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="titer-form" data-id="${escapeHtml(t.id)}" aria-label="Edit titer test" title="Edit">
                                  ${icon('edit')}
                                </button>
                                <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="titerTests" data-item-id="${escapeHtml(t.id)}" aria-label="Delete titer test" title="Delete">
                                  ${icon('trash')}
                                </button>
                              </div>`
                           : ''
                       }
                     </div>`
                   )
                   .join('')}
               </div>`
            : `<div class="empty-state">
                 <p>No FAVN / rabies antibody titer tests recorded for ${escapeHtml(pet.name)}.</p>
               </div>`
        }
      </section>
    </div>
  `;
}

function renderTravelTab(pet, editable, df) {
  const trips = pet.travelPlans || [];
  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>International Travel Compliance Tracker</h2>
          <p class="card-subtitle">Track destination rules, Echinococcus tapeworm 24–120 hr treatment windows, and 10-day health certificate countdowns.</p>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="travel-form">
                 ${icon('plane')} Plan International Trip
               </button>`
            : ''
        }
      </div>

      ${
        trips.length
          ? `<div class="record-list">
               ${trips
                 .map((trip) => {
                   const win = computeTravelWindows(trip);
                   const doneCount = (trip.checklist || []).filter((c) => c.done).length;
                   const totalCount = (trip.checklist || []).length;
                   const bannerTone =
                     win.daysToDeparture !== null && win.daysToDeparture <= 7 && doneCount < totalCount
                       ? 'warn'
                       : doneCount === totalCount
                         ? 'pass'
                         : 'warn';

                   return `
                     <article class="card" style="background: var(--bg-subtle); box-shadow:none;">
                       <div class="card-header">
                         <div>
                           <h3 style="font-size:1.12rem; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                             ${icon('plane')} ${escapeHtml(trip.destination)}
                             <span class="badge ${win.daysToDeparture !== null && win.daysToDeparture <= 10 ? 'badge-warn' : 'badge-gold'}">
                               ${
                                 win.daysToDeparture === null
                                   ? 'Unscheduled'
                                   : win.daysToDeparture > 0
                                     ? `Departs in ${win.daysToDeparture}d`
                                     : win.daysToDeparture === 0
                                       ? 'Departs Today'
                                       : 'Completed / Past'
                               }
                             </span>
                           </h3>
                           <p class="card-subtitle">
                             Departure: <strong>${escapeHtml(formatDate(trip.departureDate, df))}</strong>
                             ${trip.returnDate ? ` · Return: ${escapeHtml(formatDate(trip.returnDate, df))}` : ''}
                             ${trip.airline ? ` · ${escapeHtml(trip.airline)}` : ''}
                           </p>
                         </div>
                         ${
                           editable
                             ? `<div style="display:flex; gap:4px; align-items:center;">
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="travel-form" data-id="${escapeHtml(trip.id)}" aria-label="Edit trip" title="Edit">
                                    ${icon('edit')}
                                  </button>
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="travelPlans" data-item-id="${escapeHtml(trip.id)}" aria-label="Delete trip" title="Delete">
                                    ${icon('trash')}
                                  </button>
                                </div>`
                             : ''
                         }
                       </div>

                       <div class="readiness-banner ${bannerTone}">
                         <div>
                           <strong>Compliance Progress: ${doneCount}/${totalCount} requirements complete</strong>
                           <div style="font-size:0.84rem; margin-top:2px;">
                             Health Certificate endorsement window opens <strong>${escapeHtml(formatDate(win.certEarliest, df))}</strong>
                             ${
                               trip.requiresTapeworm
                                 ? ` · Tapeworm treatment window: <strong>${escapeHtml(formatDate(win.tapewormEarliest, df))} – ${escapeHtml(formatDate(win.tapewormLatest, df))}</strong> (24–120 hrs prior)`
                                 : ''
                             }
                           </div>
                         </div>
                         ${
                           win.certExpiry
                             ? `<span class="badge ${win.certDaysLeft !== null && win.certDaysLeft < 0 ? 'badge-danger' : 'badge-ok'}">
                                  Cert valid until ${escapeHtml(formatDate(win.certExpiry, df))}
                                </span>`
                             : ''
                         }
                       </div>

                       <div class="checklist">
                         ${(trip.checklist || [])
                           .map(
                             (item) => `
                             <label class="check-item ${item.done ? 'done' : ''}" style="background:var(--bg-surface);">
                               <input
                                 type="checkbox"
                                 ${item.done ? 'checked' : ''}
                                 ${editable ? '' : 'disabled'}
                                 data-action="toggle-travel-check"
                                 data-trip-id="${escapeHtml(trip.id)}"
                                 data-check-id="${escapeHtml(item.id)}"
                               >
                               <span class="check-title">${escapeHtml(item.text)}</span>
                             </label>`
                           )
                           .join('')}
                       </div>

                       ${trip.notes ? `<p class="secondary" style="font-size:0.85rem; margin-top:10px;">${escapeHtml(trip.notes)}</p>` : ''}
                     </article>
                   `;
                 })
                 .join('')}
             </div>`
          : `<div class="empty-state">
               <p>No international trips planned for ${escapeHtml(pet.name)}.</p>
               ${
                 editable
                   ? `<button type="button" class="btn btn-sm btn-primary" data-action="open-modal" data-modal="travel-form">
                        ${icon('plane')} Add Trip Checklist
                      </button>`
                   : ''
               }
             </div>`
      }
    </section>
  `;
}

function renderVaultTab(pet, editable, store) {
  const docs = pet.documents || [];
  const df = store.settings.dateFormat;

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>Document Vault &amp; Offline Travel Pack</h2>
          <p class="card-subtitle">
            Scans live privately in your Google Drive <code>documents/</code> folder.
            Pin essential scans to cache them locally for weak-signal airport or clinic checks.
          </p>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="upload-doc">
                 ${icon('upload')} Upload Scan / PDF
               </button>`
            : ''
        }
      </div>

      ${
        docs.length
          ? `<div class="vault-grid">
               ${docs
                 .map((doc) => {
                   const pinned = store.pinnedDocIds.has(doc.id);
                   const kb = doc.size ? `${Math.max(1, Math.round(doc.size / 1024))} KB` : '';
                   return `
                     <article class="vault-item">
                       <div class="vault-top">
                         <span class="badge badge-gold">${escapeHtml(doc.category || 'Document')}</span>
                         ${pinned ? '<span class="badge badge-ok">Pinned Offline</span>' : '<span class="badge badge-neutral">Online-Only</span>'}
                       </div>
                       <div class="vault-name" title="${escapeHtml(doc.name)}">${escapeHtml(doc.name).replace(/_/g, '_<wbr>')}</div>
                       <div class="field-hint tabular">Uploaded ${escapeHtml(formatDate(doc.uploadedAt, df))} ${kb ? `· ${kb}` : ''}</div>
                       <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:auto;">
                         <button type="button" class="btn btn-sm btn-primary" data-action="view-doc" data-doc-id="${escapeHtml(doc.id)}">
                           ${icon('file')} View
                         </button>
                         <button type="button" class="btn btn-sm" data-action="pin-doc" data-doc-id="${escapeHtml(doc.id)}">
                           ${icon('pin')} ${pinned ? 'Unpin' : 'Pin Offline'}
                         </button>
                         ${
                           editable
                             ? `<button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="documents" data-item-id="${escapeHtml(doc.id)}" aria-label="Delete document">
                                  ${icon('trash')}
                                </button>`
                             : ''
                         }
                       </div>
                     </article>
                   `;
                 })
                 .join('')}
             </div>`
          : `<div class="empty-state">
               <p>No passport scans, vaccine certificates, or lab reports uploaded yet.</p>
               ${
                 editable
                   ? `<button type="button" class="btn btn-sm btn-primary" data-action="open-modal" data-modal="upload-doc">
                        ${icon('upload')} Upload First Document
                      </button>`
                   : ''
               }
             </div>`
      }
    </section>
  `;
}
