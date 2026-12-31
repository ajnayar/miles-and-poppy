/* ==========================================================================
   Accessible Native <dialog> Modals — Pinned OK Footer, Unblurred In-Dialog
   Error Alerts, dd/mmm/yyyy Date Dropdowns (stored as yyyy/mm/dd), and
   Species-Filtered Dog & Cat Vaccination / Preventative Selection Pills
   ========================================================================== */

import {
  getPreventativesForSpecies,
  getVaccinesForSpecies,
  VACCINE_DOSE_STAGES,
} from '../catalog.js';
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
  restoreFromJsonBackup,
  savePet,
  setPendingUberRide,
  store,
  updateHouseholdSettings,
} from '../store.js';
import {
  addMonthsISO,
  buildRecurringMonthlyExpenses,
  escapeHtml,
  fromStoredLbs,
  getPendingInsurancePrompt,
  normalizeDaycarePack,
  parseAndValidateBackup,
  parseISODate,
  SHORT_MONTHS,
  syncDaycarePackToExpenses,
  toStoredLbs,
  todayISO,
  uid,
} from '../utils.js';

let activeModalCleanup = null;

export function closeDialog() {
  const dlg = document.getElementById('app-dialog');
  if (activeModalCleanup) {
    activeModalCleanup();
    activeModalCleanup = null;
  }
  if (dlg?.open) dlg.close();
}

/**
 * Display a crisp, unblurred error banner INSIDE the open <dialog> (Top Layer).
 */
export function showDialogError(dlg, message) {
  const box = dlg?.querySelector('#dialog-alert');
  if (!box) return;
  box.innerHTML = `<span>${escapeHtml(message)}</span>`;
  box.hidden = false;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function clearDialogError(dlg) {
  const box = dlg?.querySelector('#dialog-alert');
  if (!box) return;
  box.innerHTML = '';
  box.hidden = true;
}

/**
 * Render an unambiguous 3-part dd / MMM / yyyy dropdown date picker.
 * Values are parsed and saved strictly in ISO yyyy/mm/dd format.
 */
function renderDateDropdown(name, initialISO = '', opts = {}) {
  const { required = false, minYear = 2005, maxYear = 2036 } = opts;
  const parsed = parseISODate(initialISO);
  const selDay = parsed ? parsed.getDate() : '';
  const selMonth = parsed ? parsed.getMonth() + 1 : '';
  const selYear = parsed ? parsed.getFullYear() : '';
  const reqAttr = required ? 'required' : '';

  const days = Array.from({ length: 31 }, (_, i) => i + 1)
    .map((d) => {
      const dd = String(d).padStart(2, '0');
      return `<option value="${dd}" ${selDay === d ? 'selected' : ''}>${dd}</option>`;
    })
    .join('');

  const months = SHORT_MONTHS.map((label, idx) => {
    const mm = String(idx + 1).padStart(2, '0');
    return `<option value="${mm}" ${selMonth === idx + 1 ? 'selected' : ''}>${label}</option>`;
  }).join('');

  const years = [];
  for (let y = maxYear; y >= minYear; y -= 1) {
    years.push(`<option value="${y}" ${selYear === y ? 'selected' : ''}>${y}</option>`);
  }

  return `
    <div class="date-dropdown-row" data-date-group="${escapeHtml(name)}">
      <select name="${escapeHtml(name)}_day" aria-label="Day" ${reqAttr}>
        <option value="">DD</option>
        ${days}
      </select>
      <select name="${escapeHtml(name)}_month" aria-label="Month" ${reqAttr}>
        <option value="">MMM</option>
        ${months}
      </select>
      <select name="${escapeHtml(name)}_year" aria-label="Year" ${reqAttr}>
        <option value="">YYYY</option>
        ${years.join('')}
      </select>
    </div>
  `;
}

/**
 * Read a 3-part dd / MMM / yyyy date dropdown and return canonical ISO yyyy/mm/dd.
 * Throws a user-friendly error on partial or invalid calendar dates (e.g., 31/Feb/2026).
 */
function readDateDropdown(fd, name, label, required = false) {
  const d = String(fd.get(`${name}_day`) || '').trim();
  const m = String(fd.get(`${name}_month`) || '').trim();
  const y = String(fd.get(`${name}_year`) || '').trim();

  if (!d && !m && !y) {
    if (required) throw new Error(`Please select a complete date for ${label}.`);
    return '';
  }
  if (!d || !m || !y) {
    throw new Error(`Please select Day, Month, and Year for ${label} (or leave all three blank).`);
  }
  const isoSlash = `${y}/${m}/${d}`;
  if (!parseISODate(isoSlash)) {
    throw new Error(`Invalid calendar date selected for ${label} (${d}/${SHORT_MONTHS[Number(m) - 1] || m}/${y}).`);
  }
  return isoSlash;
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

/**
 * Show an intuitive, accessible native <dialog> confirmation modal (replaces jarring window.confirm).
 * Resolves true if confirmed, false if canceled or dismissed.
 */
export function openConfirmDialog({
  title = 'Confirm Removal',
  message = 'Remove this record?',
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  danger = true,
} = {}) {
  return new Promise((resolve) => {
    const dlg = document.getElementById('app-dialog');
    if (!dlg) {
      resolve(window.confirm(message));
      return;
    }

    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      closeDialog();
      resolve(val);
    };

    dlg.innerHTML = `
      <div class="dialog-shell">
        <div class="dialog-header">
          <h2>${escapeHtml(title)}</h2>
          <button type="button" class="btn btn-icon btn-ghost" data-confirm-cancel aria-label="Cancel">
            ${icon('close')}
          </button>
        </div>
        <div class="dialog-body">
          <p style="margin:4px 0; font-size:0.96rem; line-height:1.5; color:var(--ink-primary);">${escapeHtml(message)}</p>
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn" data-confirm-cancel>${escapeHtml(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm-ok>${escapeHtml(confirmLabel)}</button>
        </div>
      </div>
    `;

    const onClick = (e) => {
      if (e.target.closest('[data-confirm-ok]')) {
        finish(true);
      } else if (e.target === dlg || e.target.closest('[data-confirm-cancel]')) {
        finish(false);
      }
    };
    const onCancel = () => finish(false);

    dlg.addEventListener('click', onClick);
    dlg.addEventListener('cancel', onCancel);
    activeModalCleanup = () => {
      dlg.removeEventListener('click', onClick);
      dlg.removeEventListener('cancel', onCancel);
    };

    dlg.showModal();
  });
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
  if (modalType === 'install-pwa-guide') {
    return openInstallPWAModal(opts, showToast);
  }
  if (modalType === 'import-json-backup') {
    return openImportBackupModal(showToast);
  }
  if (!pet) {
    showToast('Select a pet first.', true);
    return;
  }

  switch (modalType) {
    case 'vaccine-form':
      return openVaccineModal(pet, showToast, opts.existingId || null);
    case 'preventative-form':
      return openPreventativeModal(pet, showToast, opts.existingId || null);
    case 'med-form':
      return openMedModal(pet, showToast, opts.existingId || null);
    case 'health-flags-form':
      return openHealthFlagsModal(pet, showToast);
    case 'vet-form':
      return openVetModal(pet, showToast, opts.existingId || null);
    case 'visit-form':
      return openVisitModal(pet, showToast, opts.existingId || null);
    case 'expense-form':
      return openExpenseModal(pet, showToast, opts.existingId || null, opts.prefill || null);
    case 'expense-repeat-form':
      return openRepeatExpenseModal(pet, opts.existingId || null, showToast);
    case 'insurance-plan-form':
      return openInsurancePlanModal(pet, showToast);
    case 'titer-form':
      return openTiterModal(pet, showToast, opts.existingId || null);
    case 'travel-form':
      return openTravelModal(pet, showToast, opts.existingId || null);
    case 'facility-form':
      return openFacilityModal(pet, showToast, opts.existingId || null);
    case 'stay-form':
      return openStayModal(pet, showToast, opts.existingId || null);
    case 'daycare-pack-form':
      return openDaycarePackModal(pet, showToast);
    case 'daycare-checkin-edit':
      return openDaycareCheckinEditModal(pet, showToast, opts.existingId || null);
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
            <label for="f-species">Species (filters vaccinations &amp; preventatives)</label>
            <select id="f-species" name="species">
              ${['Dog', 'Cat', 'Bird', 'Rabbit', 'Other']
                .map(
                  (s) =>
                    `<option value="${s}" ${(existingPet?.species || 'Dog') === s ? 'selected' : ''}>${s}</option>`
                )
                .join('')}
            </select>
          </div>
          ${(() => {
            const rawSex = String(existingPet?.sex || '').toLowerCase();
            const sexBase = rawSex.includes('female')
              ? 'Female'
              : rawSex.includes('male')
                ? 'Male'
                : 'Unknown';
            const rawNeut = String(existingPet?.neuteredStatus || existingPet?.sex || '').toLowerCase();
            const neutStatus = rawNeut.includes('spay')
              ? 'Spayed'
              : rawNeut.includes('neuter')
                ? 'Neutered'
                : rawNeut.includes('intact')
                  ? 'Intact'
                  : sexBase === 'Female'
                    ? 'Spayed'
                    : sexBase === 'Male'
                      ? 'Neutered'
                      : 'Unknown';
            return `
              <div class="field">
                <label for="f-sex-base">Sex</label>
                <select id="f-sex-base" name="sexBase">
                  ${['Male', 'Female', 'Unknown']
                    .map((s) => `<option value="${s}" ${sexBase === s ? 'selected' : ''}>${s}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field">
                <label for="f-neutered-status" id="f-neutered-label">${sexBase === 'Female' ? 'Spayed Status' : sexBase === 'Male' ? 'Neutered Status' : 'Spayed / Neutered'}</label>
                <select id="f-neutered-status" name="neuteredStatus">
                  <option value="Neutered" ${neutStatus === 'Neutered' ? 'selected' : ''}>Neutered (Male)</option>
                  <option value="Spayed" ${neutStatus === 'Spayed' ? 'selected' : ''}>Spayed (Female)</option>
                  <option value="Intact" ${neutStatus === 'Intact' ? 'selected' : ''}>Intact / Not Fixed</option>
                  <option value="Unknown" ${neutStatus === 'Unknown' ? 'selected' : ''}>Unknown</option>
                </select>
              </div>
            `;
          })()}
          <div class="field full">
            <label for="f-owner-contacts">Owners &amp; Phone Numbers (Name: Phone, one per line)</label>
            <textarea id="f-owner-contacts" name="ownerContactsText" rows="2" placeholder="AJ: 610-555-0101&#10;Meg: 610-555-0102">${escapeHtml(
              Array.isArray(existingPet?.ownerContacts) && existingPet.ownerContacts.length
                ? existingPet.ownerContacts.map((c) => `${c.name}${c.phone ? `: ${c.phone}` : ''}`).join('\n')
                : existingPet?.owners?.length
                  ? existingPet.owners.map((o, idx) => `${o}${idx === 0 && pp.ownerPhone ? `: ${pp.ownerPhone}` : ''}`).join('\n')
                  : ''
            )}</textarea>
            <span class="field-hint">Shown on the Family Hub pet card with each owner’s name and phone.</span>
          </div>
          <div class="field full">
            <label>Date of Birth (DD / MMM / YYYY)</label>
            ${renderDateDropdown('dob', existingPet?.dob || '', { minYear: 2005, maxYear: 2028 })}
          </div>
          <div class="field">
            <label for="f-coat">Coat Color</label>
            <input id="f-coat" name="coatColor" value="${escapeHtml(existingPet?.coatColor || '')}">
          </div>
          <div class="field">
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
                <label for="f-chip-loc">Implant Location</label>
                <input id="f-chip-loc" name="microchipLocation" value="${escapeHtml(pp.microchipLocation || 'Between shoulder blades')}">
              </div>
              <div class="field full">
                <label>Microchip Implant Date (DD / MMM / YYYY)</label>
                ${renderDateDropdown('microchipDate', pp.microchipDate || '', { minYear: 2010, maxYear: 2030 })}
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
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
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

  const sexBaseSelect = dlg.querySelector('#f-sex-base');
  const neutSelect = dlg.querySelector('#f-neutered-status');
  const neutLabel = dlg.querySelector('#f-neutered-label');
  if (sexBaseSelect && neutSelect) {
    sexBaseSelect.addEventListener('change', () => {
      const sb = sexBaseSelect.value;
      if (neutLabel) {
        neutLabel.textContent = sb === 'Female' ? 'Spayed Status' : sb === 'Male' ? 'Neutered Status' : 'Spayed / Neutered';
      }
      if (sb === 'Female' && neutSelect.value === 'Neutered') neutSelect.value = 'Spayed';
      if (sb === 'Male' && neutSelect.value === 'Spayed') neutSelect.value = 'Neutered';
    });
  }

  const delBtn = dlg.querySelector('#delete-pet-btn');
  if (delBtn && existingPet) {
    delBtn.addEventListener('click', async () => {
      if (!window.confirm(`Delete ${existingPet.name}'s entire profile? This cannot be undone.`)) return;
      try {
        await removePet(existingPet.id);
        closeDialog();
        showToast(`${existingPet.name} removed.`);
      } catch (err) {
        showDialogError(dlg, err.message);
      }
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
    const submitBtn = dlg.querySelector('#pet-submit-btn');
    const restoreBtn = () => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `${icon('check')} ${isEdit ? 'OK · Save Changes' : 'OK · Add Pet'}`;
      }
    };
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving…';
    }

    try {
      const fd = new FormData(form);
      const dob = readDateDropdown(fd, 'dob', 'Date of Birth', false);
      const microchipDate = readDateDropdown(fd, 'microchipDate', 'Microchip Implant Date', false);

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

      const parsedContacts = String(fd.get('ownerContactsText') || '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const idx = line.indexOf(':');
          if (idx === -1) return { name: line, phone: '' };
          return {
            name: line.slice(0, idx).trim(),
            phone: line.slice(idx + 1).trim(),
          };
        })
        .filter((c) => c.name);

      const owners = Array.from(
        new Set([...checkedOwners, ...customOwners, ...parsedContacts.map((c) => c.name)])
      );
      const contactByName = new Map(parsedContacts.map((c) => [c.name.toLowerCase(), c.phone]));
      const ownerContacts = owners.map((name) => ({
        name,
        phone: contactByName.get(name.toLowerCase()) || '',
      }));

      const sexBase = String(fd.get('sexBase') || 'Unknown');
      const neuteredStatus = String(fd.get('neuteredStatus') || 'Unknown');
      const formattedSex =
        sexBase === 'Unknown'
          ? neuteredStatus !== 'Unknown'
            ? neuteredStatus
            : ''
          : neuteredStatus && neuteredStatus !== 'Unknown'
            ? `${sexBase} (${neuteredStatus})`
            : sexBase;

      const allergies = String(fd.get('allergies') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const primaryOwnerPhone =
        String(fd.get('ownerPhone') || '').trim() ||
        ownerContacts.find((c) => c.phone)?.phone ||
        '';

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
          daycarePack: { paidDays: 10, bonusDays: 1, usedDays: 0, packsCompleted: 0, checkIns: [] },
          careGuide: {},
          documents: [],
        }),
        householdId: existingPet?.householdId || String(fd.get('householdId') || defaultHhId),
        name: String(fd.get('name') || '').trim(),
        owners,
        ownerContacts,
        species: String(fd.get('species') || 'Dog'),
        breed: String(fd.get('breed') || '').trim(),
        sex: formattedSex,
        neuteredStatus,
        dob,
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
          microchipDate,
          microchipLocation: String(fd.get('microchipLocation') || '').trim(),
          microchipRegistry: String(fd.get('microchipRegistry') || '').trim(),
          insuranceProvider: String(fd.get('insuranceProvider') || '').trim(),
          insurancePolicy: String(fd.get('insurancePolicy') || '').trim(),
          insurancePhone: String(fd.get('insurancePhone') || '').trim(),
          cityLicense: String(fd.get('cityLicense') || '').trim(),
          ownerPrimary: owners.join(', ') || existingPet?.passport?.ownerPrimary || '',
          ownerPhone: primaryOwnerPhone,
          ownerAddress: String(fd.get('ownerAddress') || '').trim(),
        },
      };

      if (customOwners.length) {
        await addFamilyMembers(customOwners);
      }
      await savePet(payload);
      closeDialog();
      showToast(isEdit ? `${payload.name} updated.` : `${payload.name} added!`);
    } catch (err) {
      restoreBtn();
      showDialogError(dlg, err?.message || 'Could not save pet.');
    }
  });
}

