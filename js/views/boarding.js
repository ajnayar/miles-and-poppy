/* ==========================================================================
   Boarding Directory + Automated Kennel Vaccine Readiness + Family Care Guide
   ========================================================================== */

import { icon } from '../icons.js';
import { canEditPet, getActivePet } from '../store.js';
import {
  addDaysISO,
  escapeHtml,
  evaluateBoardingReadiness,
  formatCurrency,
  formatDate,
  formatDateDash,
  normalizeDaycarePack,
  safeMapsHref,
  safeTelHref,
  todayISO,
} from '../utils.js';

export function renderBoardingView(store) {
  const pet = getActivePet();
  if (!pet) {
    return `<div class="empty-state"><p>Select or add a pet to view grooming, daycare, and boarding details.</p></div>`;
  }
  const editable = canEditPet(pet);
  const validTabs = new Set(['grooming', 'readiness', 'directory', 'care']);
  const sub = validTabs.has(store.boardingSubTab) ? store.boardingSubTab : 'grooming';
  const ownersText = (pet.owners || []).length ? `Owners: ${pet.owners.join(', ')}` : 'Family Pet';

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">${escapeHtml(ownersText)} · ${editable ? 'Editor' : 'View-Only'}</div>
        <h1>${escapeHtml(pet.name)}’s Grooming, Daycare &amp; Boarding</h1>
      </div>
      <div class="page-header-actions">
        <button type="button" class="btn" data-action="print-pdf" data-pdf="kennel" data-pet-id="${escapeHtml(pet.id)}">
          ${icon('print')} Kennel Packet PDF
        </button>
        <button type="button" class="btn btn-primary" data-action="print-pdf" data-pdf="care" data-pet-id="${escapeHtml(pet.id)}">
          ${icon('print')} Family Care Sheet PDF
        </button>
      </div>
    </header>

    <div class="subtabs" role="tablist" aria-label="Grooming and boarding sections">
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'grooming'}" data-action="subtab" data-group="boarding" data-tab="grooming">
        Grooming &amp; Daycare
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'readiness'}" data-action="subtab" data-group="boarding" data-tab="readiness">
        Kennel Readiness &amp; Stays
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'directory'}" data-action="subtab" data-group="boarding" data-tab="directory">
        All Facilities (${pet.boardingFacilities?.length || 0})
      </button>
      <button type="button" class="subtab-btn" role="tab" aria-selected="${sub === 'care'}" data-action="subtab" data-group="boarding" data-tab="care">
        Family Care Guide
      </button>
    </div>

    ${sub === 'grooming' ? renderGroomingDaycareTab(pet, editable, store.settings, store) : ''}
    ${sub === 'readiness' ? renderReadinessTab(pet, editable, store.settings) : ''}
    ${sub === 'directory' ? renderDirectoryTab(pet, editable) : ''}
    ${sub === 'care' ? renderCareGuideTab(pet, editable) : ''}
  `;
}

function renderGroomingDaycareTab(pet, editable, settings, store = {}) {
  const df = settings.dateFormat;
  const pack = normalizeDaycarePack(pet.daycarePack);
  const groomFacilities = (pet.boardingFacilities || []).filter((f) => {
    const t = String(f.type || '').toLowerCase();
    return t.includes('groom') || t.includes('daycare');
  });
  const primaryFac =
    groomFacilities.find((f) => f.name === pack.facilityName) ||
    groomFacilities[0] ||
    (pet.boardingFacilities || [])[0] ||
    null;
  const defaultPlace =
    pack.facilityName || primaryFac?.name || 'Daycare & Grooming';
  const defaultAddress = primaryFac?.address || defaultPlace;
  const pendingUber =
    store.pendingUberRide && store.pendingUberRide.petId === pet.id
      ? store.pendingUberRide
      : null;

  const statusTone = pack.needsRenewal
    ? 'fail'
    : pack.inBonusZone
      ? 'warn'
      : pack.remainingDays <= 2
        ? 'warn'
        : 'pass';

  const statusHeadline = pack.needsRenewal
    ? `Pack complete — all ${pack.totalDays} days (${pack.paidDays} + ${pack.bonusDays} free) used! Time to buy the next pack.`
    : pack.inBonusZone
      ? `Using FREE Bonus Zone: ${pack.remainingDays} free day${pack.remainingDays === 1 ? '' : 's'} left before buying the next pack!`
      : `${pack.remainingDays} day${pack.remainingDays === 1 ? '' : 's'} left (${pack.paidRemaining} paid + ${pack.bonusRemaining} free bonus) before next pack.`;

  const slots = Array.from({ length: pack.totalDays }, (_, idx) => {
    const num = idx + 1;
    const isBonus = num > pack.paidDays;
    const isUsed = num <= pack.usedDays;
    const isNext = num === pack.usedDays + 1;
    const actionHint = isUsed
      ? num === pack.usedDays
        ? `Tap to uncheck day ${num}`
        : `Tap to set count to ${num}`
      : `Tap to log up to day ${num}`;
    return `
      <button
        type="button"
        class="daycare-stamp ${isUsed ? 'is-used' : ''} ${isBonus ? 'is-bonus' : ''} ${isNext ? 'is-next' : ''}"
        data-action="daycare-set-slot"
        data-slot="${num}"
        aria-pressed="${isUsed}"
        ${editable ? '' : 'disabled'}
        title="${isBonus ? 'Free Bonus Day' : `Paid Day ${num}`} — ${actionHint}"
        aria-label="${isBonus ? `Day ${num} Free Bonus Day` : `Day ${num}`}: ${isUsed ? 'Logged' : 'Not used'}. ${actionHint}"
      >
        <span class="daycare-stamp-num">${isUsed ? '✓' : num}</span>
        <span class="daycare-stamp-tag">${isBonus ? 'FREE +1' : isUsed ? 'Logged' : `Day ${num}`}</span>
      </button>
    `;
  }).join('');

  const checkIns = [...(pack.checkIns || [])].sort((a, b) =>
    (b.date || '').localeCompare(a.date || '')
  );

  return `
    ${
      pendingUber && editable
        ? `<section class="card insurance-prompt-card" aria-label="Log Completed Uber Ride">
             <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
               <div>
                 <span class="badge badge-gold">Uber Pet Ride In Progress / Completed</span>
                 <h3 style="margin-top:6px;">Finished your Uber ride for ${escapeHtml(pendingUber.facilityName || defaultPlace)}?</h3>
                 <p class="card-subtitle">Tap below to record the final Uber fare directly into ${escapeHtml(pet.name)}’s Finance ledger.</p>
               </div>
               <div style="display:flex; gap:8px; flex-wrap:wrap;">
                 <button type="button" class="btn btn-primary btn-sm" data-action="uber-log-charge">
                   ${icon('dollar')} Log Uber Charge
                 </button>
                 <button type="button" class="btn btn-sm" data-action="uber-dismiss">
                   Dismiss
                 </button>
               </div>
             </div>
           </section>`
        : ''
    }

    <section class="card daycare-hero-card" role="tabpanel" aria-label="Daycare Check-In Counter">
      <div class="card-header">
        <div>
          <div class="eyebrow">${escapeHtml(defaultPlace)} · ${pack.paidDays} + ${pack.bonusDays} Free Pack</div>
          <h2>Daycare Check-In Counter</h2>
          <p class="card-subtitle">
            Tap any numbered day block below, Check In Today (+1), or −1/+1 to track days logged vs. left before buying the next pack.
          </p>
        </div>
        ${
          editable
            ? `<div style="display:flex; gap:8px; flex-wrap:wrap;">
                 <button type="button" class="btn btn-primary" data-action="daycare-checkin" ${pack.needsRenewal ? 'disabled' : ''}>
                   ${icon('check')} Check In Today (+1)
                 </button>
                 <button type="button" class="btn btn-sage" data-action="uber-start-ride" data-facility="${escapeHtml(defaultPlace)}" data-address="${escapeHtml(defaultAddress)}">
                   ${icon('mapPin')} Uber Ride
                 </button>
                 <button type="button" class="btn btn-sm" data-action="open-modal" data-modal="daycare-pack-form">
                   ${icon('edit')} Set Counter &amp; Pack Price
                 </button>
                 <button type="button" class="btn btn-sm btn-ghost" data-action="open-finance">
                   ${icon('dollar')} View in Finance &rarr;
                 </button>
               </div>`
            : `<button type="button" class="btn btn-sm btn-ghost" data-action="open-finance">
                 ${icon('dollar')} View in Finance &rarr;
               </button>`
        }
      </div>

      <section class="grid-metrics" style="margin-bottom:14px;">
        <div class="metric-card">
          <span class="metric-label">Logged In</span>
          <span class="metric-value tabular" id="daycare-used-metric">${pack.usedDays} / ${pack.totalDays}</span>
          <span class="metric-note">${pack.paidDays} paid + ${pack.bonusDays} free</span>
        </div>
        <div class="metric-card">
          <span class="metric-label">Days Left</span>
          <span class="metric-value tabular" id="daycare-left-metric">${pack.remainingDays}</span>
          <span class="metric-note">${pack.paidRemaining} paid · ${pack.bonusRemaining} free left</span>
        </div>
        <div class="metric-card">
          <span class="metric-label">Pack Price (Finance)</span>
          <span class="metric-value tabular" id="daycare-price-metric">${pack.packPrice > 0 ? escapeHtml(formatCurrency(pack.packPrice, settings.currency)) : 'Not set'}</span>
          <span class="metric-note">${pack.packPrice > 0 ? `${escapeHtml(formatCurrency(pack.perDayRate, settings.currency))}/day · Auto-synced` : 'Tap Set Counter & Price'}</span>
        </div>
        <div class="metric-card">
          <span class="metric-label">Packs Completed</span>
          <span class="metric-value tabular">${pack.packsCompleted}</span>
          <span class="metric-note">${pack.packPurchasedDate ? `Started ${escapeHtml(formatDateDash(pack.packPurchasedDate))}` : 'Current 10+1 cycle'}</span>
        </div>
      </section>

      <div class="readiness-banner ${statusTone}" style="margin-bottom:14px;">
        <div>
          <strong>${escapeHtml(statusHeadline)}</strong>
        </div>
        <span class="badge ${statusTone === 'pass' ? 'badge-ok' : statusTone === 'warn' ? 'badge-warn' : 'badge-danger'}">
          ${pack.usedDays} USED · ${pack.remainingDays} LEFT
        </span>
      </div>

      ${
        editable
          ? `<div class="daycare-counter-bar">
               <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                 <span style="font-size:0.88rem; font-weight:600; color:var(--ink-secondary);">Adjust Check-In Count:</span>
                 <div class="daycare-stepper">
                   <button type="button" class="btn btn-sm btn-ghost" data-action="daycare-step" data-delta="-1" ${pack.usedDays <= 0 ? 'disabled' : ''} aria-label="Decrease check-in count">−1</button>
                   <span class="daycare-stepper-value tabular" id="daycare-stepper-val">${pack.usedDays} / ${pack.totalDays}</span>
                   <button type="button" class="btn btn-sm btn-ghost" data-action="daycare-step" data-delta="1" ${pack.usedDays >= pack.totalDays ? 'disabled' : ''} aria-label="Increase check-in count">+1</button>
                 </div>
               </div>
               <div style="display:flex; gap:8px; flex-wrap:wrap;">
                 <button type="button" class="btn btn-sm ${pack.needsRenewal ? 'btn-primary' : ''}" data-action="daycare-reset-pack">
                   ${icon('refresh')} Start New ${pack.paidDays}+${pack.bonusDays} Pack
                 </button>
               </div>
             </div>`
          : ''
      }

      <div class="daycare-pack-grid" aria-label="10 plus 1 daycare punch card">
        ${slots}
      </div>

      <div style="margin-top:16px; padding-top:12px; border-top:1px dashed var(--border-subtle);">
        <h3 style="margin-bottom:8px;">Recent Daycare Check-Ins (${checkIns.length})</h3>
        ${
          checkIns.length
            ? `<div class="record-list">
                 ${checkIns
                   .slice(0, 12)
                   .map(
                     (c) => `
                     <div class="record-row">
                       <div class="record-row-main">
                         <div class="record-row-title">
                           <span class="tabular">${escapeHtml(formatDate(c.date, df))}</span>
                           ${c.isBonusDay ? `<span class="badge badge-gold">Free +1 Bonus Day</span>` : `<span class="badge badge-ok">Pack Check-In</span>`}
                         </div>
                         <div class="record-row-meta">
                           <span>${escapeHtml(c.facilityName || defaultPlace)}</span>
                           ${c.note ? `<span>· ${escapeHtml(c.note)}</span>` : ''}
                         </div>
                       </div>
                       ${
                         editable
                           ? `<div style="display:flex; gap:4px; align-items:center;">
                                <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="daycare-checkin-edit" data-id="${escapeHtml(c.id)}" aria-label="Edit check-in" title="Edit">
                                  ${icon('edit')}
                                </button>
                                <button type="button" class="btn btn-sm btn-ghost" data-action="daycare-delete-checkin" data-checkin-id="${escapeHtml(c.id)}" aria-label="Undo check-in" title="Delete">
                                  ${icon('trash')}
                                </button>
                              </div>`
                           : ''
                       }
                     </div>`
                   )
                   .join('')}
               </div>`
            : `<p class="muted" style="font-size:0.86rem;">No check-in dates logged for this pack yet. Tap <strong>Check In Today (+1)</strong> at drop-off.</p>`
        }
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2>Groomers &amp; Doggy Daycare Contacts</h2>
          <p class="card-subtitle">Saved grooming salons and daycare centers for ${escapeHtml(pet.name)}.</p>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="facility-form">
                 ${icon('plus')} Add Groomer / Daycare
               </button>`
            : ''
        }
      </div>

      ${
        groomFacilities.length
          ? `<div class="grid-2">
               ${groomFacilities
                 .map((f) => {
                   const tel = safeTelHref(f.phone);
                   const maps = safeMapsHref(f.address);
                   return `
                     <article class="record-row" style="flex-direction:column; gap:10px;">
                       <div style="display:flex; width:100%; justify-content:space-between; align-items:flex-start;">
                         <div>
                           <span class="badge badge-gold">${escapeHtml(f.type || 'Groomer')}</span>
                           <h3 style="margin-top:6px;">${escapeHtml(f.name)}</h3>
                         </div>
                         ${
                           editable
                             ? `<div style="display:flex; gap:4px; align-items:center;">
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="facility-form" data-id="${escapeHtml(f.id)}" aria-label="Edit facility" title="Edit">
                                    ${icon('edit')}
                                  </button>
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="boardingFacilities" data-item-id="${escapeHtml(f.id)}" aria-label="Delete facility" title="Delete">
                                    ${icon('trash')}
                                  </button>
                                </div>`
                             : ''
                         }
                       </div>
                       <div class="record-row-meta" style="flex-direction:column; gap:4px;">
                         ${f.hours ? `<span><strong>Hours:</strong> ${escapeHtml(f.hours)}</span>` : ''}
                         ${f.address ? `<span><strong>Address:</strong> ${escapeHtml(f.address)}</span>` : ''}
                         ${f.notes ? `<span class="field-hint">${escapeHtml(f.notes)}</span>` : ''}
                       </div>
                       <div style="display:flex; gap:8px; flex-wrap:wrap;">
                         ${tel ? `<a class="btn btn-sm btn-primary" href="${escapeHtml(tel)}">${icon('phone')} Call</a>` : ''}
                         ${maps ? `<a class="btn btn-sm" href="${escapeHtml(maps)}" target="_blank" rel="noopener noreferrer">${icon('mapPin')} Directions</a>` : ''}
                       </div>
                     </article>`;
                 })
                 .join('')}
             </div>`
          : `<div class="empty-state"><p>No groomer or daycare added yet. Tap <strong>+ Add Groomer / Daycare</strong> above.</p></div>`
      }
    </section>
  `;
}

