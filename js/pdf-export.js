/* ==========================================================================
   Client-Side Vector PDF Export (Zero External Libraries, 100% Private)
   Renders crisp @media print sheets for:
   1. International Pet Passport & Vaccination Summary
   2. Boarding Kennel Readiness Packet
   3. Emergency & Family Sitter Care Sheet
   ========================================================================== */

import {
  escapeHtml,
  evaluateBoardingReadiness,
  formatAge,
  formatDate,
  formatMicrochip,
  formatWeight,
  getDueStatus,
  getEffectivePassportId,
  getEffectiveVaccineStatus,
  getLatestVaccineByFamily,
  todayISO,
} from './utils.js';

export function exportPetPDF(pet, kind, settings) {
  const sheet = document.getElementById('print-sheet');
  if (!sheet || !pet) return;

  const df = settings.dateFormat;
  const generated = formatDate(todayISO(), df);

  if (kind === 'care') {
    sheet.innerHTML = buildCareSheetHTML(pet, generated);
  } else if (kind === 'kennel') {
    sheet.innerHTML = buildKennelPacketHTML(pet, df, settings.weightUnit, generated);
  } else {
    sheet.innerHTML = buildPassportSummaryHTML(pet, df, settings.weightUnit, generated);
  }

  sheet.setAttribute('aria-hidden', 'false');
  const prevTitle = document.title;
  const safeName = String(pet.name || 'Pet').replace(/[^a-zA-Z0-9_-]+/g, '_');
  document.title = `MilesAndPoppy_${safeName}_${kind}_${todayISO().replace(/\//g, '-')}`;
  window.print();
  setTimeout(() => {
    document.title = prevTitle;
    sheet.setAttribute('aria-hidden', 'true');
  }, 400);
}

function getLatestWeightLbs(pet) {
  const latestVisit = [...(pet.visits || [])]
    .filter((v) => v.weightLbs !== null && v.weightLbs !== undefined && v.weightLbs !== '')
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
  return latestVisit?.weightLbs ?? null;
}

function getOwnersDisplay(pet) {
  const pp = pet.passport || {};
  return (pet.owners || []).length ? pet.owners.join(', ') : pp.ownerPrimary || '—';
}