function openSimpleListModal(
  title,
  fieldsHtml,
  onBuildItem,
  pet,
  listKey,
  showToast,
  afterRender = null,
  existingId = null
) {
  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body"><div class="form-grid">${fieldsHtml}</div></div>
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary" id="modal-submit-btn">${icon('check')} OK · Save</button>
      </div>
    </form>
  `;
  const dlg = showDialogHTML(title, html);
  if (typeof afterRender === 'function') afterRender(dlg);

  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
    const submitBtn = dlg.querySelector('#modal-submit-btn');
    const restoreBtn = () => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `${icon('check')} OK · Save`;
      }
    };
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving…';
    }

    try {
      const fd = new FormData(e.currentTarget);
      const item = onBuildItem(fd);
      const existingList = pet[listKey] || [];
      const nextList = existingId
        ? existingList.map((entry) => (entry.id === existingId ? item : entry))
        : [...existingList, item];
      await savePet({
        ...pet,
        [listKey]: nextList,
      });
      closeDialog();
      showToast(existingId ? 'Record updated — Pet Passport synced.' : 'Record saved — Pet Passport auto-updated.');
    } catch (err) {
      restoreBtn();
      showDialogError(dlg, err?.message || 'Could not save record.');
    }
  });
}

function openVaccineModal(pet, showToast, existingId = null) {
  const species = pet.species || 'Dog';
  const catalog = getVaccinesForSpecies(species);
  const allBrands = Array.from(new Set(catalog.flatMap((c) => c.brands || [])));
  const existing = existingId ? (pet.vaccines || []).find((v) => v.id === existingId) : null;

  openSimpleListModal(
    existing
      ? `Edit ${species} Vaccination — ${pet.name}`
      : `Log ${species} Vaccination — ${pet.name}`,
    `
      <div class="field full">
        <label>Quick-Select ${escapeHtml(species)} Vaccine (tap a pill or type below)</label>
        <div class="quick-pill-group" id="vaccine-pills">
          ${catalog
            .map(
              (v, idx) => `
              <button type="button" class="quick-pill ${existing?.name === v.name ? 'selected' : ''}" data-catalog-idx="${idx}">
                ${escapeHtml(v.short)}
              </button>`
            )
            .join('')}
        </div>
      </div>

      <div class="field full">
        <label for="vac-name">Vaccine Name *</label>
        <input id="vac-name" name="name" required list="vac-name-list" value="${escapeHtml(existing?.name || '')}" placeholder="e.g., DAPP / DHPP (5-Way), Rabies, Bordetella…">
        <datalist id="vac-name-list">
          ${catalog.map((v) => `<option value="${escapeHtml(v.name)}"></option>`).join('')}
        </datalist>
      </div>

      <div class="field">
        <label for="vac-stage">Dose / Series Stage (optional)</label>
        <select id="vac-stage" name="doseStage">
          ${VACCINE_DOSE_STAGES.map(
            (st) => `<option value="${escapeHtml(st)}" ${(existing?.doseStage || '') === st ? 'selected' : ''}>${escapeHtml(st || '— Select stage (optional) —')}</option>`
          ).join('')}
        </select>
      </div>

      <div class="field">
        <label for="vac-brand">Manufacturer / Product / Formulation</label>
        <input id="vac-brand" name="brand" list="vac-brand-list" value="${escapeHtml(existing?.brand || '')}" placeholder="e.g., Zoetis — CDV-CAV2-CPIV-CPV MLV">
        <datalist id="vac-brand-list">
          ${allBrands.map((b) => `<option value="${escapeHtml(b)}"></option>`).join('')}
        </datalist>
      </div>

      <div class="field full">
        <label>Date Given * (DD / MMM / YYYY)</label>
        ${renderDateDropdown('dateGiven', existing?.dateGiven || todayISO(), { required: true, minYear: 2010, maxYear: 2030 })}
      </div>

      <div class="field full">
        <label>Next Due Date — Optional (DD / MMM / YYYY)</label>
        ${renderDateDropdown('nextDueDate', existing?.nextDueDate || '', { required: false, minYear: 2020, maxYear: 2036 })}
        <span class="field-hint">Optional: leave blank for completed puppy/kitten series shots or one-time vaccines. Saved in ISO <code>yyyy/mm/dd</code>.</span>
      </div>

      <div class="field">
        <label for="vac-lot">Lot / Batch Number</label>
        <input id="vac-lot" name="lotNumber" value="${escapeHtml(existing?.lotNumber || '')}" placeholder="Optional">
      </div>
      <div class="field">
        <label for="vac-clinic">Administering Vet / Rescue / Clinic</label>
        <input id="vac-clinic" name="vetClinic" value="${escapeHtml(existing ? (existing.vetClinic || '') : (pet.vets?.[0]?.clinic || ''))}">
      </div>
      <div class="field full">
        <label>Requirement &amp; Future Dose Decision</label>
        <div style="display:flex; flex-wrap:wrap; gap:12px; align-items:center; padding:8px 12px; border:1px solid var(--border-subtle); border-radius:10px; background:var(--bg-subtle);">
          <label class="owner-chip-option" style="margin:0;">
            <input type="checkbox" name="isOptional" value="1" ${existing?.isOptional ? 'checked' : ''}>
            <span>Optional vaccine (not required by law)</span>
          </label>
          <label class="owner-chip-option" style="margin:0;">
            <input type="radio" name="giveDecision" value="give" ${existing?.giveDecision !== 'skip' ? 'checked' : ''}>
            <span>Give (Track &amp; Remind)</span>
          </label>
          <label class="owner-chip-option" style="margin:0;">
            <input type="radio" name="giveDecision" value="skip" ${existing?.giveDecision === 'skip' ? 'checked' : ''}>
            <span>Not Give (Skip Reminders)</span>
          </label>
        </div>
      </div>
      <div class="field full">
        <label for="vac-notes">Notes</label>
        <textarea id="vac-notes" name="notes" placeholder="e.g., Given at 3 months old by rescue">${escapeHtml(existing?.notes || '')}</textarea>
      </div>
    `,
    (fd) => {
      const dateGiven = readDateDropdown(fd, 'dateGiven', 'Date Given', true);
      const nextDueDate = readDateDropdown(fd, 'nextDueDate', 'Next Due Date', false);
      return {
        id: existing ? existing.id : uid('vac'),
        name: String(fd.get('name')).trim(),
        doseStage: String(fd.get('doseStage') || '').trim(),
        dateGiven,
        nextDueDate,
        brand: String(fd.get('brand') || '').trim(),
        lotNumber: String(fd.get('lotNumber') || '').trim(),
        vetClinic: String(fd.get('vetClinic') || '').trim(),
        isOptional: fd.get('isOptional') === '1',
        giveDecision: fd.get('giveDecision') === 'skip' ? 'skip' : 'give',
        notes: String(fd.get('notes') || '').trim(),
      };
    },
    pet,
    'vaccines',
    showToast,
    (dlg) => {
      const pillsWrap = dlg.querySelector('#vaccine-pills');
      const nameInput = dlg.querySelector('#vac-name');
      const brandInput = dlg.querySelector('#vac-brand');
      const brandList = dlg.querySelector('#vac-brand-list');
      if (!pillsWrap || !nameInput) return;

      pillsWrap.addEventListener('click', (ev) => {
        const pill = ev.target.closest('.quick-pill');
        if (!pill) return;
        const item = catalog[Number(pill.dataset.catalogIdx)];
        if (!item) return;
        pillsWrap.querySelectorAll('.quick-pill').forEach((b) => b.classList.remove('selected'));
        pill.classList.add('selected');
        nameInput.value = item.name;
        if (brandList && item.brands?.length) {
          brandList.innerHTML = item.brands
            .map((b) => `<option value="${escapeHtml(b)}"></option>`)
            .join('');
          if (brandInput && !brandInput.value.trim()) {
            brandInput.placeholder = item.brands[0];
          }
        }
      });
    },
    existing?.id || null
  );
}

function openPreventativeModal(pet, showToast, existingId = null) {
  const species = pet.species || 'Dog';
  const catalog = getPreventativesForSpecies(species);
  const existing = existingId ? (pet.preventatives || []).find((p) => p.id === existingId) : null;
  const frequencies = [
    'Monthly',
    'Every 2 Months',
    'Every 3 Months',
    'Every 6 Months',
    'Annual',
    'One-Time / As Directed',
  ];
  if (existing?.frequency && !frequencies.includes(existing.frequency)) {
    frequencies.unshift(existing.frequency);
  }

  openSimpleListModal(
    existing
      ? `Edit ${species} Preventative / Dewormer — ${pet.name}`
      : `Add ${species} Preventative / Dewormer — ${pet.name}`,
    `
      <div class="field full">
        <label>Quick-Select ${escapeHtml(species)} Preventative or Dewormer</label>
        <div class="quick-pill-group" id="prev-pills">
          ${catalog
            .map(
              (p, idx) => `
              <button type="button" class="quick-pill ${existing?.name === p.name ? 'selected' : ''}" data-catalog-idx="${idx}">
                ${escapeHtml(p.short)}
              </button>`
            )
            .join('')}
        </div>
      </div>

      <div class="field full">
        <label for="prev-name">Product / Treatment Name *</label>
        <input id="prev-name" name="name" required list="prev-name-list" value="${escapeHtml(existing?.name || '')}" placeholder="e.g., Simparica Trio, Quad Dewormer (Panacur + Pyrantel)…">
        <datalist id="prev-name-list">
          ${catalog.map((p) => `<option value="${escapeHtml(p.name)}"></option>`).join('')}
        </datalist>
      </div>

      <div class="field">
        <label for="prev-freq">Frequency</label>
        <select id="prev-freq" name="frequency">
          ${frequencies
            .map((f) => `<option ${(existing?.frequency || 'Monthly') === f ? 'selected' : ''}>${escapeHtml(f)}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field">
        <label for="prev-dose">Dosage</label>
        <input id="prev-dose" name="dosage" value="${escapeHtml(existing?.dosage || '')}" placeholder="e.g., 1 chewable">
      </div>

      <div class="field full">
        <label>Date Given / Last Given (DD / MMM / YYYY)</label>
        ${renderDateDropdown('lastGivenDate', existing ? existing.lastGivenDate || '' : todayISO(), { required: false, minYear: 2010, maxYear: 2030 })}
      </div>

      <div class="field full">
        <label>Next Due Date — Optional (DD / MMM / YYYY)</label>
        ${renderDateDropdown('nextDueDate', existing?.nextDueDate || '', { required: false, minYear: 2020, maxYear: 2036 })}
        <span class="field-hint">Optional: leave blank for one-time rescue dewormers or completed treatments.</span>
      </div>

      <div class="field full">
        <label for="prev-notes">Notes</label>
        <input id="prev-notes" name="notes" value="${escapeHtml(existing?.notes || '')}" placeholder="e.g., Heartworm + flea/tick monthly or day-1 rescue dewormer">
      </div>
    `,
    (fd) => ({
      id: existing ? existing.id : uid('prev'),
      name: String(fd.get('name')).trim(),
      frequency: String(fd.get('frequency')),
      dosage: String(fd.get('dosage') || '').trim(),
      lastGivenDate: readDateDropdown(fd, 'lastGivenDate', 'Date Given', false),
      nextDueDate: readDateDropdown(fd, 'nextDueDate', 'Next Due Date', false),
      notes: String(fd.get('notes') || '').trim(),
    }),
    pet,
    'preventatives',
    showToast,
    (dlg) => {
      const pillsWrap = dlg.querySelector('#prev-pills');
      const nameInput = dlg.querySelector('#prev-name');
      const freqSelect = dlg.querySelector('#prev-freq');
      const doseInput = dlg.querySelector('#prev-dose');
      if (!pillsWrap || !nameInput) return;

      pillsWrap.addEventListener('click', (ev) => {
        const pill = ev.target.closest('.quick-pill');
        if (!pill) return;
        const item = catalog[Number(pill.dataset.catalogIdx)];
        if (!item) return;
        pillsWrap.querySelectorAll('.quick-pill').forEach((b) => b.classList.remove('selected'));
        pill.classList.add('selected');
        nameInput.value = item.name;
        if (freqSelect && item.defaultFrequency) freqSelect.value = item.defaultFrequency;
        if (doseInput && item.defaultDosage) doseInput.value = item.defaultDosage;
      });
    },
    existing?.id || null
  );
}

function openMedModal(pet, showToast, existingId = null) {
  const existing = existingId ? (pet.medications || []).find((m) => m.id === existingId) : null;
  const isActive = existing ? existing.active !== false : true;
  openSimpleListModal(
    existing ? `Edit Medication / Supplement — ${pet.name}` : `Add Medication / Supplement for ${pet.name}`,
    `
      <div class="field full"><label>Medication Name *</label><input name="name" required value="${escapeHtml(existing?.name || '')}"></div>
      <div class="field"><label>Dosage *</label><input name="dosage" required value="${escapeHtml(existing?.dosage || '')}" placeholder="e.g., 1 tablet"></div>
      <div class="field"><label>Schedule</label><input name="schedule" value="${escapeHtml(existing?.schedule || '')}" placeholder="e.g., With dinner"></div>
      <div class="field">
        <label>Status</label>
        <select name="active">
          <option value="true" ${isActive ? 'selected' : ''}>Active</option>
          <option value="false" ${!isActive ? 'selected' : ''}>Completed</option>
        </select>
      </div>
      <div class="field full"><label>Notes</label><textarea name="notes">${escapeHtml(existing?.notes || '')}</textarea></div>
    `,
    (fd) => ({
      id: existing ? existing.id : uid('med'),
      name: String(fd.get('name')).trim(),
      dosage: String(fd.get('dosage')).trim(),
      schedule: String(fd.get('schedule') || '').trim(),
      active: String(fd.get('active')) !== 'false',
      notes: String(fd.get('notes') || '').trim(),
    }),
    pet,
    'medications',
    showToast,
    null,
    existing?.id || null
  );
}

function openHealthFlagsModal(pet, showToast) {
  const fieldsHtml = `
    <div class="field full">
      <label for="hf-allergies">Known Allergies (comma-separated)</label>
      <input id="hf-allergies" name="allergies" value="${escapeHtml((pet.allergies || []).join(', '))}" placeholder="e.g., Chicken meal, Bee stings">
    </div>
    <div class="field full">
      <label for="hf-conditions">Ongoing Conditions &amp; Notes (one per line)</label>
      <textarea id="hf-conditions" name="conditions" rows="4" placeholder="e.g., Mild seasonal allergies&#10;Sensitive stomach on rich treats">${escapeHtml((pet.conditions || []).join('\n'))}</textarea>
    </div>
  `;

  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body"><div class="form-grid">${fieldsHtml}</div></div>
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary" id="modal-submit-btn">${icon('check')} OK · Save</button>
      </div>
    </form>
  `;
  const dlg = showDialogHTML(`Edit Allergies & Conditions — ${pet.name}`, html);

  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
    const submitBtn = dlg.querySelector('#modal-submit-btn');
    const restoreBtn = () => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `${icon('check')} OK · Save`;
      }
    };
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving…';
    }

    try {
      const fd = new FormData(e.currentTarget);
      const allergies = String(fd.get('allergies') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const conditions = String(fd.get('conditions') || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      await savePet({ ...pet, allergies, conditions });
      closeDialog();
      showToast('Allergies & conditions updated.');
    } catch (err) {
      restoreBtn();
      showDialogError(dlg, err?.message || 'Could not update health flags.');
    }
  });
}

function openVetModal(pet, showToast, existingId = null) {
  const existing = existingId ? (pet.vets || []).find((v) => v.id === existingId) : null;
  const roles = ['Primary Vet', '24/7 Emergency', 'Specialist', 'Travel Accredited Vet'];
  openSimpleListModal(
    existing ? `Edit Veterinarian / Clinic` : `Add Veterinarian / Clinic`,
    `
      <div class="field"><label>Role</label><select name="role">${roles
        .map((r) => `<option ${(existing?.role || 'Primary Vet') === r ? 'selected' : ''}>${r}</option>`)
        .join('')}</select></div>
      <div class="field"><label>Clinic Name *</label><input name="clinic" required value="${escapeHtml(existing?.clinic || '')}"></div>
      <div class="field"><label>Doctor / Contact Name</label><input name="name" value="${escapeHtml(existing?.name || '')}"></div>
      <div class="field"><label>Phone *</label><input name="phone" required value="${escapeHtml(existing?.phone || '')}" placeholder="+1 (555) 123-4567"></div>
      <div class="field full"><label>Address</label><input name="address" value="${escapeHtml(existing?.address || '')}"></div>
      <div class="field full"><label>Hours</label><input name="hours" value="${escapeHtml(existing?.hours || '')}" placeholder="Mon–Sat 8 AM – 6 PM"></div>
      <div class="field full"><label>Notes</label><textarea name="notes">${escapeHtml(existing?.notes || '')}</textarea></div>
    `,
    (fd) => ({
      id: existing ? existing.id : uid('vet'),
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
    showToast,
    null,
    existing?.id || null
  );
}

function openVisitModal(pet, showToast, existingId = null) {
  const existing = existingId ? (pet.visits || []).find((v) => v.id === existingId) : null;
  const unit = store.settings.weightUnit;
  const lastLbs = [...(pet.visits || [])].reverse().find((v) => v.weightLbs)?.weightLbs;
  const suggested = lastLbs ? fromStoredLbs(lastLbs, unit) : '';
  const weightVal =
    existing && existing.weightLbs !== null && existing.weightLbs !== undefined && existing.weightLbs !== ''
      ? fromStoredLbs(existing.weightLbs, unit)
      : '';

  openSimpleListModal(
    existing ? `Edit Vet Visit — ${pet.name}` : `Log Vet Visit for ${pet.name}`,
    `
      <div class="field full">
        <label>Visit Date * (DD / MMM / YYYY)</label>
        ${renderDateDropdown('date', existing ? existing.date || '' : todayISO(), { required: true, minYear: 2010, maxYear: 2030 })}
      </div>
      <div class="field"><label>Recorded Weight (${escapeHtml(unit)})</label><input name="weight" type="number" step="0.1" value="${escapeHtml(weightVal)}" placeholder="${suggested}"></div>
      <div class="field"><label>Reason for Visit *</label><input name="reason" required value="${escapeHtml(existing?.reason || '')}" placeholder="Annual exam, vaccination, ear check…"></div>
      <div class="field"><label>Clinic</label><input name="clinic" value="${escapeHtml(existing ? existing.clinic || '' : pet.vets?.[0]?.clinic || '')}"></div>
      <div class="field"><label>Veterinarian</label><input name="vet" value="${escapeHtml(existing ? existing.vet || '' : pet.vets?.[0]?.name || '')}"></div>
      <div class="field full"><label>Diagnosis / Summary</label><input name="diagnosis" value="${escapeHtml(existing?.diagnosis || '')}"></div>
      <div class="field full">
        <label>Follow-up Date — Optional (DD / MMM / YYYY)</label>
        ${renderDateDropdown('followUpDate', existing?.followUpDate || '', { required: false, minYear: 2024, maxYear: 2034 })}
      </div>
      <div class="field full"><label>Follow-up Reason</label><input name="followUpReason" value="${escapeHtml(existing?.followUpReason || '')}" placeholder="e.g., Recheck ear"></div>
      <div class="field full"><label>Clinical Notes</label><textarea name="notes">${escapeHtml(existing?.notes || '')}</textarea></div>
    `,
    (fd) => {
      const wRaw = String(fd.get('weight') || '').trim();
      return {
        id: existing ? existing.id : uid('vis'),
        date: readDateDropdown(fd, 'date', 'Visit Date', true),
        weightLbs: wRaw !== '' ? toStoredLbs(Number(wRaw), unit) : null,
        reason: String(fd.get('reason')).trim(),
        clinic: String(fd.get('clinic') || '').trim(),
        vet: String(fd.get('vet') || '').trim(),
        diagnosis: String(fd.get('diagnosis') || '').trim(),
        followUpDate: readDateDropdown(fd, 'followUpDate', 'Follow-up Date', false),
        followUpReason: String(fd.get('followUpReason') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
      };
    },
    pet,
    'visits',
    showToast,
    null,
    existing?.id || null
  );
}

function openExpenseModal(pet, showToast, existingId = null, prefill = null) {
  const existing = existingId ? (pet.expenses || []).find((e) => e.id === existingId) : null;
  const seed = existing || prefill || {};
  const categories = [
    'Veterinary Care',
    'Daycare & Grooming',
    'Pet Insurance',
    'Online Pharmacy',
    'Chewy Purchases',
    'Starter Gear & Supplies',
    'Uber Pet & Transport',
    'Licenses & Microchip',
    'Adoption',
    'Boarding',
    'Medications',
    'Travel & Passport',
    'Grooming',
    'Veterinary',
    'Insurance Premium',
  ];
  if (seed?.category && !categories.includes(seed.category)) {
    categories.unshift(seed.category);
  }
  const statuses = ['Not Claimed', 'Pending', 'Submitted', 'Approved', 'Reimbursed', 'Denied'];

  const fieldsHtml = `
    <div class="field full">
      <label>Date * (DD / MMM / YYYY)</label>
      ${renderDateDropdown('date', seed.date || todayISO(), { required: true, minYear: 2015, maxYear: 2032 })}
    </div>
    <div class="field">
      <label>Category</label>
      <select name="category">
        ${categories
          .map((c) => `<option ${seed.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`)
          .join('')}
      </select>
    </div>
    <div class="field"><label>Total Amount (${escapeHtml(store.settings.currency)}) *</label><input name="amount" type="number" step="0.01" min="0" value="${seed.amount !== undefined && seed.amount !== null ? escapeHtml(seed.amount) : ''}" required></div>
    <div class="field full"><label>Vendor / Clinic *</label><input name="vendor" value="${escapeHtml(seed.vendor || '')}" required></div>
    <div class="field full"><label>Description *</label><input name="description" value="${escapeHtml(seed.description || '')}" required></div>
    <div class="field">
      <label>Insurance Claim Status</label>
      <select name="claimStatus">
        ${statuses
          .map((s) => `<option ${(seed.claimStatus || 'Not Claimed') === s ? 'selected' : ''}>${escapeHtml(s)}</option>`)
          .join('')}
      </select>
    </div>
    <div class="field"><label>Amount Reimbursed</label><input name="reimbursedAmount" type="number" step="0.01" min="0" value="${escapeHtml(seed.reimbursedAmount ?? 0)}"></div>
    ${
      existing
        ? ''
        : `<div class="field full">
             <label>Repeat Monthly (additional months, 0 = one-time)</label>
             <input name="repeatMonths" type="number" min="0" max="60" value="0">
             <div class="field-hint">Optional: enter e.g. 11 to also add the next 11 months automatically on the same day of month.</div>
           </div>`
    }
  `;

  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body"><div class="form-grid">${fieldsHtml}</div></div>
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary" id="modal-submit-btn">${icon('check')} OK · Save</button>
      </div>
    </form>
  `;
  const dlg = showDialogHTML(existing ? 'Edit Expense / Insurance Claim' : 'Log Expense / Insurance Claim', html);

  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
    const submitBtn = dlg.querySelector('#modal-submit-btn');
    const restoreBtn = () => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `${icon('check')} OK · Save`;
      }
    };
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving…';
    }

    try {
      const fd = new FormData(e.currentTarget);
      const baseItem = {
        id: existing ? existing.id : uid('exp'),
        date: readDateDropdown(fd, 'date', 'Expense Date', true),
        category: String(fd.get('category')),
        vendor: String(fd.get('vendor')).trim(),
        description: String(fd.get('description')).trim(),
        amount: Number(fd.get('amount') || 0),
        claimStatus: String(fd.get('claimStatus')),
        reimbursedAmount: Number(fd.get('reimbursedAmount') || 0),
        ...(existing?.sourceType ? { sourceType: existing.sourceType } : {}),
      };
      const existingList = pet.expenses || [];

      if (existing) {
        const nextList = existingList.map((entry) => (entry.id === existing.id ? baseItem : entry));
        await savePet({ ...pet, expenses: nextList });
        closeDialog();
        showToast('Record updated — Pet Passport synced.');
        return;
      }

      const repeatMonths = Math.max(0, Math.min(60, Math.trunc(Number(fd.get('repeatMonths') || 0))));
      if (repeatMonths === 0) {
        await savePet({ ...pet, expenses: [...existingList, baseItem] });
        if (typeof prefill?.onSaved === 'function') prefill.onSaved();
        closeDialog();
        showToast('Record saved — Finance ledger updated.');
        return;
      }

      const { created, skippedCount } = buildRecurringMonthlyExpenses(
        baseItem,
        1 + repeatMonths,
        existingList
      );
      if (!created.length) {
        restoreBtn();
        showDialogError(dlg, 'All of those monthly entries already exist in the Finance Ledger.');
        return;
      }
      await savePet({ ...pet, expenses: [...existingList, ...created] });
      closeDialog();
      showToast(
        `Added ${created.length} monthly expense${created.length === 1 ? '' : 's'}${skippedCount ? ` (${skippedCount} duplicate${skippedCount === 1 ? '' : 's'} skipped)` : ''}.`
      );
    } catch (err) {
      restoreBtn();
      showDialogError(dlg, err?.message || 'Could not save expense.');
    }
  });
}