function renderReadinessTab(pet, editable, settings) {
  const df = settings.dateFormat;
  const stays = [...(pet.boardingStays || [])].sort((a, b) =>
    (b.checkInDate || '').localeCompare(a.checkInDate || '')
  );
  const facilities = pet.boardingFacilities || [];

  // Default readiness check against primary facility or standard kennel requirements
  const primaryFac = facilities[0];
  const nextStay = stays.find((s) => (s.checkOutDate || '') >= todayISO());
  const targetCheckout = nextStay?.checkOutDate || addDaysISO(todayISO(), 14);
  const reqList = primaryFac?.requiredVaccines?.length
    ? primaryFac.requiredVaccines
    : ['Rabies', 'DHPP', 'Bordetella'];
  const check = evaluateBoardingReadiness(pet, reqList, targetCheckout);

  const bannerHeadline =
    check.overall === 'pass'
      ? `Cleared for boarding through ${formatDate(targetCheckout, df)}`
      : check.overall === 'warn'
        ? `Boarding vaccines valid, but expiring shortly after ${formatDate(targetCheckout, df)}`
        : `Action required before boarding — booster needed before ${formatDate(targetCheckout, df)}`;

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>Automatic Kennel Vaccine Readiness Check</h2>
          <p class="card-subtitle">
            Checking <strong>${escapeHtml(pet.name)}</strong> against
            ${primaryFac ? `<strong>${escapeHtml(primaryFac.name)}</strong>` : 'standard kennel requirements'}
            for stay checkout on <strong class="tabular">${escapeHtml(formatDate(targetCheckout, df))}</strong>.
          </p>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="stay-form">
                 ${icon('plus')} Book / Log Stay
               </button>`
            : ''
        }
      </div>

      <div class="readiness-banner ${check.overall}">
        <div>
          <strong>${escapeHtml(bannerHeadline)}</strong>
          <div style="font-size:0.84rem; margin-top:2px;">
            Required: ${escapeHtml(reqList.join(', '))}
          </div>
        </div>
        <span class="badge ${check.overall === 'pass' ? 'badge-ok' : check.overall === 'warn' ? 'badge-warn' : 'badge-danger'}">
          ${check.overall === 'pass' ? 'READY' : check.overall === 'warn' ? 'EXPIRING SOON' : 'NOT READY'}
        </span>
      </div>

      <div class="record-list">
        ${check.results
          .map((r) => {
            const cls =
              r.status === 'pass' ? 'badge-ok' : r.status === 'warn' ? 'badge-warn' : 'badge-danger';
            const label =
              r.status === 'pass'
                ? 'Valid'
                : r.status === 'warn'
                  ? 'Check Date'
                  : r.status === 'expired'
                    ? 'Booster Required'
                    : 'Missing';
            return `
              <div class="record-row">
                <div class="record-row-main">
                  <div class="record-row-title">
                    <span>${escapeHtml(r.required)}</span>
                    <span class="badge ${cls}">${label}</span>
                  </div>
                  <div class="record-row-meta">
                    <span>${escapeHtml(r.detail)}</span>
                    ${r.record?.lotNumber ? `<span class="mono">Lot ${escapeHtml(r.record.lotNumber)}</span>` : ''}
                  </div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2>Boarding Bookings &amp; Packing Checklists</h2>
          <p class="card-subtitle">Upcoming and past kennel stays with packing reminders.</p>
        </div>
      </div>

      ${
        stays.length
          ? `<div class="record-list">
               ${stays
                 .map((stay) => {
                   const fac = facilities.find((f) => f.id === stay.facilityId || f.name === stay.facilityName);
                   const stayCheck = evaluateBoardingReadiness(
                     pet,
                     fac?.requiredVaccines || ['Rabies', 'DHPP', 'Bordetella'],
                     stay.checkOutDate || stay.checkInDate
                   );
                   return `
                     <article class="card" style="background: var(--bg-subtle); box-shadow:none;">
                       <div class="card-header">
                         <div>
                           <h3 style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                             ${escapeHtml(stay.facilityName)}
                             <span class="badge ${stayCheck.overall === 'pass' ? 'badge-ok' : stayCheck.overall === 'warn' ? 'badge-warn' : 'badge-danger'}">
                               ${stayCheck.overall === 'pass' ? 'Vaccines Cleared' : 'Vaccine Check Needed'}
                             </span>
                           </h3>
                           <p class="card-subtitle tabular">
                             Check-in: <strong>${escapeHtml(formatDate(stay.checkInDate, df))}</strong> ·
                             Check-out: <strong>${escapeHtml(formatDate(stay.checkOutDate, df))}</strong>
                             ${stay.cost ? ` · ${escapeHtml(formatCurrency(stay.cost, settings.currency))}` : ''}
                           </p>
                         </div>
                         ${
                           editable
                             ? `<div style="display:flex; gap:4px; align-items:center;">
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="stay-form" data-id="${escapeHtml(stay.id)}" aria-label="Edit stay" title="Edit">
                                    ${icon('edit')}
                                  </button>
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="boardingStays" data-item-id="${escapeHtml(stay.id)}" aria-label="Delete stay" title="Delete">
                                    ${icon('trash')}
                                  </button>
                                </div>`
                             : ''
                         }
                       </div>
                       ${stay.notes ? `<p class="secondary" style="font-size:0.86rem; margin-bottom:10px;">${escapeHtml(stay.notes)}</p>` : ''}
                       ${
                         stay.packingList?.length
                           ? `<div class="checklist">
                                ${stay.packingList
                                  .map(
                                    (item) => `
                                    <label class="check-item ${item.done ? 'done' : ''}" style="background:var(--bg-surface);">
                                      <input
                                        type="checkbox"
                                        ${item.done ? 'checked' : ''}
                                        ${editable ? '' : 'disabled'}
                                        data-action="toggle-pack-check"
                                        data-stay-id="${escapeHtml(stay.id)}"
                                        data-pack-id="${escapeHtml(item.id)}"
                                      >
                                      <span class="check-title">${escapeHtml(item.text)}</span>
                                    </label>`
                                  )
                                  .join('')}
                              </div>`
                           : ''
                       }
                     </article>
                   `;
                 })
                 .join('')}
             </div>`
          : `<div class="empty-state"><p>No boarding stays booked or logged yet.</p></div>`
      }
    </section>
  `;
}

function renderDirectoryTab(pet, editable) {
  const facilities = pet.boardingFacilities || [];
  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>Boarding Kennels, Groomers &amp; Sitters</h2>
          <p class="card-subtitle">Saved trusted facilities, drop-off hours, and kennel vaccine requirements.</p>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="facility-form">
                 ${icon('plus')} Add Facility / Sitter
               </button>`
            : ''
        }
      </div>

      ${
        facilities.length
          ? `<div class="grid-2">
               ${facilities
                 .map((f) => {
                   const tel = safeTelHref(f.phone);
                   const maps = safeMapsHref(f.address);
                   return `
                     <article class="record-row" style="flex-direction:column; gap:10px;">
                       <div style="display:flex; width:100%; justify-content:space-between; align-items:flex-start;">
                         <div>
                           <span class="badge badge-gold">${escapeHtml(f.type || 'Boarding')}</span>
                           <h3 style="margin-top:6px;">${escapeHtml(f.name)}</h3>
                         </div>
                         ${
                           editable
                             ? `<div style="display:flex; gap:4px; align-items:center;">
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="open-modal" data-modal="facility-form" data-id="${escapeHtml(f.id)}" aria-label="Edit facility" title="Edit">
                                    ${icon('edit')}
                                  </button>
                                  <button type="button" class="btn btn-sm btn-ghost" data-action="delete-item" data-list="boardingFacilities" data-item-id="${escapeHtml(f.id)}" aria-label="Delete facility" title="Delete">
                                    ${icon('trash')}
                                  </button>
                                </div>`
                             : ''
                         }
                       </div>
                       <div class="record-row-meta" style="flex-direction:column; gap:4px;">
                         ${f.hours ? `<span><strong>Hours:</strong> ${escapeHtml(f.hours)}</span>` : ''}
                         ${f.address ? `<span><strong>Address:</strong> ${escapeHtml(f.address)}</span>` : ''}
                         ${
                           f.requiredVaccines?.length
                             ? `<div><strong>Required Vaccines:</strong> ${f.requiredVaccines.map((v) => `<span class="badge badge-neutral" style="margin:2px 4px 0 0;">${escapeHtml(v)}</span>`).join('')}</div>`
                             : ''
                         }
                         ${f.notes ? `<span class="field-hint">${escapeHtml(f.notes)}</span>` : ''}
                       </div>
                       <div style="display:flex; gap:8px; flex-wrap:wrap;">
                         ${tel ? `<a class="btn btn-sm btn-primary" href="${escapeHtml(tel)}">${icon('phone')} Call</a>` : ''}
                         ${maps ? `<a class="btn btn-sm" href="${escapeHtml(maps)}" target="_blank" rel="noopener noreferrer">${icon('mapPin')} Directions</a>` : ''}
                       </div>
                     </article>
                   `;
                 })
                 .join('')}
             </div>`
          : `<div class="empty-state"><p>No boarding kennels, groomers, or pet sitters saved yet.</p></div>`
      }
    </section>
  `;
}

function renderCareGuideTab(pet, editable) {
  const cg = pet.careGuide || {};
  const erVet =
    (pet.vets || []).find((v) => (v.role || '').toLowerCase().includes('emergency')) ||
    (pet.vets || [])[0];
  const primaryVet = (pet.vets || []).find((v) =>
    (v.role || '').toLowerCase().includes('primary')
  );

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2>Family Sitter &amp; Care Guide</h2>
          <p class="card-subtitle">Clear read-only daily care instructions for wife, parents, sister, brother-in-law, and nieces.</p>
        </div>
        ${
          editable
            ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="care-form">
                 ${icon('edit')} Edit Care Guide
               </button>`
            : '<span class="badge badge-neutral">Read-Only Guide</span>'
        }
      </div>

      ${
        cg.forbiddenFoods || (pet.allergies || []).length
          ? `<div class="care-highlight" style="margin-bottom:16px;">
               <h3>Allergies &amp; Strictly Forbidden Foods</h3>
               <p style="font-size:0.9rem;">
                 ${cg.forbiddenFoods ? escapeHtml(cg.forbiddenFoods) : ''}
                 ${(pet.allergies || []).length ? `<br><strong>Allergies:</strong> ${escapeHtml(pet.allergies.join(', '))}` : ''}
               </p>
             </div>`
          : ''
      }

      <div class="grid-2">
        <div class="record-list">
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Food Brand &amp; Formula</span>
              <strong>${escapeHtml(cg.foodBrand || 'Not specified')}</strong>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Feeding Schedule &amp; Portions</span>
              <span>${escapeHtml(cg.feedingSchedule || 'Not specified')}</span>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Approved Treats</span>
              <span>${escapeHtml(cg.treatsAllowed || 'Not specified')}</span>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Medication Instructions</span>
              <span>${escapeHtml(cg.medInstructions || 'No daily meds')}</span>
            </div>
          </div>
        </div>

        <div class="record-list">
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Walk &amp; Potty Routine</span>
              <span>${escapeHtml(cg.walkRoutine || 'Not specified')}</span>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Behavior, Habits &amp; Quirks</span>
              <span>${escapeHtml(cg.behaviorQuirks || 'Not specified')}</span>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Emergency Protocol</span>
              <span>${escapeHtml(cg.emergencyNotes || 'Call primary vet or 24/7 emergency clinic below.')}</span>
            </div>
          </div>
          <div class="record-row">
            <div class="record-row-main">
              <span class="p-label">Emergency Contacts</span>
              <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:6px;">
                ${
                  pet.passport?.ownerPhone
                    ? `<a class="btn btn-sm" href="${escapeHtml(safeTelHref(pet.passport.ownerPhone))}">${icon('phone')} Owners</a>`
                    : ''
                }
                ${
                  primaryVet?.phone
                    ? `<a class="btn btn-sm btn-primary" href="${escapeHtml(safeTelHref(primaryVet.phone))}">${icon('phone')} ${escapeHtml(primaryVet.clinic)}</a>`
                    : ''
                }
                ${
                  erVet?.phone && erVet !== primaryVet
                    ? `<a class="btn btn-sm btn-danger" href="${escapeHtml(safeTelHref(erVet.phone))}">${icon('phone')} 24/7 ER</a>`
                    : ''
                }
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}
