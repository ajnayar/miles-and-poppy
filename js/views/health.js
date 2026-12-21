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
  formatWeight,
  fromStoredLbs,
  getDueStatus,
  safeMapsHref,
  safeTelHref,
} from '../utils.js';

export function renderHealthView(store) {
  const pet = getActivePet();
  if (!pet) {
    return `<div class="empty-state"><p>Select or add a pet to view their Health Hub.</p></div>`;
  }
  const editable = canEditPet(pet);
  const sub = store.healthSubTab || 'vaccines';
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

    <div class="subtabs" role="tablist" aria-label="Health sections">
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'vaccines'}" data-action="subtab" data-group="health" data-tab="vaccines">
        Vaccines &amp; Meds
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'vets'}" data-action="subtab" data-group="health" data-tab="vets">
        Vet Directory (${pet.vets?.length || 0})
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'visits'}" data-action="subtab" data-group="health" data-tab="visits">
        Visits &amp; Weight (${pet.visits?.length || 0})
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'expenses'}" data-action="subtab" data-group="health" data-tab="expenses">
        Expenses &amp; Insurance
      </button>
    </div>

    ${sub === 'vaccines' ? renderVaccinesTab(pet, editable, store.settings) : ''}
    ${sub === 'vets' ? renderVetsTab(pet, editable) : ''}
    ${sub === 'visits' ? renderVisitsTab(pet, editable, store.settings) : ''}
    ${sub === 'expenses' ? renderExpensesTab(pet, editable, store.settings) : ''}
  `;
}

function renderVaccinesTab(pet, editable, settings) {
  const df = settings.dateFormat;
  const vaccines = [...(pet.vaccines || [])].sort((a, b) =>
    (a.nextDueDate || '9999').localeCompare(b.nextDueDate || '9999')
  );

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>Vaccination Schedule</h2>
          <p class="card-subtitle">Track vaccine brands, lot/batch numbers, administering clinics, and next booster due dates.</p>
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
                     <th>Clinic</th>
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
                           <td class="tabular"><strong>${v.nextDueDate ? escapeHtml(formatDate(v.nextDueDate, df)) : '—'}</strong></td>
                           <td><span class="badge ${st.badgeClass}">${escapeHtml(st.label)}</span></td>
                           <td>${escapeHtml(v.brand || '—')}${v.lotNumber ? ` <span class="mono muted">(${escapeHtml(v.lotNumber)})</span>` : ''}</td>
                           <td>${escapeHtml(v.vetClinic || '—')}</td>
                           ${
                             editable
                               ? `<td>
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
                             ${p.nextDueDate ? `<span class="tabular">Next: ${escapeHtml(formatDate(p.nextDueDate, df))}</span>` : ''}
                           </div>
                           ${p.notes ? `<p class="field-hint">${escapeHtml(p.notes)}</p>` : ''}
                         </div>
                         ${
                           editable
                             ? `<button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="preventatives" data-item-id="${escapeHtml(p.id)}" aria-label="Delete preventative">
                                  ${icon('trash')}
                                </button>`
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
              <span class="p-label">Ongoing Conditions &amp; Notes</span>
              <div>${(pet.conditions || []).length ? pet.conditions.map((c) => `<div style="margin-top:3px;">• ${escapeHtml(c)}</div>`).join('') : '<span class="muted">None recorded</span>'}</div>
            </div>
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
                    ? `<button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="medications" data-item-id="${escapeHtml(m.id)}" aria-label="Delete medication">
                         ${icon('trash')}
                       </button>`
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

function renderVetsTab(pet, editable) {
  const vets = pet.vets || [];
  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>Veterinary Directory</h2>
          <p class="card-subtitle">Primary veterinarian, 24/7 emergency hospitals, and specialists with one-tap call &amp; directions.</p>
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
        vets.length
          ? `<div class="grid-2">
               ${vets
                 .map((v) => {
                   const isER = (v.role || '').toLowerCase().includes('emergency');
                   const tel = safeTelHref(v.phone);
                   const maps = safeMapsHref(v.address);
                   return `
                     <article class="record-row" style="flex-direction:column; gap:10px; ${isER ? 'border-color: rgba(181,72,58,0.4);' : ''}">
                       <div style="display:flex; width:100%; justify-content:space-between; align-items:flex-start; gap:8px;">
                         <div>
                           <span class="badge ${isER ? 'badge-danger' : 'badge-gold'}">${escapeHtml(v.role || 'Veterinarian')}</span>
                           <h3 style="margin-top:6px;">${escapeHtml(v.clinic)}</h3>
                           <div class="secondary" style="font-size:0.88rem;">${escapeHtml(v.name || '')}</div>
                         </div>
                         ${
                           editable
                             ? `<button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="vets" data-item-id="${escapeHtml(v.id)}" aria-label="Delete vet">
                                  ${icon('trash')}
                                </button>`
                             : ''
                         }
                       </div>
                       <div class="record-row-meta" style="flex-direction:column; gap:4px;">
                         ${v.hours ? `<span><strong>Hours:</strong> ${escapeHtml(v.hours)}</span>` : ''}
                         ${v.address ? `<span><strong>Address:</strong> ${escapeHtml(v.address)}</span>` : ''}
                         ${v.notes ? `<span class="field-hint">${escapeHtml(v.notes)}</span>` : ''}
                       </div>
                       <div style="display:flex; gap:8px; flex-wrap:wrap;">
                         ${tel ? `<a class="btn btn-sm ${isER ? 'btn-danger' : 'btn-primary'}" href="${escapeHtml(tel)}">${icon('phone')} Call ${escapeHtml(v.phone)}</a>` : ''}
                         ${maps ? `<a class="btn btn-sm" href="${escapeHtml(maps)}" target="_blank" rel="noopener noreferrer">${icon('mapPin')} Directions</a>` : ''}
                       </div>
                     </article>
                   `;
                 })
                 .join('')}
             </div>`
          : `<div class="empty-state"><p>No veterinary clinics listed yet.</p></div>`
      }
    </section>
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
                         ? `<button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="visits" data-item-id="${escapeHtml(v.id)}" aria-label="Delete visit">
                              ${icon('trash')}
                            </button>`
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
          <h2>Vet, Boarding &amp; Insurance Ledger</h2>
          <p class="card-subtitle">Track bills, policy claims, and reimbursements for ${escapeHtml(pet.name)}.</p>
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
                     ${editable ? '<th></th>' : ''}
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
                       return `
                         <tr>
                           <td class="tabular">${escapeHtml(formatDate(e.date, settings.dateFormat))}</td>
                           <td><span class="badge badge-neutral">${escapeHtml(e.category)}</span></td>
                           <td><strong>${escapeHtml(e.vendor)}</strong><div class="field-hint">${escapeHtml(e.description)}</div></td>
                           <td class="tabular"><strong>${escapeHtml(formatCurrency(e.amount, settings.currency))}</strong></td>
                           <td><span class="badge ${claimBadge}">${escapeHtml(e.claimStatus || 'Not Claimed')}</span></td>
                           <td class="tabular">${escapeHtml(formatCurrency(e.reimbursedAmount || 0, settings.currency))}</td>
                           ${
                             editable
                               ? `<td>
                                    <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="expenses" data-item-id="${escapeHtml(e.id)}" aria-label="Delete expense">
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
          : `<div class="empty-state"><p>No expenses or insurance claims logged yet.</p></div>`
      }
    </section>
  `;
}