function openRepeatExpenseModal(pet, existingId, showToast) {
  const existing = existingId ? (pet.expenses || []).find((e) => e.id === existingId) : null;
  if (!existing) {
    showToast('Expense entry not found.', true);
    return;
  }

  const defaultStartISO = addMonthsISO(existing.date, 1) || todayISO();
  const categories = [
    'Veterinary Care',
    'Daycare & Grooming',
    'Pet Insurance',
    'Online Pharmacy',
    'Chewy Purchases',
    'Uber Pet & Transport',
    'Licenses & Microchip',
    'Boarding',
    'Medications',
    'Travel & Passport',
    'Grooming',
    'Veterinary',
    'Insurance Premium',
  ];
  if (existing.category && !categories.includes(existing.category)) {
    categories.unshift(existing.category);
  }
  const statuses = ['Not Claimed', 'Pending', 'Submitted', 'Approved', 'Reimbursed', 'Denied'];

  const fieldsHtml = `
    <div class="field full">
      <div class="field-hint">
        Pre-filled from <strong>${escapeHtml(existing.vendor || existing.category)}</strong>. Adjust the start month or count below to generate consecutive monthly entries in one click (existing identical months are skipped automatically).
      </div>
    </div>
    <div class="field full">
      <label>Start Month Date * (DD / MMM / YYYY)</label>
      ${renderDateDropdown('startDate', defaultStartISO, { required: true, minYear: 2015, maxYear: 2032 })}
    </div>
    <div class="field">
      <label>Number of Monthly Entries *</label>
      <input name="monthsCount" type="number" min="1" max="60" value="11" required>
      <div class="field-hint">e.g. 11 adds 11 months from Start Date</div>
    </div>
    <div class="field">
      <label>Total Amount (${escapeHtml(store.settings.currency)}) *</label>
      <input name="amount" type="number" step="0.01" min="0" value="${escapeHtml(existing.amount ?? 0)}" required>
    </div>
    <div class="field">
      <label>Category</label>
      <select name="category">
        ${categories
          .map((c) => `<option ${c === existing.category ? 'selected' : ''}>${escapeHtml(c)}</option>`)
          .join('')}
      </select>
    </div>
    <div class="field">
      <label>Insurance Claim Status</label>
      <select name="claimStatus">
        ${statuses
          .map((s) => `<option ${s === (existing.claimStatus || 'Not Claimed') ? 'selected' : ''}>${escapeHtml(s)}</option>`)
          .join('')}
      </select>
    </div>
    <div class="field full">
      <label>Vendor / Clinic *</label>
      <input name="vendor" value="${escapeHtml(existing.vendor || '')}" required>
    </div>
    <div class="field full">
      <label>Description *</label>
      <input name="description" value="${escapeHtml(existing.description || '')}" required>
    </div>
    <div class="field">
      <label>Amount Reimbursed</label>
      <input name="reimbursedAmount" type="number" step="0.01" min="0" value="${escapeHtml(existing.reimbursedAmount ?? 0)}">
    </div>
  `;

  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body"><div class="form-grid">${fieldsHtml}</div></div>
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary" id="modal-submit-btn">${icon('check')} Generate Monthly Entries</button>
      </div>
    </form>
  `;
  const dlg = showDialogHTML('Repeat Monthly Expense', html);

  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
    const submitBtn = dlg.querySelector('#modal-submit-btn');
    const restoreBtn = () => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `${icon('check')} Generate Monthly Entries`;
      }
    };
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Generating…';
    }

    try {
      const fd = new FormData(e.currentTarget);
      const startDate = readDateDropdown(fd, 'startDate', 'Start Month Date', true);
      const monthsCount = Math.max(1, Math.min(60, Math.trunc(Number(fd.get('monthsCount') || 1))));
      const baseEntry = {
        id: '',
        date: startDate,
        category: String(fd.get('category')),
        vendor: String(fd.get('vendor')).trim(),
        description: String(fd.get('description')).trim(),
        amount: Number(fd.get('amount') || 0),
        claimStatus: String(fd.get('claimStatus')),
        reimbursedAmount: Number(fd.get('reimbursedAmount') || 0),
      };
      const existingList = pet.expenses || [];
      const { created, skippedCount } = buildRecurringMonthlyExpenses(
        baseEntry,
        monthsCount,
        existingList
      );
      if (!created.length) {
        restoreBtn();
        showDialogError(dlg, 'All requested monthly entries already exist in the Finance Ledger.');
        return;
      }

      await savePet({ ...pet, expenses: [...existingList, ...created] });
      closeDialog();
      showToast(
        `Added ${created.length} monthly entr${created.length === 1 ? 'y' : 'ies'}${skippedCount ? ` (${skippedCount} already present, skipped)` : ''}.`
      );
    } catch (err) {
      restoreBtn();
      showDialogError(dlg, err?.message || 'Could not generate monthly entries.');
    }
  });
}

function openTiterModal(pet, showToast, existingId = null) {
  const existing = existingId ? (pet.titerTests || []).find((t) => t.id === existingId) : null;
  openSimpleListModal(
    existing ? `Edit FAVN / Rabies Antibody Titer` : `Add FAVN / Rabies Antibody Titer`,
    `
      <div class="field full">
        <label>Blood Sample Date * (DD / MMM / YYYY)</label>
        ${renderDateDropdown('sampleDate', existing ? existing.sampleDate || '' : todayISO(), { required: true, minYear: 2015, maxYear: 2032 })}
      </div>
      <div class="field"><label>Result (IU/mL) *</label><input name="resultIuMl" type="number" step="0.01" required value="${escapeHtml(existing?.resultIuMl || '')}" placeholder="e.g., 2.84"></div>
      <div class="field"><label>Certificate Number</label><input name="certificateNo" value="${escapeHtml(existing?.certificateNo || '')}"></div>
      <div class="field full"><label>Approved Laboratory *</label><input name="labName" required value="${escapeHtml(existing?.labName || '')}" placeholder="Kansas State University Rabies Lab (FAVN)"></div>
      <div class="field full"><label>Notes</label><textarea name="notes">${escapeHtml(existing?.notes || '')}</textarea></div>
    `,
    (fd) => {
      const res = Number(fd.get('resultIuMl') || 0);
      return {
        id: existing ? existing.id : uid('titer'),
        sampleDate: readDateDropdown(fd, 'sampleDate', 'Blood Sample Date', true),
        resultIuMl: String(fd.get('resultIuMl')),
        status: res >= 0.5 ? 'Pass (≥ 0.5 IU/mL)' : 'Below 0.5 IU/mL Threshold',
        labName: String(fd.get('labName')).trim(),
        certificateNo: String(fd.get('certificateNo') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
      };
    },
    pet,
    'titerTests',
    showToast,
    null,
    existing?.id || null
  );
}

function openTravelModal(pet, showToast, existingId = null) {
  const existing = existingId ? (pet.travelPlans || []).find((t) => t.id === existingId) : null;
  const currentPreset = existing?.presetKey || 'EU';
  const presets = Object.entries(TRAVEL_DESTINATION_PRESETS)
    .map(([k, v]) => `<option value="${k}" ${currentPreset === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>`)
    .join('');
  openSimpleListModal(
    existing ? `Edit International Trip — ${pet.name}` : `Plan International Trip for ${pet.name}`,
    `
      <div class="field full"><label>Compliance Preset</label><select name="presetKey">${presets}</select></div>
      <div class="field full"><label>Destination City / Country *</label><input name="destination" required value="${escapeHtml(existing?.destination || '')}" placeholder="e.g., London, UK or Mumbai, India"></div>
      <div class="field full">
        <label>Departure Date * (DD / MMM / YYYY)</label>
        ${renderDateDropdown('departureDate', existing?.departureDate || '', { required: true, minYear: 2025, maxYear: 2036 })}
      </div>
      <div class="field full">
        <label>Return Date — Optional (DD / MMM / YYYY)</label>
        ${renderDateDropdown('returnDate', existing?.returnDate || '', { required: false, minYear: 2025, maxYear: 2036 })}
      </div>
      <div class="field full"><label>Airline / Booking Reference</label><input name="airline" value="${escapeHtml(existing?.airline || '')}"></div>
      <div class="field full">
        <label>Health Certificate Endorsed Date — Optional (DD / MMM / YYYY)</label>
        ${renderDateDropdown('healthCertIssuedDate', existing?.healthCertIssuedDate || '', { required: false, minYear: 2025, maxYear: 2036 })}
      </div>
      <div class="field full"><label class="checkbox-row"><input type="checkbox" name="requiresTapeworm" value="1" ${existing?.requiresTapeworm ? 'checked' : ''}> Requires Tapeworm 24–120h window</label></div>
      <div class="field full"><label>Notes</label><textarea name="notes">${escapeHtml(existing?.notes || '')}</textarea></div>
    `,
    (fd) => {
      const presetKey = String(fd.get('presetKey') || 'EU');
      const preset = TRAVEL_DESTINATION_PRESETS[presetKey] || TRAVEL_DESTINATION_PRESETS.CUSTOM;
      const keepChecklist = existing && existing.presetKey === presetKey && Array.isArray(existing.checklist);
      return {
        id: existing ? existing.id : uid('trip'),
        presetKey,
        destination: String(fd.get('destination')).trim(),
        departureDate: readDateDropdown(fd, 'departureDate', 'Departure Date', true),
        returnDate: readDateDropdown(fd, 'returnDate', 'Return Date', false),
        airline: String(fd.get('airline') || '').trim(),
        healthCertIssuedDate: readDateDropdown(fd, 'healthCertIssuedDate', 'Health Certificate Date', false),
        requiresTapeworm: Boolean(fd.get('requiresTapeworm')) || (!existing && preset.requiresTapeworm),
        checklist: keepChecklist
          ? existing.checklist
          : preset.checklist.map((text, idx) => ({
              id: uid(`chk_${idx}`),
              text,
              done: false,
            })),
        notes: String(fd.get('notes') || '').trim(),
      };
    },
    pet,
    'travelPlans',
    showToast,
    null,
    existing?.id || null
  );
}

function openFacilityModal(pet, showToast, existingId = null) {
  const existing = existingId ? (pet.boardingFacilities || []).find((f) => f.id === existingId) : null;
  const types = ['Boarding Kennel', 'Pet Sitter', 'Groomer', 'Doggy Daycare'];
  if (existing?.type && !types.includes(existing.type)) types.unshift(existing.type);
  const reqVaxStr = existing
    ? (existing.requiredVaccines || []).join(', ')
    : 'Rabies, DHPP, Bordetella';
  openSimpleListModal(
    existing ? `Edit Facility / Sitter` : `Add Boarding Kennel, Groomer or Sitter`,
    `
      <div class="field"><label>Type</label><select name="type">${types
        .map((t) => `<option ${(existing?.type || 'Boarding Kennel') === t ? 'selected' : ''}>${escapeHtml(t)}</option>`)
        .join('')}</select></div>
      <div class="field"><label>Name *</label><input name="name" required value="${escapeHtml(existing?.name || '')}"></div>
      <div class="field"><label>Phone</label><input name="phone" value="${escapeHtml(existing?.phone || '')}"></div>
      <div class="field"><label>Hours / Drop-off Rules</label><input name="hours" value="${escapeHtml(existing?.hours || '')}"></div>
      <div class="field full"><label>Address</label><input name="address" value="${escapeHtml(existing?.address || '')}"></div>
      <div class="field full"><label>Required Vaccines (comma-separated)</label><input name="requiredVaccines" value="${escapeHtml(reqVaxStr)}"></div>
      <div class="field full"><label>Notes</label><textarea name="notes">${escapeHtml(existing?.notes || '')}</textarea></div>
    `,
    (fd) => ({
      id: existing ? existing.id : uid('brd'),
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
    showToast,
    null,
    existing?.id || null
  );
}

function openStayModal(pet, showToast, existingId = null) {
  const existing = existingId ? (pet.boardingStays || []).find((s) => s.id === existingId) : null;
  const facilities = pet.boardingFacilities || [];
  openSimpleListModal(
    existing ? `Edit Boarding Stay — ${pet.name}` : `Book / Log Boarding Stay for ${pet.name}`,
    `
      <div class="field full">
        <label>Facility / Sitter Name *</label>
        <input name="facilityName" required list="fac-datalist" value="${escapeHtml(existing ? existing.facilityName || '' : facilities[0]?.name || '')}">
        <datalist id="fac-datalist">${facilities.map((f) => `<option value="${escapeHtml(f.name)}"></option>`).join('')}</datalist>
      </div>
      <div class="field full">
        <label>Check-In Date * (DD / MMM / YYYY)</label>
        ${renderDateDropdown('checkInDate', existing ? existing.checkInDate || '' : todayISO(), { required: true, minYear: 2024, maxYear: 2034 })}
      </div>
      <div class="field full">
        <label>Check-Out Date * (DD / MMM / YYYY)</label>
        ${renderDateDropdown('checkOutDate', existing?.checkOutDate || '', { required: true, minYear: 2024, maxYear: 2034 })}
      </div>
      <div class="field full"><label>Estimated Cost (${escapeHtml(store.settings.currency)})</label><input name="cost" type="number" step="0.01" min="0" value="${existing && existing.cost ? escapeHtml(existing.cost) : ''}"></div>
      <div class="field full"><label>Notes</label><textarea name="notes">${escapeHtml(existing?.notes || '')}</textarea></div>
    `,
    (fd) => {
      const fname = String(fd.get('facilityName')).trim();
      const matched = facilities.find((f) => f.name.toLowerCase() === fname.toLowerCase());
      return {
        id: existing ? existing.id : uid('stay'),
        facilityId: matched?.id || existing?.facilityId || '',
        facilityName: fname,
        checkInDate: readDateDropdown(fd, 'checkInDate', 'Check-In Date', true),
        checkOutDate: readDateDropdown(fd, 'checkOutDate', 'Check-Out Date', true),
        cost: Number(fd.get('cost') || 0),
        notes: String(fd.get('notes') || '').trim(),
        packingList: existing?.packingList?.length
          ? existing.packingList
          : [
              { id: uid('pk'), text: 'Pre-portioned meals & treats', done: false },
              { id: uid('pk'), text: 'Medications / supplements', done: false },
              { id: uid('pk'), text: 'Comfort blanket or favorite toy', done: false },
              { id: uid('pk'), text: 'Printed Kennel Readiness Packet', done: false },
            ],
      };
    },
    pet,
    'boardingStays',
    showToast,
    null,
    existing?.id || null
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
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} OK · Save Care Guide</button>
      </div>
    </form>
  `;
  const dlg = showDialogHTML(`Edit ${pet.name}’s Family Care Guide`, html);
  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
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
      showDialogError(dlg, err?.message || 'Could not save Care Guide.');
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
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} OK · Upload</button>
      </div>
    </form>
  `;
  const dlg = showDialogHTML(`Upload Scan for ${pet.name}`, html);
  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
    const fd = new FormData(e.currentTarget);
    const file = fd.get('file');
    if (!file || !file.size) return;
    try {
      await addPetDocument(pet, file, String(fd.get('category') || 'Other'));
      closeDialog();
      showToast(`${file.name} uploaded to vault.`);
    } catch (err) {
      showDialogError(dlg, err?.message || 'Could not upload file.');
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
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} OK · Save Alerts</button>
      </div>
    </form>
  `;
  const dlg = showDialogHTML(`Configure Alerts — ${hh.name}`, html);
  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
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
      showDialogError(dlg, err?.message || 'Could not save alert configuration.');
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

const DAYCARE_BOARDING_POINTS = [
  'Radnor Veterinary Hospital',
  'Bryn Mawr Veterinary Hospital',
  'Ilovedogs',
];

function openDaycarePackModal(pet, showToast) {
  const pack = normalizeDaycarePack(pet.daycarePack);
  const selectedPoint = DAYCARE_BOARDING_POINTS.includes(pack.facilityName)
    ? pack.facilityName
    : DAYCARE_BOARDING_POINTS[0];

  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body">
        <div class="form-grid">
          <div class="field full">
            <label for="dc-facility">Boarding Point / Daycare *</label>
            <select id="dc-facility" name="facilityName" required>
              ${DAYCARE_BOARDING_POINTS.map(
                (pt) =>
                  `<option value="${escapeHtml(pt)}" ${selectedPoint === pt ? 'selected' : ''}>${escapeHtml(pt)}</option>`
              ).join('')}
            </select>
          </div>
          <div class="field">
            <label for="dc-paid">Paid Days in Pack *</label>
            <input id="dc-paid" name="paidDays" type="number" min="1" max="60" required value="${pack.paidDays}">
          </div>
          <div class="field">
            <label for="dc-bonus">Free Bonus Days (+1 Free)</label>
            <input id="dc-bonus" name="bonusDays" type="number" min="0" max="20" required value="${pack.bonusDays}">
          </div>
          <div class="field">
            <label for="dc-used">Days Logged / Checked In So Far *</label>
            <input id="dc-used" name="usedDays" type="number" min="0" max="80" required value="${pack.usedDays}">
            <span class="field-hint">Set the exact number of days already used out of the total pack.</span>
          </div>
          <div class="field">
            <label for="dc-price">Billing Charge / Pack Price (${escapeHtml(store.settings.currency)})</label>
            <input id="dc-price" name="packPrice" type="number" step="0.01" min="0" value="${pack.packPrice > 0 ? pack.packPrice : ''}" placeholder="e.g., 440.00">
            <span class="field-hint">Automatically accounted in the <strong>Finance</strong> ledger.</span>
          </div>
          <div class="field">
            <label for="dc-packs">Completed Packs History</label>
            <input id="dc-packs" name="packsCompleted" type="number" min="0" value="${pack.packsCompleted}">
          </div>
          <div class="field">
            <label>Pack Purchased / Started Date (DD / MMM / YYYY)</label>
            ${renderDateDropdown('packPurchasedDate', pack.packPurchasedDate || todayISO(), { required: false, minYear: 2022, maxYear: 2034 })}
          </div>
        </div>
      </div>
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${icon('check')} OK · Save Counter &amp; Billing</button>
      </div>
    </form>
  `;

  const dlg = showDialogHTML(`Daycare & Grooming Pack Counter — ${pet.name}`, html);
  dlg.querySelector('#modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
    const fd = new FormData(e.currentTarget);
    const paidDays = Math.max(1, Number.parseInt(fd.get('paidDays'), 10) || 10);
    const bonusDays = Math.max(0, Number.parseInt(fd.get('bonusDays'), 10) ?? 1);
    const totalDays = paidDays + bonusDays;
    const rawUsed = Number.parseInt(fd.get('usedDays'), 10);
    if (Number.isNaN(rawUsed) || rawUsed < 0 || rawUsed > totalDays) {
      showDialogError(dlg, `Logged days must be between 0 and ${totalDays} (${paidDays} + ${bonusDays} free).`);
      return;
    }
    const rawPrice = Number(fd.get('packPrice') || 0);
    if (Number.isNaN(rawPrice) || rawPrice < 0) {
      showDialogError(dlg, 'Pack billing price must be 0 or greater.');
      return;
    }
    try {
      const purchased = readDateDropdown(fd, 'packPurchasedDate', 'Pack Purchased Date', false);
      const { daycarePack, expenses } = syncDaycarePackToExpenses(pet, {
        facilityName: String(fd.get('facilityName') || '').trim(),
        paidDays,
        bonusDays,
        usedDays: rawUsed,
        packPrice: rawPrice,
        linkedExpenseId: pack.linkedExpenseId,
        packsCompleted: Math.max(0, Number.parseInt(fd.get('packsCompleted'), 10) || 0),
        packPurchasedDate: purchased,
        checkIns: pack.checkIns,
      });
      await savePet({
        ...pet,
        daycarePack,
        expenses,
      });
      closeDialog();
      showToast(
        daycarePack.packPrice > 0
          ? `Saved ${rawUsed}/${totalDays} pack & synced billing charge to Finance.`
          : `Daycare counter saved: ${rawUsed}/${totalDays} used (${totalDays - rawUsed} left).`
      );
    } catch (err) {
      showDialogError(dlg, err?.message || 'Could not save daycare pack counter.');
    }
  });
}

function openInstallPWAModal(opts = {}, showToast = () => {}) {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const detectedIOS =
    /iphone|ipad|ipod/i.test(ua) ||
    (typeof navigator !== 'undefined' &&
      navigator.platform === 'MacIntel' &&
      navigator.maxTouchPoints > 1);
  let tab = opts.platform || (detectedIOS ? 'ios' : 'android');
  const shareUrl =
    typeof window !== 'undefined' && /^https?:$/i.test(window.location?.protocol)
      ? window.location.href.split('#')[0]
      : 'https://ajnayar.github.io/miles-and-poppy/';

  const renderPanel = (activeTab) => {
    if (activeTab === 'ios') {
      return `
        <div class="record-list">
          <div class="record-row">
            <div class="record-row-main">
              <strong>1. Open in Apple Safari</strong>
              <span class="field-hint">On iPhone or iPad, iOS only installs home-screen web apps from Safari. Copy the link below if you opened this inside another app.</span>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <strong>2. Tap the Safari Share Button (□↑)</strong>
              <span class="field-hint">Found at the bottom bar on iPhone or top-right toolbar on iPad.</span>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <strong>3. Choose “Add to Home Screen” → “Add”</strong>
              <span class="field-hint">Scroll down in the Share sheet, tap <strong>Add to Home Screen</strong>, and confirm. Miles &amp; Poppy will appear alongside your other apps with offline access.</span>
            </div>
          </div>
        </div>
      `;
    }
    return `
      <div class="record-list">
        <div class="record-row">
          <div class="record-row-main">
            <strong>1. Tap “Install App Now” or Browser Menu (⋮)</strong>
            <span class="field-hint">In Chrome, Edge, or Samsung Internet, tap the native prompt button below if shown, or open the browser’s top-right <strong>⋮</strong> menu.</span>
          </div>
        </div>
        <div class="record-row">
          <div class="record-row-main">
            <strong>2. Tap “Install app” or “Add to Home screen”</strong>
            <span class="field-hint">Confirm <strong>Install</strong> when Android asks to install Miles &amp; Poppy.</span>
          </div>
        </div>
        <div class="record-row">
          <div class="record-row-main">
            <strong>3. Launch Offline Anytime</strong>
            <span class="field-hint">Opens full-screen cleanly without browser bars and keeps passport &amp; care sheets cached offline.</span>
          </div>
        </div>
      </div>
    `;
  };

  const html = `
    <div class="dialog-body">
      <div class="subtabs" role="tablist" aria-label="Choose mobile platform" style="margin-bottom:14px;">
        <button type="button" class="subtab-btn" role="tab" data-install-tab="ios" aria-selected="${tab === 'ios'}">
          iOS (iPhone / iPad)
        </button>
        <button type="button" class="subtab-btn" role="tab" data-install-tab="android" aria-selected="${tab === 'android'}">
          Android (Chrome / Edge)
        </button>
      </div>
      <div id="install-guide-panel">${renderPanel(tab)}</div>
      <div style="margin-top:14px;">
        <label for="modal-install-url" class="p-label">Direct App Link</label>
        <input id="modal-install-url" class="share-url-input" type="text" readonly value="${escapeHtml(shareUrl)}">
      </div>
    </div>
    <div class="dialog-footer">
      <button type="button" class="btn" id="modal-copy-install-url">${icon('copy')} Copy Link</button>
      ${
        opts.canPrompt
          ? `<button type="button" class="btn btn-sage" id="modal-trigger-android-install">${icon('download')} Install App Now</button>`
          : ''
      }
      <button type="button" class="btn btn-primary" data-dialog-close>Done</button>
    </div>
  `;

  const dlg = showDialogHTML('Install Miles & Poppy PWA (iOS & Android)', html);
  const panel = dlg.querySelector('#install-guide-panel');
  dlg.querySelectorAll('[data-install-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tab = btn.dataset.installTab;
      dlg.querySelectorAll('[data-install-tab]').forEach((b) =>
        b.setAttribute('aria-selected', String(b.dataset.installTab === tab))
      );
      if (panel) panel.innerHTML = renderPanel(tab);
    });
  });

  dlg.querySelector('#modal-copy-install-url')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // ignore
    }
    showToast('App link copied to clipboard!');
  });

  dlg.querySelector('#modal-trigger-android-install')?.addEventListener('click', () => {
    closeDialog();
    if (typeof opts.onTriggerNativeInstall === 'function') opts.onTriggerNativeInstall();
  });
}

function openImportBackupModal(showToast) {
  const editableHouseholds = getEditableHouseholds();
  if (!editableHouseholds.length) {
    showToast('Read-only access: only Editors can restore a JSON backup.', true);
    return;
  }

  let validatedBackup = null;
  const modeLabel = store.mode === 'drive' ? 'Live Google Drive' : 'Interactive Demo Mode';

  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body">
        <div class="form-grid">
          <div class="field full">
            <label for="backup-file-input">Select Miles &amp; Poppy JSON Backup *</label>
            <input id="backup-file-input" name="backupFile" type="file" accept=".json,application/json" required>
            <span class="field-hint">
              Validated 100% locally in your browser before restoring into <strong>${escapeHtml(modeLabel)}</strong>.
            </span>
          </div>

          <div id="backup-preview-box" class="field full" hidden></div>

          <div class="field full">
            <label for="backup-restore-mode">Restore Mode</label>
            <select id="backup-restore-mode" name="restoreMode">
              <option value="merge" selected>Merge &amp; Update (Recommended — updates matching pets &amp; adds missing pets without deleting others)</option>
              <option value="replace">Replace Editable Pets (Overwrites pets in your editable household with this backup)</option>
            </select>
            <span class="field-hint">
              Tip: Download a fresh JSON Backup first before running a full Replace restore.
            </span>
          </div>
        </div>
      </div>
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary" id="modal-submit-btn" disabled>
          ${icon('upload')} OK · Restore Backup
        </button>
      </div>
    </form>
  `;

  const dlg = showDialogHTML('Restore JSON Backup', html);
  const fileInput = dlg.querySelector('#backup-file-input');
  const previewBox = dlg.querySelector('#backup-preview-box');
  const submitBtn = dlg.querySelector('#modal-submit-btn');

  fileInput?.addEventListener('change', async () => {
    clearDialogError(dlg);
    validatedBackup = null;
    if (previewBox) {
      previewBox.hidden = true;
      previewBox.innerHTML = '';
    }
    if (submitBtn) submitBtn.disabled = true;

    const file = fileInput.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      validatedBackup = parseAndValidateBackup(text);
      const { summary } = validatedBackup;
      const exportedLabel = summary.exportedAt
        ? new Date(summary.exportedAt).toLocaleString()
        : 'Unknown date';

      if (previewBox) {
        previewBox.innerHTML = `
          <div class="readiness-banner pass" style="margin:0; flex-direction:column; align-items:flex-start; gap:6px;">
            <strong>Valid Backup Ready: ${summary.petCount} pet${summary.petCount === 1 ? '' : 's'} (${escapeHtml(summary.petNames.join(', '))})</strong>
            <div style="font-size:0.84rem;">
              Exported: ${escapeHtml(exportedLabel)} ·
              ${summary.vaccineCount} vaccine${summary.vaccineCount === 1 ? '' : 's'} ·
              ${summary.preventativeCount} preventative${summary.preventativeCount === 1 ? '' : 's'} ·
              ${summary.visitCount} visit${summary.visitCount === 1 ? '' : 's'} ·
              ${summary.expenseCount} expense${summary.expenseCount === 1 ? '' : 's'}
            </div>
          </div>
        `;
        previewBox.hidden = false;
      }
      if (submitBtn) submitBtn.disabled = false;
    } catch (err) {
      showDialogError(dlg, err?.message || 'Could not read or validate this JSON backup file.');
    }
  });

  dlg.querySelector('#modal-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
    if (!validatedBackup) {
      showDialogError(dlg, 'Please choose a valid Miles & Poppy JSON backup file first.');
      return;
    }

    const fd = new FormData(e.currentTarget);
    const restoreMode = String(fd.get('restoreMode') || 'merge') === 'replace' ? 'replace' : 'merge';

    if (
      restoreMode === 'replace' &&
      !window.confirm(
        `Replace all pets in your editable household with the ${validatedBackup.summary.petCount} pet(s) from this backup? Existing editable pets not in this file will be removed.`
      )
    ) {
      return;
    }

    const restoreBtn = () => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `${icon('upload')} OK · Restore Backup`;
      }
    };
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = store.mode === 'drive' ? 'Restoring to Google Drive…' : 'Restoring…';
    }

    try {
      const res = await restoreFromJsonBackup(validatedBackup, { mode: restoreMode });
      closeDialog();
      const parts = [];
      if (res.updatedCount) parts.push(`${res.updatedCount} updated`);
      if (res.addedCount) parts.push(`${res.addedCount} added`);
      if (res.skippedReadOnlyCount) parts.push(`${res.skippedReadOnlyCount} read-only skipped`);
      showToast(
        `Restored ${res.restoredCount} pet profile${res.restoredCount === 1 ? '' : 's'}${parts.length ? ` (${parts.join(', ')})` : ''}.`
      );
    } catch (err) {
      restoreBtn();
      showDialogError(dlg, err?.message || 'Could not restore JSON backup.');
    }
  });
}

