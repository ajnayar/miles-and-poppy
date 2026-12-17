/* ==========================================================================
   Accessible Native <dialog> Modals — Always-Visible Pinned OK Footer
   + Multi-Owner Picker for Family Pets
   ========================================================================== */

import { TRAVEL_DESTINATION_PRESETS } from '../demo-data.js';
import { icon } from '../icons.js';
import {
  addFamilyMembers,
  addPetDocument,
  getActivePet,
  getAllOwnerNames,
  getEditableHouseholds,
  getHousehold,
  removePet,
  savePet,
  store,
  updateHouseholdSettings,
} from '../store.js';
import { escapeHtml, fromStoredLbs, toStoredLbs, todayISO, uid } from '../utils.js';

let activeModalCleanup = null;

export function closeDialog() {
  const dlg = document.getElementById('app-dialog');
  if (activeModalCleanup) {
    activeModalCleanup();
    activeModalCleanup = null;
  }
  if (dlg?.open) dlg.close();
}

function showDialogHTML(title, bodyHTML, footerHTML = '') {
  const dlg = document.getElementById('app-dialog');
  if (!dlg) return null;

  dlg.innerHTML = `
    <div class="dialog-shell">
      <div class="dialog-header">
        <h2>${escapeHtml(title)}</h2>
        <button type="button" class="btn btn-icon btn-ghost" data-dialog-close aria-label="Close dialog">
          ${icon('close')}
        </button>
      </div>
      ${bodyHTML}
      ${footerHTML}
    </div>
  `;

  const onClick = (e) => {
    if (e.target === dlg || e.target.closest('[data-dialog-close]')) {
      closeDialog();
    }
  };
  dlg.addEventListener('click', onClick);
  activeModalCleanup = () => dlg.removeEventListener('click', onClick);

  dlg.showModal();
  return dlg;
}

export function openModal(modalType, opts = {}, showToast = () => {}) {
  const pet = opts.petId
    ? store.pets.find((p) => p.id === opts.petId)
    : getActivePet();

  if (modalType === 'pet-form') {
    return openPetFormModal(opts.petId ? pet : null, opts.householdId, showToast);
  }
  if (modalType === 'household-alerts') {
    return openHouseholdAlertsModal(opts.householdId, showToast);
  }
  if (!pet) {
    showToast('Select a pet first.', true);
    return;
  }

  switch (modalType) {
    case 'vaccine-form':
      return openVaccineModal(pet, showToast);
    case 'preventative-form':
      return openPreventativeModal(pet, showToast);
    case 'med-form':
      return openMedModal(pet, showToast);
    case 'vet-form':
      return openVetModal(pet, showToast);
    case 'visit-form':
      return openVisitModal(pet, showToast);
    case 'expense-form':
      return openExpenseModal(pet, showToast);
    case 'titer-form':
      return openTiterModal(pet, showToast);
    case 'travel-form':
      return openTravelModal(pet, showToast);
    case 'facility-form':
      return openFacilityModal(pet, showToast);
    case 'stay-form':
      return openStayModal(pet, showToast);
    case 'care-form':
      return openCareModal(pet, showToast);
    case 'upload-doc':
      return openUploadDocModal(pet, showToast);
    default:
      return;
  }
}