function buildPassportSummaryHTML(pet, df, weightUnit, generated) {
  const pp = pet.passport || {};
  const latestWeightLbs = getLatestWeightLbs(pet);
  const ownersText = getOwnersDisplay(pet);

  return `
    <div class="ps-header">
      <div>
        <div class="ps-kicker">Auto-Generated Pet Passport &amp; Vaccination Summary</div>
        <h1 class="ps-title">${escapeHtml(pet.name)}${pet.breed ? ` — ${escapeHtml(pet.breed)}` : ''}</h1>
      </div>
      <div style="text-align:right;">
        <div class="ps-field-label">Document ID</div>
        <div class="ps-field-val">${escapeHtml(getEffectivePassportId(pet))}</div>
      </div>
    </div>

    <div class="ps-hero">
      <img class="ps-photo" src="${escapeHtml(pet.photoUrl || './assets/icons/icon-192.png')}" alt="">
      <div class="ps-grid">
        <div><div class="ps-field-label">Species / Breed</div><div class="ps-field-val">${escapeHtml(pet.species)} · ${escapeHtml(pet.breed || '—')}</div></div>
        <div><div class="ps-field-label">Date of Birth / Age</div><div class="ps-field-val">${escapeHtml(formatDate(pet.dob, df))} (${escapeHtml(formatAge(pet.dob))})</div></div>
        <div><div class="ps-field-label">Sex</div><div class="ps-field-val">${escapeHtml(pet.sex || '—')}</div></div>
        <div><div class="ps-field-label">ISO Microchip #</div><div class="ps-field-val">${escapeHtml(formatMicrochip(pp.microchipNumber) || '—')}</div></div>
        <div><div class="ps-field-label">Implant Date &amp; Location</div><div class="ps-field-val">${escapeHtml(formatDate(pp.microchipDate, df))} · ${escapeHtml(pp.microchipLocation || '—')}</div></div>
        <div><div class="ps-field-label">Current Weight</div><div class="ps-field-val">${escapeHtml(formatWeight(latestWeightLbs, weightUnit))}</div></div>
        <div><div class="ps-field-label">Coat &amp; Markings</div><div class="ps-field-val">${escapeHtml(pet.coatColor || '—')} ${pet.markings ? `· ${escapeHtml(pet.markings)}` : ''}</div></div>
        <div><div class="ps-field-label">Primary / Issuing Vet</div><div class="ps-field-val">${escapeHtml(pet.vets?.[0]?.clinic || pp.issuingVet || '—')}</div></div>
        <div><div class="ps-field-label">Owner(s) &amp; Phone</div><div class="ps-field-val">${escapeHtml(ownersText)}${pp.ownerPhone ? ` · ${escapeHtml(pp.ownerPhone)}` : ''}</div></div>
      </div>
    </div>

    <div class="ps-section">
      <h2>Vaccination Records</h2>
      <table class="ps-table">
        <thead>
          <tr><th>Vaccine</th><th>Date Given</th><th>Valid Until</th><th>Brand &amp; Lot #</th><th>Clinic</th><th>Status</th></tr>
        </thead>
        <tbody>
          ${
            (pet.vaccines || []).length
              ? (() => {
                  const latestMap = getLatestVaccineByFamily(pet);
                  return (pet.vaccines || [])
                    .map((v) => {
                      const st = getEffectiveVaccineStatus(v, pet, undefined, latestMap);
                      const doseSuffix = v.doseStage ? ` (${escapeHtml(v.doseStage)})` : '';
                      return `<tr>
                        <td><strong>${escapeHtml(v.name)}</strong>${doseSuffix}</td>
                        <td>${escapeHtml(formatDate(v.dateGiven, df))}</td>
                        <td>${v.nextDueDate ? escapeHtml(formatDate(v.nextDueDate, df)) : 'No booster set'}</td>
                        <td>${escapeHtml(v.brand || '—')} ${v.lotNumber ? `(${escapeHtml(v.lotNumber)})` : ''}</td>
                        <td>${escapeHtml(v.vetClinic || '—')}</td>
                        <td>${v.nextDueDate || st.superseded || st.code === 'skipped' ? escapeHtml(st.label) : 'Logged'}</td>
                      </tr>`;
                    })
                    .join('');
                })()
              : `<tr><td colspan="6">No vaccination records logged yet.</td></tr>`
          }
        </tbody>
      </table>
    </div>

    ${
      pet.preventatives?.length
        ? `<div class="ps-section">
             <h2>Preventatives &amp; Dewormers</h2>
             <table class="ps-table">
               <thead><tr><th>Product</th><th>Type / Covers</th><th>Last Given</th><th>Next Due</th><th>Cadence &amp; Dose</th></tr></thead>
               <tbody>
                 ${pet.preventatives
                   .map(
                     (p) => `<tr>
                       <td><strong>${escapeHtml(p.name)}</strong></td>
                       <td>${escapeHtml(p.type || '—')}</td>
                       <td>${escapeHtml(formatDate(p.lastGivenDate, df))}</td>
                       <td>${p.nextDueDate ? escapeHtml(formatDate(p.nextDueDate, df)) : 'One-time / None'}</td>
                       <td>${escapeHtml(p.cadence || '—')}${p.dosage ? ` · ${escapeHtml(p.dosage)}` : ''}</td>
                     </tr>`
                   )
                   .join('')}
               </tbody>
             </table>
           </div>`
        : ''
    }

    ${
      pet.titerTests?.length
        ? `<div class="ps-section">
             <h2>Rabies Serological / FAVN Titer Tests</h2>
             <table class="ps-table">
               <thead><tr><th>Sample Date</th><th>Laboratory</th><th>Result (IU/mL)</th><th>Certificate #</th><th>Status</th></tr></thead>
               <tbody>
                 ${pet.titerTests
                   .map(
                     (t) => `<tr>
                       <td>${escapeHtml(formatDate(t.sampleDate, df))}</td>
                       <td>${escapeHtml(t.labName)}</td>
                       <td>${escapeHtml(t.resultIuMl)}</td>
                       <td>${escapeHtml(t.certificateNo || '—')}</td>
                       <td>${escapeHtml(t.status || '')}</td>
                     </tr>`
                   )
                   .join('')}
               </tbody>
             </table>
           </div>`
        : ''
    }

    <div class="ps-section">
      <h2>Veterinary &amp; Insurance Contacts</h2>
      <table class="ps-table">
        <thead><tr><th>Role</th><th>Clinic / Provider</th><th>Contact</th><th>Address / Policy</th></tr></thead>
        <tbody>
          ${(pet.vets || [])
            .map(
              (v) => `<tr>
                <td>${escapeHtml(v.role)}</td>
                <td><strong>${escapeHtml(v.clinic)}</strong>${v.name ? ` (${escapeHtml(v.name)})` : ''}</td>
                <td>${escapeHtml(v.phone || '')}</td>
                <td>${escapeHtml(v.address || '')}</td>
              </tr>`
            )
            .join('')}
          ${
            pp.insuranceProvider
              ? `<tr><td>Pet Insurance</td><td><strong>${escapeHtml(pp.insuranceProvider)}</strong></td><td>${escapeHtml(pp.insurancePhone || '')}</td><td>Policy: ${escapeHtml(pp.insurancePolicy || '—')}</td></tr>`
              : ''
          }
        </tbody>
      </table>
    </div>

    <div class="ps-footer">
      <span>Generated locally by Miles &amp; Poppy (zero cloud transmission) · Owners: ${escapeHtml(ownersText)}</span>
      <span>Printed ${escapeHtml(generated)}</span>
    </div>
  `;
}

