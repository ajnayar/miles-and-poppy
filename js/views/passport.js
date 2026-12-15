/* ==========================================================================
   International Pet Passport + Travel Compliance Tracker + Document Vault
   ========================================================================== */

import { icon } from '../icons.js';
import { canEditPet, getActivePet } from '../store.js';
import {
  buildPassportMRZ,
  computeTravelWindows,
  escapeHtml,
  formatAge,
  formatDate,
} from '../utils.js';

export function renderPassportView(store) {
  const pet = getActivePet();
  if (!pet) {
    return `<div class="empty-state"><p>Select or add a pet to open their International Pet Passport.</p></div>`;
  }

  const editable = canEditPet(pet);
  const sub = store.passportSubTab || 'booklet';
  const df = store.settings.dateFormat;

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">${escapeHtml(pet.householdName)} · ${editable ? 'Editor' : 'View-Only'}</div>
        <h1>${escapeHtml(pet.name)}’s Pet Passport</h1>
      </div>
      <div class="page-header-actions">
        <button type="button" class="btn" data-action="print-pdf" data-pdf="passport" data-pet-id="${escapeHtml(pet.id)}">
          ${icon('print')} Export Passport PDF
        </button>
        ${
          editable
            ? `<button type="button" class="btn btn-primary" data-action="open-modal" data-modal="pet-form" data-pet-id="${escapeHtml(pet.id)}">
                 ${icon('edit')} Edit Passport
               </button>`
            : ''
        }
      </div>
    </header>

    <div class="subtabs" role="tablist" aria-label="Passport sections">
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'booklet'}" data-action="subtab" data-group="passport" data-tab="booklet">
        Passport Booklet &amp; Titers
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'travel'}" data-action="subtab" data-group="passport" data-tab="travel">
        Travel Compliance (${pet.travelPlans?.length || 0})
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'vault'}" data-action="subtab" data-group="passport" data-tab="vault">
        Document Vault (${pet.documents?.length || 0})
      </button>
    </div>

    ${sub === 'booklet' ? renderBookletTab(pet, editable, df) : ''}
    ${sub === 'travel' ? renderTravelTab(pet, editable, df) : ''}
    ${sub === 'vault' ? renderVaultTab(pet, editable, store) : ''}
  `;
}

function renderBookletTab(pet, editable, df) {
  const pp = pet.passport || {};
  const mrz = buildPassportMRZ(pet);

  return `
    <section class="passport-booklet" aria-label="Official Pet Passport Details">
      <div class="passport-cover-bar">
        <div class="passport-cover-title">
          <img src="./assets/icons/icon.svg" alt="" width="38" height="38">
          <div>
            <div class="passport-kicker">International Companion Animal Passport</div>
            <div class="passport-doc-name">${escapeHtml(pet.name)} — ${escapeHtml(pet.breed || pet.species || 'Dog')}</div>
          </div>
        </div>
        <div class="passport-number-block">
          <div class="passport-number-label">Passport No. · ${escapeHtml(pp.issuingCountry || 'USA')}</div>
          <div class="passport-number-val">${escapeHtml(pp.passportNumber || 'UNASSIGNED')}</div>
        </div>
      </div>

      <div class="passport-spread">
        <div class="passport-photo-col">
          <img
            class="passport-photo"
            src="${escapeHtml(pet.photoUrl || './assets/icons/icon.svg')}"
            alt="Passport photograph of ${escapeHtml(pet.name)}"
            width="184"
            height="184"
          >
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
            <span class="p-value">${escapeHtml(pet.species || 'Dog')} · ${escapeHtml(pet.breed || '—')}</span>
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
            <span class="p-label">Coat Color</span>
            <span class="p-value">${escapeHtml(pet.coatColor || '—')}</span>
          </div>
          <div class="p-field">
            <span class="p-label">Issue Date</span>
            <span class="p-value tabular">${escapeHtml(formatDate(pp.issueDate, df))}</span>
          </div>
          <div class="p-field span-3">
            <span class="p-label">Distinguishing Markings</span>
            <span class="p-value">${escapeHtml(pet.markings || 'None recorded')}</span>
          </div>

          <div class="p-field span-2">
            <span class="p-label">ISO Microchip / Transponder No.</span>
            <span class="p-value mono">${escapeHtml(pp.microchipNumber || 'Not recorded')}</span>
          </div>
          <div class="p-field">
            <span class="p-label">Implant Date</span>
            <span class="p-value tabular">${escapeHtml(formatDate(pp.microchipDate, df))}</span>
          </div>
          <div class="p-field span-2">
            <span class="p-label">Implant Location</span>
            <span class="p-value">${escapeHtml(pp.microchipLocation || '—')}</span>
          </div>
          <div class="p-field">
            <span class="p-label">Microchip Registry</span>
            <span class="p-value">${escapeHtml(pp.microchipRegistry || '—')}</span>
          </div>
        </div>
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
            <h2>Issuing Authority &amp; Ownership</h2>
            <p class="card-subtitle">Official passport issuer, license, and pet insurance identifiers.</p>
          </div>
        </div>
        <div class="record-list">
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Issuing Veterinarian &amp; Authority</span>
              <strong>${escapeHtml(pp.issuingVet || '—')}</strong>
              <span class="secondary" style="font-size:0.84rem;">${escapeHtml(pp.issuingAuthority || '—')}</span>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Registered Owners</span>
              <strong>${escapeHtml(pp.ownerPrimary || '—')}</strong>
              <span class="secondary" style="font-size:0.84rem;">${escapeHtml(pp.ownerPhone || '')} ${pp.ownerAddress ? '· ' + escapeHtml(pp.ownerAddress) : ''}</span>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Pet Insurance &amp; City License</span>
              <strong>${escapeHtml(pp.insuranceProvider || 'No Insurance Recorded')} ${pp.insurancePolicy ? '· ' + escapeHtml(pp.insurancePolicy) : ''}</strong>
              <span class="secondary" style="font-size:0.84rem;">
                ${pp.insurancePhone ? `Claims: ${escapeHtml(pp.insurancePhone)} · ` : ''}License: ${escapeHtml(pp.cityLicense || '—')}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2>Rabies Serological / FAVN Titer Tests</h2>
            <p class="card-subtitle">Required for Japan, Australia, Hawaii, and EU/UK re-entry verification.</p>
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
                           ? `<button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="titerTests" data-item-id="${escapeHtml(t.id)}" aria-label="Delete titer test">
                                ${icon('trash')}
                              </button>`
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
                             ? `<button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="travelPlans" data-item-id="${escapeHtml(trip.id)}" aria-label="Delete trip">
                                  ${icon('trash')}
                                </button>`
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
            Scans live privately in your household’s Google Drive <code>documents/</code> folder.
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