function openPetFormModal(existingPet, preselectedHouseholdId, showToast) {
  const editableHouseholds = getEditableHouseholds();
  if (!editableHouseholds.length) {
    showToast('You do not have Editor permission to add or edit pets in Google Drive.', true);
    return;
  }

  const isEdit = Boolean(existingPet);
  const pp = existingPet?.passport || {};
  const defaultHhId =
    existingPet?.householdId || preselectedHouseholdId || editableHouseholds[0].id;
  const ownerChoices = getAllOwnerNames();
  const selectedOwners = new Set(existingPet?.owners || []);

  const formHtml = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body">
        <div class="form-grid">
          <div class="field">
            <label for="f-name">Pet Name *</label>
            <input id="f-name" name="name" required value="${escapeHtml(existingPet?.name || '')}" placeholder="e.g., Miles, Poppy…">
          </div>
          <div class="field">
            <label for="f-breed">Breed</label>
            <input id="f-breed" name="breed" value="${escapeHtml(existingPet?.breed || '')}" placeholder="e.g., Golden Retriever">
          </div>

          <div class="field full">
            <label>Owner(s) — Link one or more family members</label>
            ${
              ownerChoices.length
                ? `<div class="owner-picker">
                     ${ownerChoices
                       .map(
                         (member) => `
                         <label class="owner-chip-option">
                           <input type="checkbox" name="owners" value="${escapeHtml(member)}" ${selectedOwners.has(member) ? 'checked' : ''}>
                           <span>${escapeHtml(member)}</span>
                         </label>`
                       )
                       .join('')}
                   </div>`
                : '<span class="field-hint">Enter owner name(s) below (comma-separated).</span>'
            }
          </div>

          <div class="field full">
            <label for="f-custom-owners">Add Another Owner Name (optional, comma-separated)</label>
            <input id="f-custom-owners" name="customOwners" placeholder="e.g., Sam, Maya">
          </div>

          <div class="field full">
            <label for="f-photo">Pet Photo (shown on big home card &amp; auto-generated passport)</label>
            <input id="f-photo" name="photoFile" type="file" accept="image/*">
          </div>

          <div class="field">
            <label for="f-species">Species</label>
            <select id="f-species" name="species">
              ${['Dog', 'Cat', 'Bird', 'Rabbit', 'Other']
                .map(
                  (s) =>
                    `<option value="${s}" ${(existingPet?.species || 'Dog') === s ? 'selected' : ''}>${s}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="f-sex">Sex &amp; Status</label>
            <input id="f-sex" name="sex" value="${escapeHtml(existingPet?.sex || '')}" placeholder="e.g., Male (Neutered)">
          </div>
          <div class="field">
            <label for="f-dob">Date of Birth</label>
            <input id="f-dob" name="dob" type="date" value="${escapeHtml(existingPet?.dob || '')}">
          </div>
          <div class="field">
            <label for="f-coat">Coat Color</label>
            <input id="f-coat" name="coatColor" value="${escapeHtml(existingPet?.coatColor || '')}">
          </div>
          <div class="field full">
            <label for="f-markings">Distinguishing Markings</label>
            <input id="f-markings" name="markings" value="${escapeHtml(existingPet?.markings || '')}">
          </div>

          <details class="form-details" ${isEdit ? 'open' : ''}>
            <summary>Microchip, Insurance, Contact &amp; Optional Passport Fields</summary>
            <div class="form-grid">
              <div class="field">
                <label for="f-chip">ISO 15-Digit Microchip #</label>
                <input id="f-chip" name="microchipNumber" value="${escapeHtml(pp.microchipNumber || '')}">
              </div>
              <div class="field">
                <label for="f-chip-date">Microchip Implant Date</label>
                <input id="f-chip-date" name="microchipDate" type="date" value="${escapeHtml(pp.microchipDate || '')}">
              </div>
              <div class="field">
                <label for="f-chip-loc">Implant Location</label>
                <input id="f-chip-loc" name="microchipLocation" value="${escapeHtml(pp.microchipLocation || 'Between shoulder blades')}">
              </div>
              <div class="field">
                <label for="f-chip-reg">Microchip Registry</label>
                <input id="f-chip-reg" name="microchipRegistry" value="${escapeHtml(pp.microchipRegistry || '')}">
              </div>
              <div class="field">
                <label for="f-ins">Pet Insurance Provider</label>
                <input id="f-ins" name="insuranceProvider" value="${escapeHtml(pp.insuranceProvider || '')}">
              </div>
              <div class="field">
                <label for="f-ins-pol">Insurance Policy #</label>
                <input id="f-ins-pol" name="insurancePolicy" value="${escapeHtml(pp.insurancePolicy || '')}">
              </div>
              <div class="field">
                <label for="f-ins-ph">Insurance Claims Phone</label>
                <input id="f-ins-ph" name="insurancePhone" value="${escapeHtml(pp.insurancePhone || '')}">
              </div>
              <div class="field">
                <label for="f-lic">City / County License #</label>
                <input id="f-lic" name="cityLicense" value="${escapeHtml(pp.cityLicense || '')}">
              </div>
              <div class="field">
                <label for="f-own-ph">Owner Phone</label>
                <input id="f-own-ph" name="ownerPhone" value="${escapeHtml(pp.ownerPhone || '')}">
              </div>
              <div class="field">
                <label for="f-pp-country">Country (3-letter)</label>
                <input id="f-pp-country" name="issuingCountry" maxlength="3" value="${escapeHtml(pp.issuingCountry || 'USA')}">
              </div>
              <div class="field full">
                <label for="f-own-addr">Owner Address</label>
                <input id="f-own-addr" name="ownerAddress" value="${escapeHtml(pp.ownerAddress || '')}">
              </div>
              <div class="field">
                <label for="f-pp-num">Official Passport # (Optional — auto-generated if blank)</label>
                <input id="f-pp-num" name="passportNumber" value="${escapeHtml(pp.passportNumber || '')}" placeholder="Leave blank to auto-generate">
              </div>
              <div class="field">
                <label for="f-vet-issue">Primary / Issuing Vet</label>
                <input id="f-vet-issue" name="issuingVet" value="${escapeHtml(pp.issuingVet || '')}">
              </div>
              <div class="field full">
                <label for="f-allergies">Allergies (comma-separated)</label>
                <input id="f-allergies" name="allergies" value="${escapeHtml((existingPet?.allergies || []).join(', '))}" placeholder="e.g., Chicken meal, Bee stings">
              </div>
              ${
                !isEdit && editableHouseholds.length > 1
                  ? `<div class="field full">
                       <label for="f-household">Drive Storage Folder (advanced)</label>
                       <select id="f-household" name="householdId">
                         ${editableHouseholds
                           .map(
                             (h) =>
                               `<option value="${escapeHtml(h.id)}" ${h.id === defaultHhId ? 'selected' : ''}>${escapeHtml(h.folderName || h.name)}</option>`
                           )
                           .join('')}
                       </select>
                     </div>`
                  : `<input type="hidden" name="householdId" value="${escapeHtml(defaultHhId)}">`
              }
            </div>
          </details>
        </div>
      </div>
      <div class="dialog-footer">
        ${isEdit ? '<button type="button" class="btn btn-danger" style="margin-right:auto;" id="delete-pet-btn">Delete Pet</button>' : ''}
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary" id="pet-submit-btn">
          ${icon('check')} ${isEdit ? 'OK · Save Changes' : 'OK · Add Pet'}
        </button>
      </div>
    </form>
  `;

  const dlg = showDialogHTML(isEdit ? `Edit ${existingPet.name}` : 'Add New Pet', formHtml);
  const form = dlg.querySelector('#modal-form');

  const delBtn = dlg.querySelector('#delete-pet-btn');
  if (delBtn && existingPet) {
    delBtn.addEventListener('click', async () => {
      if (!window.confirm(`Delete ${existingPet.name}'s entire profile? This cannot be undone.`)) return;
      try {
        await removePet(existingPet.id);
        closeDialog();
        showToast(`${existingPet.name} removed.`);
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = dlg.querySelector('#pet-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving…';
    }
    const fd = new FormData(form);
    let photoUrl = existingPet?.photoUrl || '';
    const photoFile = fd.get('photoFile');
    if (photoFile && photoFile.size > 0) {
      try {
        photoUrl = await resizeImageToDataURL(photoFile, 640);
      } catch {
        // fallback to existing photo
      }
    }

    const checkedOwners = fd.getAll('owners').map((s) => String(s).trim()).filter(Boolean);
    const customOwners = String(fd.get('customOwners') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const owners = Array.from(new Set([...checkedOwners, ...customOwners]));

    const allergies = String(fd.get('allergies') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      ...(existingPet || {
        titerTests: [],
        travelPlans: [],
        vets: [],
        vaccines: [],
        preventatives: [],
        medications: [],
        conditions: [],
        visits: [],
        expenses: [],
        boardingFacilities: [],
        boardingStays: [],
        careGuide: {},
        documents: [],
      }),
      householdId: existingPet?.householdId || String(fd.get('householdId') || defaultHhId),
      name: String(fd.get('name') || '').trim(),
      owners,
      species: String(fd.get('species') || 'Dog'),
      breed: String(fd.get('breed') || '').trim(),
      sex: String(fd.get('sex') || '').trim(),
      dob: String(fd.get('dob') || ''),
      coatColor: String(fd.get('coatColor') || '').trim(),
      markings: String(fd.get('markings') || '').trim(),
      photoUrl,
      allergies,
      passport: {
        ...(existingPet?.passport || {}),
        passportNumber: String(fd.get('passportNumber') || '').trim(),
        issuingCountry: String(fd.get('issuingCountry') || 'USA').toUpperCase(),
        issuingAuthority: existingPet?.passport?.issuingAuthority || '',
        issuingVet: String(fd.get('issuingVet') || '').trim(),
        issueDate: existingPet?.passport?.issueDate || todayISO(),
        microchipNumber: String(fd.get('microchipNumber') || '').trim(),
        microchipDate: String(fd.get('microchipDate') || ''),
        microchipLocation: String(fd.get('microchipLocation') || '').trim(),
        microchipRegistry: String(fd.get('microchipRegistry') || '').trim(),
        insuranceProvider: String(fd.get('insuranceProvider') || '').trim(),
        insurancePolicy: String(fd.get('insurancePolicy') || '').trim(),
        insurancePhone: String(fd.get('insurancePhone') || '').trim(),
        cityLicense: String(fd.get('cityLicense') || '').trim(),
        ownerPrimary: owners.join(', ') || existingPet?.passport?.ownerPrimary || '',
        ownerPhone: String(fd.get('ownerPhone') || '').trim(),
        ownerAddress: String(fd.get('ownerAddress') || '').trim(),
      },
    };

    try {
      if (customOwners.length) {
        await addFamilyMembers(customOwners);
      }
      await savePet(payload);
      closeDialog();
      showToast(isEdit ? `${payload.name} updated.` : `${payload.name} added!`);
    } catch (err) {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? 'OK · Save Changes' : 'OK · Add Pet';
      }
      showToast(err.message, true);
    }
  });
}

function openSimpleListModal(title, fieldsHtml, onBuildItem, pet, listKey, showToast) {
  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body"><div class="form-grid">${fieldsHtml}</div></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} OK · Save</button>
      </div>
    </form>
  `;
  const dlg = showDialogHTML(title, html);
  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const item = onBuildItem(fd);
      await savePet({
        ...pet,
        [listKey]: [...(pet[listKey] || []), item],
      });
      closeDialog();
      showToast('Record saved — Pet Passport auto-updated.');
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

function openVaccineModal(pet, showToast) {
  openSimpleListModal(
    `Log Vaccination for ${pet.name}`,
    `
      <div class="field full"><label>Vaccine Name *</label><input name="name" required placeholder="Rabies, DHPP, Bordetella, Leptospirosis, Lyme…"></div>
      <div class="field"><label>Date Given *</label><input name="dateGiven" type="date" required value="${todayISO()}"></div>
      <div class="field"><label>Next Due Date *</label><input name="nextDueDate" type="date" required></div>
      <div class="field"><label>Manufacturer / Brand</label><input name="brand" placeholder="e.g., Nobivac 3-Rabies"></div>
      <div class="field"><label>Lot / Batch Number</label><input name="lotNumber"></div>
      <div class="field full"><label>Administering Vet / Clinic</label><input name="vetClinic" value="${escapeHtml(pet.vets?.[0]?.clinic || '')}"></div>
      <div class="field full"><label>Notes</label><textarea name="notes"></textarea></div>
    `,
    (fd) => ({
      id: uid('vac'),
      name: String(fd.get('name')).trim(),
      dateGiven: String(fd.get('dateGiven')),
      nextDueDate: String(fd.get('nextDueDate')),
      brand: String(fd.get('brand') || '').trim(),
      lotNumber: String(fd.get('lotNumber') || '').trim(),
      vetClinic: String(fd.get('vetClinic') || '').trim(),
      notes: String(fd.get('notes') || '').trim(),
    }),
    pet,
    'vaccines',
    showToast
  );
}

function openPreventativeModal(pet, showToast) {
  openSimpleListModal(
    `Add Preventative for ${pet.name}`,
    `
      <div class="field full"><label>Product Name *</label><input name="name" required placeholder="Simparica Trio, Heartgard, NexGard…"></div>
      <div class="field"><label>Frequency</label><select name="frequency"><option>Monthly</option><option>Every 3 Months</option><option>Every 6 Months</option><option>Annual</option></select></div>
      <div class="field"><label>Dosage</label><input name="dosage" placeholder="1 chewable"></div>
      <div class="field"><label>Last Given</label><input name="lastGivenDate" type="date" value="${todayISO()}"></div>
      <div class="field"><label>Next Due Date *</label><input name="nextDueDate" type="date" required></div>
      <div class="field full"><label>Notes</label><input name="notes"></div>
    `,
    (fd) => ({
      id: uid('prev'),
      name: String(fd.get('name')).trim(),
      frequency: String(fd.get('frequency')),
      dosage: String(fd.get('dosage') || '').trim(),
      lastGivenDate: String(fd.get('lastGivenDate') || ''),
      nextDueDate: String(fd.get('nextDueDate')),
      notes: String(fd.get('notes') || '').trim(),
    }),
    pet,
    'preventatives',
    showToast
  );
}

function openMedModal(pet, showToast) {
  openSimpleListModal(
    `Add Medication / Supplement for ${pet.name}`,
    `
      <div class="field full"><label>Medication Name *</label><input name="name" required></div>
      <div class="field"><label>Dosage *</label><input name="dosage" required placeholder="e.g., 1 tablet"></div>
      <div class="field"><label>Schedule</label><input name="schedule" placeholder="e.g., With dinner"></div>
      <div class="field full"><label>Notes</label><textarea name="notes"></textarea></div>
    `,
    (fd) => ({
      id: uid('med'),
      name: String(fd.get('name')).trim(),
      dosage: String(fd.get('dosage')).trim(),
      schedule: String(fd.get('schedule') || '').trim(),
      active: true,
      notes: String(fd.get('notes') || '').trim(),
    }),
    pet,
    'medications',
    showToast
  );
}

function openVetModal(pet, showToast) {
  openSimpleListModal(
    `Add Veterinarian / Clinic`,
    `
      <div class="field"><label>Role</label><select name="role"><option>Primary Vet</option><option>24/7 Emergency</option><option>Specialist</option><option>Travel Accredited Vet</option></select></div>
      <div class="field"><label>Clinic Name *</label><input name="clinic" required></div>
      <div class="field"><label>Doctor / Contact Name</label><input name="name"></div>
      <div class="field"><label>Phone *</label><input name="phone" required placeholder="+1 (555) 123-4567"></div>
      <div class="field full"><label>Address</label><input name="address"></div>
      <div class="field full"><label>Hours</label><input name="hours" placeholder="Mon–Sat 8 AM – 6 PM"></div>
      <div class="field full"><label>Notes</label><textarea name="notes"></textarea></div>
    `,
    (fd) => ({
      id: uid('vet'),
      role: String(fd.get('role')),
      clinic: String(fd.get('clinic')).trim(),
      name: String(fd.get('name') || '').trim(),
      phone: String(fd.get('phone')).trim(),
      address: String(fd.get('address') || '').trim(),
      hours: String(fd.get('hours') || '').trim(),
      notes: String(fd.get('notes') || '').trim(),
    }),
    pet,
    'vets',
    showToast
  );
}

function openVisitModal(pet, showToast) {
  const unit = store.settings.weightUnit;
  const lastLbs = [...(pet.visits || [])].reverse().find((v) => v.weightLbs)?.weightLbs;
  const suggested = lastLbs ? fromStoredLbs(lastLbs, unit) : '';
  openSimpleListModal(
    `Log Vet Visit for ${pet.name}`,
    `
      <div class="field"><label>Visit Date *</label><input name="date" type="date" required value="${todayISO()}"></div>
      <div class="field"><label>Recorded Weight (${escapeHtml(unit)})</label><input name="weight" type="number" step="0.1" placeholder="${suggested}"></div>
      <div class="field full"><label>Reason for Visit *</label><input name="reason" required placeholder="Annual exam, vaccination, ear check…"></div>
      <div class="field"><label>Clinic</label><input name="clinic" value="${escapeHtml(pet.vets?.[0]?.clinic || '')}"></div>
      <div class="field"><label>Veterinarian</label><input name="vet" value="${escapeHtml(pet.vets?.[0]?.name || '')}"></div>
      <div class="field full"><label>Diagnosis / Summary</label><input name="diagnosis"></div>
      <div class="field"><label>Follow-up Date (optional)</label><input name="followUpDate" type="date"></div>
      <div class="field"><label>Follow-up Reason</label><input name="followUpReason" placeholder="e.g., Recheck ear"></div>
      <div class="field full"><label>Clinical Notes</label><textarea name="notes"></textarea></div>
    `,
    (fd) => {
      const wRaw = fd.get('weight');
      return {
        id: uid('vis'),
        date: String(fd.get('date')),
        weightLbs: wRaw ? toStoredLbs(Number(wRaw), unit) : null,
        reason: String(fd.get('reason')).trim(),
        clinic: String(fd.get('clinic') || '').trim(),
        vet: String(fd.get('vet') || '').trim(),
        diagnosis: String(fd.get('diagnosis') || '').trim(),
        followUpDate: String(fd.get('followUpDate') || ''),
        followUpReason: String(fd.get('followUpReason') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
      };
    },
    pet,
    'visits',
    showToast
  );
}

function openExpenseModal(pet, showToast) {
  openSimpleListModal(
    `Log Expense / Insurance Claim`,
    `
      <div class="field"><label>Date *</label><input name="date" type="date" required value="${todayISO()}"></div>
      <div class="field"><label>Category</label><select name="category"><option>Veterinary</option><option>Boarding</option><option>Medications</option><option>Travel &amp; Passport</option><option>Grooming</option><option>Insurance Premium</option></select></div>
      <div class="field full"><label>Vendor / Clinic *</label><input name="vendor" required></div>
      <div class="field full"><label>Description *</label><input name="description" required></div>
      <div class="field"><label>Total Amount (${escapeHtml(store.settings.currency)}) *</label><input name="amount" type="number" step="0.01" min="0" required></div>
      <div class="field"><label>Insurance Claim Status</label><select name="claimStatus"><option>Not Claimed</option><option>Pending</option><option>Submitted</option><option>Approved</option><option>Reimbursed</option><option>Denied</option></select></div>
      <div class="field"><label>Amount Reimbursed</label><input name="reimbursedAmount" type="number" step="0.01" min="0" value="0"></div>
    `,
    (fd) => ({
      id: uid('exp'),
      date: String(fd.get('date')),
      category: String(fd.get('category')),
      vendor: String(fd.get('vendor')).trim(),
      description: String(fd.get('description')).trim(),
      amount: Number(fd.get('amount') || 0),
      claimStatus: String(fd.get('claimStatus')),
      reimbursedAmount: Number(fd.get('reimbursedAmount') || 0),
    }),
    pet,
    'expenses',
    showToast
  );
}

function openTiterModal(pet, showToast) {
  openSimpleListModal(
    `Add FAVN / Rabies Antibody Titer`,
    `
      <div class="field"><label>Blood Sample Date *</label><input name="sampleDate" type="date" required value="${todayISO()}"></div>
      <div class="field"><label>Result (IU/mL) *</label><input name="resultIuMl" type="number" step="0.01" required placeholder="e.g., 2.84"></div>
      <div class="field full"><label>Approved Laboratory *</label><input name="labName" required placeholder="Kansas State University Rabies Lab (FAVN)"></div>
      <div class="field full"><label>Certificate Number</label><input name="certificateNo"></div>
      <div class="field full"><label>Notes</label><textarea name="notes"></textarea></div>
    `,
    (fd) => {
      const res = Number(fd.get('resultIuMl') || 0);
      return {
        id: uid('titer'),
        sampleDate: String(fd.get('sampleDate')),
        resultIuMl: String(fd.get('resultIuMl')),
        status: res >= 0.5 ? 'Pass (≥ 0.5 IU/mL)' : 'Below 0.5 IU/mL Threshold',
        labName: String(fd.get('labName')).trim(),
        certificateNo: String(fd.get('certificateNo') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
      };
    },
    pet,
    'titerTests',
    showToast
  );
}

function openTravelModal(pet, showToast) {
  const presets = Object.entries(TRAVEL_DESTINATION_PRESETS)
    .map(([k, v]) => `<option value="${k}">${escapeHtml(v.label)}</option>`)
    .join('');
  openSimpleListModal(
    `Plan International Trip for ${pet.name}`,
    `
      <div class="field full"><label>Compliance Preset</label><select name="presetKey">${presets}</select></div>
      <div class="field full"><label>Destination City / Country *</label><input name="destination" required placeholder="e.g., London, UK or Mumbai, India"></div>
      <div class="field"><label>Departure Date *</label><input name="departureDate" type="date" required></div>
      <div class="field"><label>Return Date</label><input name="returnDate" type="date"></div>
      <div class="field full"><label>Airline / Booking Reference</label><input name="airline"></div>
      <div class="field"><label>Health Cert Endorsed Date (optional)</label><input name="healthCertIssuedDate" type="date"></div>
      <div class="field"><label class="checkbox-row" style="margin-top:24px;"><input type="checkbox" name="requiresTapeworm" value="1"> Requires Tapeworm 24–120h window</label></div>
      <div class="field full"><label>Notes</label><textarea name="notes"></textarea></div>
    `,
    (fd) => {
      const presetKey = String(fd.get('presetKey') || 'EU');
      const preset = TRAVEL_DESTINATION_PRESETS[presetKey] || TRAVEL_DESTINATION_PRESETS.CUSTOM;
      return {
        id: uid('trip'),
        presetKey,
        destination: String(fd.get('destination')).trim(),
        departureDate: String(fd.get('departureDate')),
        returnDate: String(fd.get('returnDate') || ''),
        airline: String(fd.get('airline') || '').trim(),
        healthCertIssuedDate: String(fd.get('healthCertIssuedDate') || ''),
        requiresTapeworm: Boolean(fd.get('requiresTapeworm')) || preset.requiresTapeworm,
        checklist: preset.checklist.map((text, idx) => ({
          id: uid(`chk_${idx}`),
          text,
          done: false,
        })),
        notes: String(fd.get('notes') || '').trim(),
      };
    },
    pet,
    'travelPlans',
    showToast
  );
}

function openFacilityModal(pet, showToast) {
  openSimpleListModal(
    `Add Boarding Kennel, Groomer or Sitter`,
    `
      <div class="field"><label>Type</label><select name="type"><option>Boarding Kennel</option><option>Pet Sitter</option><option>Groomer</option><option>Doggy Daycare</option></select></div>
      <div class="field"><label>Name *</label><input name="name" required></div>
      <div class="field"><label>Phone</label><input name="phone"></div>
      <div class="field"><label>Hours / Drop-off Rules</label><input name="hours"></div>
      <div class="field full"><label>Address</label><input name="address"></div>
      <div class="field full"><label>Required Vaccines (comma-separated)</label><input name="requiredVaccines" value="Rabies, DHPP, Bordetella"></div>
      <div class="field full"><label>Notes</label><textarea name="notes"></textarea></div>
    `,
    (fd) => ({
      id: uid('brd'),
      type: String(fd.get('type')),
      name: String(fd.get('name')).trim(),
      phone: String(fd.get('phone') || '').trim(),
      hours: String(fd.get('hours') || '').trim(),
      address: String(fd.get('address') || '').trim(),
      requiredVaccines: String(fd.get('requiredVaccines') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      notes: String(fd.get('notes') || '').trim(),
    }),
    pet,
    'boardingFacilities',
    showToast
  );
}

function openStayModal(pet, showToast) {
  const facilities = pet.boardingFacilities || [];
  openSimpleListModal(
    `Book / Log Boarding Stay for ${pet.name}`,
    `
      <div class="field full">
        <label>Facility / Sitter Name *</label>
        <input name="facilityName" required list="fac-datalist" value="${escapeHtml(facilities[0]?.name || '')}">
        <datalist id="fac-datalist">${facilities.map((f) => `<option value="${escapeHtml(f.name)}"></option>`).join('')}</datalist>
      </div>
      <div class="field"><label>Check-In Date *</label><input name="checkInDate" type="date" required value="${todayISO()}"></div>
      <div class="field"><label>Check-Out Date *</label><input name="checkOutDate" type="date" required></div>
      <div class="field"><label>Estimated Cost (${escapeHtml(store.settings.currency)})</label><input name="cost" type="number" step="0.01" min="0"></div>
      <div class="field full"><label>Notes</label><textarea name="notes"></textarea></div>
    `,
    (fd) => {
      const fname = String(fd.get('facilityName')).trim();
      const matched = facilities.find((f) => f.name.toLowerCase() === fname.toLowerCase());
      return {
        id: uid('stay'),
        facilityId: matched?.id || '',
        facilityName: fname,
        checkInDate: String(fd.get('checkInDate')),
        checkOutDate: String(fd.get('checkOutDate')),
        cost: Number(fd.get('cost') || 0),
        notes: String(fd.get('notes') || '').trim(),
        packingList: [
          { id: uid('pk'), text: 'Pre-portioned meals & treats', done: false },
          { id: uid('pk'), text: 'Medications / supplements', done: false },
          { id: uid('pk'), text: 'Comfort blanket or favorite toy', done: false },
          { id: uid('pk'), text: 'Printed Kennel Readiness Packet', done: false },
        ],
      };
    },
    pet,
    'boardingStays',
    showToast
  );
}

function openCareModal(pet, showToast) {
  const cg = pet.careGuide || {};
  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body">
        <div class="form-grid">
          <div class="field full"><label>Food Brand &amp; Formula</label><input name="foodBrand" value="${escapeHtml(cg.foodBrand || '')}"></div>
          <div class="field full"><label>Feeding Schedule &amp; Portions</label><textarea name="feedingSchedule">${escapeHtml(cg.feedingSchedule || '')}</textarea></div>
          <div class="field full"><label>Approved Treats</label><input name="treatsAllowed" value="${escapeHtml(cg.treatsAllowed || '')}"></div>
          <div class="field full"><label>Strictly Forbidden Foods</label><textarea name="forbiddenFoods">${escapeHtml(cg.forbiddenFoods || '')}</textarea></div>
          <div class="field full"><label>Medication Instructions</label><textarea name="medInstructions">${escapeHtml(cg.medInstructions || '')}</textarea></div>
          <div class="field full"><label>Walk &amp; Potty Routine</label><textarea name="walkRoutine">${escapeHtml(cg.walkRoutine || '')}</textarea></div>
          <div class="field full"><label>Behavior, Habits &amp; Quirks</label><textarea name="behaviorQuirks">${escapeHtml(cg.behaviorQuirks || '')}</textarea></div>
          <div class="field full"><label>Emergency Protocol</label><textarea name="emergencyNotes">${escapeHtml(cg.emergencyNotes || '')}</textarea></div>
        </div>
      </div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} OK · Save Care Guide</button>
      </div>
    </form>
  `;
  const dlg = showDialogHTML(`Edit ${pet.name}’s Family Care Guide`, html);
  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await savePet({
        ...pet,
        careGuide: {
          foodBrand: String(fd.get('foodBrand') || '').trim(),
          feedingSchedule: String(fd.get('feedingSchedule') || '').trim(),
          treatsAllowed: String(fd.get('treatsAllowed') || '').trim(),
          forbiddenFoods: String(fd.get('forbiddenFoods') || '').trim(),
          medInstructions: String(fd.get('medInstructions') || '').trim(),
          walkRoutine: String(fd.get('walkRoutine') || '').trim(),
          behaviorQuirks: String(fd.get('behaviorQuirks') || '').trim(),
          emergencyNotes: String(fd.get('emergencyNotes') || '').trim(),
        },
      });
      closeDialog();
      showToast('Family Care Guide updated.');
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

function openUploadDocModal(pet, showToast) {
  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body">
        <div class="form-grid">
          <div class="field full">
            <label>Document Category</label>
            <select name="category">
              <option>Passport</option>
              <option>Vaccination Certificate</option>
              <option>Titer / Lab</option>
              <option>Health Certificate</option>
              <option>Insurance / Receipt</option>
              <option>Other</option>
            </select>
          </div>
          <div class="field full">
            <label>Select PDF or Photo Scan *</label>
            <input name="file" type="file" accept=".pdf,image/*,.txt" required>
            <span class="field-hint">Stored privately inside your Google Drive <code>documents/</code> folder (never shared publicly).</span>
          </div>
        </div>
      </div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} OK · Upload</button>
      </div>
    </form>
  `;
  const dlg = showDialogHTML(`Upload Scan for ${pet.name}`, html);
  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const file = fd.get('file');
    if (!file || !file.size) return;
    try {
      await addPetDocument(pet, file, String(fd.get('category') || 'Other'));
      closeDialog();
      showToast(`${file.name} uploaded to vault.`);
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

function openHouseholdAlertsModal(householdId, showToast) {
  const hh = getHousehold(householdId);
  if (!hh) return;
  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body">
        <div class="form-grid">
          <div class="field full">
            <label>Alert Group Label</label>
            <input name="name" required value="${escapeHtml(hh.name)}">
          </div>
          <div class="field full">
            <label>Reminder Email Recipients (comma-separated)</label>
            <input name="alertEmails" value="${escapeHtml((hh.alertEmails || []).join(', '))}" placeholder="you@gmail.com, spouse@gmail.com">
            <span class="field-hint">Saved in Google Drive for $0 Apps Script email alerts.</span>
          </div>
          <div class="field full">
            <label>Google Calendar ID (optional)</label>
            <input name="calendarId" value="${escapeHtml(hh.calendarId || '')}" placeholder="primary or family-calendar-id@group.calendar.google.com">
            <span class="field-hint">Apps Script syncs vaccine &amp; preventative due dates here for native phone push alerts.</span>
          </div>
        </div>
      </div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} OK · Save Alerts</button>
      </div>
    </form>
  `;
  const dlg = showDialogHTML(`Configure Alerts — ${hh.name}`, html);
  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const alertEmails = String(fd.get('alertEmails') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      await updateHouseholdSettings(householdId, {
        name: String(fd.get('name')).trim(),
        alertEmails,
        calendarId: String(fd.get('calendarId') || '').trim(),
      });
      closeDialog();
      showToast('Alert configuration saved.');
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

export async function openDocumentPreviewModal(doc, blob) {
  const url = URL.createObjectURL(blob);
  const isImage = (blob.type || doc.mimeType || '').startsWith('image/');
  const isText = (blob.type || doc.mimeType || '').startsWith('text/');

  let contentHtml = '';
  if (isImage) {
    contentHtml = `<img src="${url}" alt="${escapeHtml(doc.name)}" style="max-width:100%; border-radius:10px; margin:0 auto;">`;
  } else if (isText) {
    const text = await blob.text();
    contentHtml = `<pre style="white-space:pre-wrap; font-family:var(--font-mono); font-size:0.86rem; background:var(--bg-subtle); padding:14px; border-radius:10px; margin:0;">${escapeHtml(text)}</pre>`;
  } else {
    contentHtml = `
      <div class="empty-state">
        <p><strong>${escapeHtml(doc.name)}</strong></p>
        <p class="field-hint">Click below to open or download this authenticated PDF/file safely on your device.</p>
        <a class="btn btn-primary" href="${url}" download="${escapeHtml(doc.name)}">${icon('download')} Download / Open File</a>
      </div>
    `;
  }

  const dlg = showDialogHTML(
    doc.name,
    `<div class="dialog-body">${contentHtml}</div>`,
    `<div class="dialog-footer">
       <a class="btn" href="${url}" download="${escapeHtml(doc.name)}">${icon('download')} Download</a>
       <button type="button" class="btn btn-primary" data-dialog-close>Close</button>
     </div>`
  );

  dlg.addEventListener(
    'close',
    () => {
      URL.revokeObjectURL(url);
    },
    { once: true }
  );
}

/**
 * Resize an uploaded pet portrait cleanly to a crisp JPEG data URL for fast offline/Drive storage.
 */
function resizeImageToDataURL(file, maxSize = 640) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}