function openDaycareCheckinEditModal(pet, showToast, checkinId) {
  const pack = normalizeDaycarePack(pet.daycarePack);
  const existing = (pack.checkIns || []).find((c) => c.id === checkinId);
  if (!existing) {
    showToast('Check-in entry not found.', true);
    return;
  }

  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body">
        <div class="form-grid">
          <div class="field full">
            <label>Check-In Date * (DD / MMM / YYYY)</label>
            ${renderDateDropdown('date', existing.date || todayISO(), { required: true, minYear: 2024, maxYear: 2034 })}
          </div>
          <div class="field full">
            <label for="dc-edit-fac">Facility / Daycare Name *</label>
            <input id="dc-edit-fac" name="facilityName" required value="${escapeHtml(existing.facilityName || pack.facilityName || 'Daycare & Grooming')}">
          </div>
          <div class="field full">
            <label class="checkbox-row">
              <input type="checkbox" name="isBonusDay" value="1" ${existing.isBonusDay ? 'checked' : ''}>
              Free +1 Bonus Day
            </label>
          </div>
          <div class="field full">
            <label for="dc-edit-note">Note</label>
            <input id="dc-edit-note" name="note" value="${escapeHtml(existing.note || '')}" placeholder="e.g., Full day, picked up 5:30 PM">
          </div>
        </div>
      </div>
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary" id="modal-submit-btn">${icon('check')} OK · Save Check-In</button>
      </div>
    </form>
  `;

  const dlg = showDialogHTML(`Edit Daycare Check-In — ${pet.name}`, html);
  dlg.querySelector('#modal-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
    const submitBtn = dlg.querySelector('#modal-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving…';
    }
    try {
      const fd = new FormData(e.currentTarget);
      const updatedEntry = {
        ...existing,
        date: readDateDropdown(fd, 'date', 'Check-In Date', true),
        facilityName: String(fd.get('facilityName') || '').trim(),
        isBonusDay: Boolean(fd.get('isBonusDay')),
        note: String(fd.get('note') || '').trim(),
      };
      const nextCheckIns = (pack.checkIns || []).map((c) => (c.id === existing.id ? updatedEntry : c));
      await savePet({
        ...pet,
        daycarePack: {
          ...pet.daycarePack,
          facilityName: pack.facilityName,
          paidDays: pack.paidDays,
          bonusDays: pack.bonusDays,
          usedDays: pack.usedDays,
          packPrice: pack.packPrice,
          linkedExpenseId: pack.linkedExpenseId,
          packsCompleted: pack.packsCompleted,
          packPurchasedDate: pack.packPurchasedDate,
          checkIns: nextCheckIns,
        },
      });
      closeDialog();
      showToast('Daycare check-in updated.');
    } catch (err) {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `${icon('check')} OK · Save Check-In`;
      }
      showDialogError(dlg, err?.message || 'Could not update check-in.');
    }
  });
}

function openInsurancePlanModal(pet, showToast) {
  const plan = pet.insurancePlan || {};
  const inferred = getPendingInsurancePrompt({ ...pet, insurancePlan: { ...plan, skippedMonths: [] } });
  const provider = plan.provider || pet.passport?.insuranceProvider || inferred?.provider || 'Spot Pet Insurance';
  const monthlyAmount = plan.monthlyAmount || inferred?.monthlyAmount || 60.91;
  const billingDay = plan.billingDay || inferred?.billingDay || 2;
  const enabled = plan.enabled !== false;

  const html = `
    <form id="modal-form" class="dialog-form">
      <div class="dialog-body">
        <div class="form-grid">
          <div class="field full">
            <label class="checkbox-row">
              <input type="checkbox" name="enabled" value="1" ${enabled ? 'checked' : ''}>
              Prompt me monthly to confirm &amp; auto-increment Pet Insurance
            </label>
          </div>
          <div class="field full">
            <label for="ins-plan-provider">Insurance Provider *</label>
            <input id="ins-plan-provider" name="provider" required value="${escapeHtml(provider)}">
          </div>
          <div class="field">
            <label for="ins-plan-amt">Monthly Premium (${escapeHtml(store.settings.currency)}) *</label>
            <input id="ins-plan-amt" name="monthlyAmount" type="number" step="0.01" min="0" required value="${escapeHtml(monthlyAmount)}">
          </div>
          <div class="field">
            <label for="ins-plan-day">Billing Day of Month (1–28)</label>
            <input id="ins-plan-day" name="billingDay" type="number" min="1" max="28" value="${escapeHtml(billingDay)}">
          </div>
        </div>
      </div>
      <div id="dialog-alert" class="dialog-alert" role="alert" hidden></div>
      <div class="dialog-footer">
        <button type="button" class="btn" data-dialog-close>Cancel</button>
        <button type="submit" class="btn btn-primary" id="modal-submit-btn">${icon('check')} OK · Save Plan</button>
      </div>
    </form>
  `;

  const dlg = showDialogHTML(`Monthly Insurance Auto-Pay — ${pet.name}`, html);
  dlg.querySelector('#modal-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearDialogError(dlg);
    const submitBtn = dlg.querySelector('#modal-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving…';
    }
    try {
      const fd = new FormData(e.currentTarget);
      await savePet({
        ...pet,
        insurancePlan: {
          ...plan,
          enabled: Boolean(fd.get('enabled')),
          provider: String(fd.get('provider') || '').trim(),
          monthlyAmount: Number(fd.get('monthlyAmount') || 0),
          billingDay: Math.max(1, Math.min(28, Math.trunc(Number(fd.get('billingDay') || 1)))),
        },
      });
      closeDialog();
      showToast('Monthly insurance auto-pay settings saved.');
    } catch (err) {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `${icon('check')} OK · Save Plan`;
      }
      showDialogError(dlg, err?.message || 'Could not save insurance plan.');
    }
  });
}