function buildKennelPacketHTML(pet, df, weightUnit, generated) {
  const pp = pet.passport || {};
  const fac = (pet.boardingFacilities || [])[0];
  const reqs = fac?.requiredVaccines?.length ? fac.requiredVaccines : ['Rabies', 'DHPP', 'Bordetella'];
  const check = evaluateBoardingReadiness(pet, reqs, todayISO());
  const cg = pet.careGuide || {};
  const ownersText = getOwnersDisplay(pet);
  const latestWeightLbs = getLatestWeightLbs(pet);

  return `
    <div class="ps-header">
      <div>
        <div class="ps-kicker">Boarding Kennel Readiness Packet</div>
        <h1 class="ps-title">${escapeHtml(pet.name)}${pet.breed ? ` (${escapeHtml(pet.breed)})` : ''}</h1>
      </div>
      <div style="text-align:right;">
        <div class="ps-field-label">Microchip #</div>
        <div class="ps-field-val">${escapeHtml(formatMicrochip(pp.microchipNumber) || '—')}</div>
      </div>
    </div>

    <div class="ps-alert">
      <strong>Allergies &amp; Forbidden Foods:</strong> ${escapeHtml(cg.forbiddenFoods || 'None specified')}
      ${(pet.allergies || []).length ? ` · <strong>Medical Allergies:</strong> ${escapeHtml(pet.allergies.join(', '))}` : ''}
    </div>

    <div class="ps-section">
      <h2>Kennel Vaccination Compliance (${escapeHtml(fac?.name || 'Standard Boarding')})</h2>
      <table class="ps-table">
        <thead><tr><th>Required Vaccine</th><th>Verification</th><th>Valid Until</th><th>Lot # / Clinic</th></tr></thead>
        <tbody>
          ${check.results
            .map(
              (r) => `<tr>
                <td><strong>${escapeHtml(r.required)}</strong></td>
                <td>${r.status === 'pass' ? 'VERIFIED CURRENT' : r.status.toUpperCase()}</td>
                <td>${escapeHtml(r.record ? formatDate(r.record.nextDueDate, df) : '—')}</td>
                <td>${escapeHtml(r.record?.lotNumber || '—')} · ${escapeHtml(r.record?.vetClinic || '')}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <div class="ps-section">
      <h2>Feeding, Medications &amp; Behavior Instructions</h2>
      <table class="ps-table">
        <tbody>
          <tr><th style="width:28%;">Food Brand</th><td>${escapeHtml(cg.foodBrand || '—')}</td></tr>
          <tr><th>Meal Schedule</th><td>${escapeHtml(cg.feedingSchedule || '—')}</td></tr>
          <tr><th>Medications</th><td>${escapeHtml(cg.medInstructions || 'None')}</td></tr>
          <tr><th>Behavior &amp; Quirks</th><td>${escapeHtml(cg.behaviorQuirks || '—')}</td></tr>
          <tr><th>Emergency Notes</th><td>${escapeHtml(cg.emergencyNotes || '—')}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="ps-section">
      <h2>Owner &amp; Emergency Veterinary Authorization</h2>
      <table class="ps-table">
        <tbody>
          <tr><th style="width:28%;">Owners</th><td>${escapeHtml(ownersText)}${pp.ownerPhone ? ` · ${escapeHtml(pp.ownerPhone)}` : ''}</td></tr>
          ${(pet.vets || [])
            .map(
              (v) => `<tr><th>${escapeHtml(v.role)}</th><td>${escapeHtml(v.clinic)} — ${escapeHtml(v.phone || '')} (${escapeHtml(v.address || '')})</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <div class="ps-footer">
      <span>Miles &amp; Poppy Boarding Packet · ${escapeHtml(pet.name)} (${escapeHtml(formatWeight(latestWeightLbs, weightUnit))})</span>
      <span>Printed ${escapeHtml(generated)}</span>
    </div>
  `;
}

function buildCareSheetHTML(pet, generated) {
  const cg = pet.careGuide || {};
  const pp = pet.passport || {};
  const ownersText = getOwnersDisplay(pet);
  return `
    <div class="ps-header">
      <div>
        <div class="ps-kicker">Emergency &amp; Family Sitter Care Sheet</div>
        <h1 class="ps-title">${escapeHtml(pet.name)}${pet.breed ? ` — ${escapeHtml(pet.breed)}` : ''}</h1>
      </div>
      <div style="text-align:right;">
        <div class="ps-field-label">Owner Phone</div>
        <div class="ps-field-val">${escapeHtml(pp.ownerPhone || '—')}</div>
      </div>
    </div>

    <div class="ps-alert">
      <strong>DO NOT FEED / ALLERGIES:</strong> ${escapeHtml(cg.forbiddenFoods || 'Standard toxic foods (grapes, chocolate, xylitol, onions)')}
      ${(pet.allergies || []).length ? `<br><strong>Allergies:</strong> ${escapeHtml(pet.allergies.join(', '))}` : ''}
    </div>

    <div class="ps-section">
      <h2>Daily Routine</h2>
      <table class="ps-table">
        <tbody>
          <tr><th style="width:26%;">Food &amp; Brand</th><td>${escapeHtml(cg.foodBrand || '—')}</td></tr>
          <tr><th>Feeding Times</th><td>${escapeHtml(cg.feedingSchedule || '—')}</td></tr>
          <tr><th>Approved Treats</th><td>${escapeHtml(cg.treatsAllowed || '—')}</td></tr>
          <tr><th>Medications</th><td>${escapeHtml(cg.medInstructions || 'None')}</td></tr>
          <tr><th>Walk &amp; Potty</th><td>${escapeHtml(cg.walkRoutine || '—')}</td></tr>
          <tr><th>Quirks &amp; Tips</th><td>${escapeHtml(cg.behaviorQuirks || '—')}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="ps-section">
      <h2>Emergency Protocol &amp; Contacts</h2>
      <p style="margin:0 0 8px;">${escapeHtml(cg.emergencyNotes || 'Call owners and primary vet immediately.')}</p>
      <table class="ps-table">
        <thead><tr><th>Contact</th><th>Name / Clinic</th><th>Phone</th><th>Address</th></tr></thead>
        <tbody>
          <tr><td>Owners</td><td>${escapeHtml(ownersText)}</td><td><strong>${escapeHtml(pp.ownerPhone || '—')}</strong></td><td>${escapeHtml(pp.ownerAddress || '')}</td></tr>
          ${(pet.vets || [])
            .map(
              (v) => `<tr><td>${escapeHtml(v.role)}</td><td>${escapeHtml(v.clinic)}</td><td><strong>${escapeHtml(v.phone || '')}</strong></td><td>${escapeHtml(v.address || '')}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <div class="ps-footer">
      <span>Miles &amp; Poppy Family Care Guide · Microchip ${escapeHtml(formatMicrochip(pp.microchipNumber) || '—')}</span>
      <span>Printed ${escapeHtml(generated)}</span>
    </div>
  `;
}
