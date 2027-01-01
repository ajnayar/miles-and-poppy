/* ==========================================================================
   PawPort Main Controller — App Shell, Routing, Event Delegation, PWA Boot
   ========================================================================== */

import { icon } from './icons.js';
import { exportPetPDF } from './pdf-export.js';
import { unpinTravelDocument } from './storage.js';
import {
  applyDemoRoleSim,
  bootStore,
  canEditPet,
  connectGoogleDrive,
  enterDemoMode,
  getActivePet,
  notify,
  refreshPinnedDocs,
  resolveDocumentBlob,
  savePet,
  setPendingUberRide,
  signOutAndWipe,
  sortPetsForViewer,
  store,
  subscribe,
  syncFromGoogleDrive,
  togglePinDocument,
  updateSettings,
} from './store.js';
import { endSpotlightTour, isTourActive, renderTourOverlay, startSpotlightTour } from './tour.js';
import {
  buildICS,
  collectReminders,
  escapeHtml,
  formatDate,
  getPendingInsurancePrompt,
  markPreventativeGiven,
  normalizeDaycarePack,
  syncDaycarePackToExpenses,
  todayISO,
  uid,
} from './utils.js';
import { renderAskVetView } from './views/ask-vet.js';
import { renderAuthView } from './views/auth.js';
import { renderBoardingView } from './views/boarding.js';
import { renderFinanceView } from './views/finance.js';
import { renderHealthView } from './views/health.js';
import { openConfirmDialog, openDocumentPreviewModal, openModal, showDialogError } from './views/modals.js';
import { renderOverviewView } from './views/overview.js';
import { renderPassportView } from './views/passport.js';
import { renderRemindersView } from './views/reminders.js';
import { getInstallShareUrl, renderSettingsView } from './views/settings.js';

let deferredInstallPrompt = null;

const NAV_ITEMS = [
  { id: 'overview', label: 'Family Hub', short: 'Hub', ic: 'home' },
  { id: 'health', label: 'Health Hub', short: 'Health', ic: 'heart' },
  { id: 'boarding', label: 'Grooming & Boarding', short: 'Boarding', ic: 'boarding' },
  { id: 'finance', label: 'Finance', short: 'Finance', ic: 'dollar' },
];

const MENU_NAV_ITEMS = [
  { id: 'reminders', label: 'Reminders & Alerts', sub: 'Due shots, preventatives & follow-ups', ic: 'bell' },
  { id: 'ask-vet', label: 'Ask the Vet', sub: 'Questions for your next vet visit', ic: 'helpCircle' },
  { id: 'passport', label: 'Pet Passport & Vault', sub: 'Digital passport, travel & scans', ic: 'passport' },
  { id: 'settings', label: 'Settings & Backups', sub: 'Theme, family sharing & JSON backup', ic: 'settings' },
];

export function showToast(message, isError = false) {
  const openDlg = document.querySelector('dialog#app-dialog[open]');
  if (isError && openDlg && openDlg.querySelector('#dialog-alert')) {
    showDialogError(openDlg, message);
    return;
  }
  const region = document.getElementById('toast-region');
  if (!region) return;
  const el = document.createElement('div');
  el.className = `toast${isError ? ' error' : ''}`;
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => el.remove(), 5200);
}

function downloadTextFile(filename, content, mime = 'text/calendar;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderActiveView() {
  switch (store.activeView) {
    case 'passport':
      return renderPassportView(store);
    case 'health':
      return renderHealthView(store);
    case 'ask-vet':
      return renderAskVetView(store);
    case 'boarding':
      return renderBoardingView(store);
    case 'finance':
      return renderFinanceView(store);
    case 'reminders':
      return renderRemindersView(store);
    case 'settings':
      return renderSettingsView(store);
    default:
      return renderOverviewView(store);
  }
}

function renderApp() {
  const root = document.getElementById('app');
  if (!root) return;

  if (store.mode === 'auth') {
    root.innerHTML = renderAuthView(store);
    return;
  }

  const activePet = getActivePet();
  const urgentCount = collectReminders(store.pets).filter(
    (r) => r.days !== null && r.days <= 5
  ).length;
  const openQuestionsCount = store.pets.reduce(
    (sum, p) => sum + (p.vetQuestions || []).filter((q) => !q.answered).length,
    0
  );
  const menuAlertCount = urgentCount + openQuestionsCount;
  const isMenuViewActive = MENU_NAV_ITEMS.some((m) => m.id === store.activeView);
  const initial = (store.user?.name || 'F').trim().charAt(0).toUpperCase();

  root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" aria-label="Primary navigation">
        <div class="brand-lockup">
          <img src="./assets/icons/icon.svg" alt="" width="36" height="36">
          <div>
            <div class="brand-title">Miles &amp; Poppy</div>
            <div class="brand-sub">Family Pet Passport</div>
          </div>
        </div>

        <ul class="nav-list">
          ${NAV_ITEMS.map(
            (item) => `
            <li>
              <button
                type="button"
                class="nav-item-btn"
                data-action="nav"
                data-view="${item.id}"
                aria-current="${store.activeView === item.id ? 'page' : 'false'}"
              >
                ${icon(item.ic)}
                <span>${item.label}</span>
              </button>
            </li>`
          ).join('')}
        </ul>

        <div class="sidebar-section-label">Family Pets</div>
        <div class="sidebar-pet-list">
          ${store.pets
            .map((p) => {
              const ownerSummary = (p.owners || []).length ? p.owners.join(', ') : 'Family Pet';
              return `
              <button
                type="button"
                class="sidebar-pet-btn ${activePet?.id === p.id ? 'active' : ''}"
                data-action="select-pet"
                data-pet-id="${escapeHtml(p.id)}"
              >
                <img class="sidebar-pet-avatar" src="${escapeHtml(p.photoUrl || './assets/icons/icon.svg')}" alt="" width="30" height="30">
                <div class="sidebar-pet-meta">
                  <div class="sidebar-pet-name">${escapeHtml(p.name)}</div>
                  <div class="sidebar-pet-house">${escapeHtml(ownerSummary)}</div>
                </div>
              </button>`;
            })
            .join('')}
        </div>

        <div class="sidebar-footer">
          <button
            type="button"
            class="nav-item-btn sidebar-menu-btn ${isMenuViewActive ? 'is-active' : ''}"
            data-action="toggle-nav-menu"
            aria-expanded="${store.navMenuOpen ? 'true' : 'false'}"
            aria-controls="nav-menu-sheet"
          >
            ${icon('menu')}
            <span>More Menu</span>
            ${menuAlertCount > 0 ? `<span class="nav-badge">${menuAlertCount}</span>` : ''}
          </button>

          <div class="user-pill">
            <div class="user-initial" aria-hidden="true">${escapeHtml(initial)}</div>
            <div class="user-meta">
              <div class="user-name">${escapeHtml(store.user?.name || 'Family Member')}</div>
              <div class="user-role">${store.mode === 'demo' ? 'Interactive Demo Mode' : 'Google Drive Connected'}</div>
            </div>
          </div>
        </div>
      </aside>

      <div class="main-column">
        ${
          store.isOffline
            ? `<div class="mode-banner offline">
                 <span><strong>Offline Mode:</strong> Showing cached text records &amp; pinned Offline Travel Pack scans.</span>
               </div>`
            : store.mode === 'demo'
              ? `<div class="mode-banner">
                   <span><strong>Interactive Demo Mode</strong> — Explore all screens safely. Zero data leaves your browser.</span>
                   <button type="button" class="btn btn-sm" data-action="go-auth">Connect Real Google Drive</button>
                 </div>`
              : ''
        }

        <header class="topbar">
          <div class="topbar-left">
            <div class="mobile-brand">
              <img src="./assets/icons/icon.svg" alt="" width="28" height="28">
              <strong style="font-family:var(--font-serif);">Miles &amp; Poppy</strong>
            </div>

            ${
              store.activeView !== 'overview' && store.pets.length
                ? `<label for="global-pet-select" class="sr-only">Active Pet</label>
                   <select id="global-pet-select" class="pet-switcher-select" aria-label="Switch active pet">
                     ${store.pets
                       .map((p) => {
                         const tag = (p.owners || []).length ? ` (${p.owners.join(', ')})` : '';
                         return `<option value="${escapeHtml(p.id)}" ${activePet?.id === p.id ? 'selected' : ''}>${escapeHtml(p.name)}${escapeHtml(tag)}</option>`;
                       })
                       .join('')}
                   </select>`
                : ''
            }
          </div>

          <div class="topbar-actions">
            ${
              store.activeView === 'overview' && store.households.some((h) => h.canEdit)
                ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-modal="pet-form">
                     ${icon('plus')} Add Pet
                   </button>`
                : activePet
                  ? `<button type="button" class="btn btn-sm btn-ghost" data-action="print-pdf" data-pdf="care" data-pet-id="${escapeHtml(activePet.id)}" title="Print Emergency Care Sheet">
                       ${icon('print')} <span>Care PDF</span>
                     </button>`
                  : ''
            }
            <button type="button" class="btn btn-sm btn-ghost" data-action="start-tour" title="App Spotlight Tour">
              ${icon('sparkles')} <span>Tour</span>
            </button>
          </div>
        </header>

        <main id="main-content" class="main-content">
          ${renderActiveView()}
        </main>
      </div>
    </div>

    ${
      store.navMenuOpen
        ? `<div class="nav-menu-backdrop" data-action="close-nav-menu" aria-hidden="true"></div>
           <nav id="nav-menu-sheet" class="nav-menu-sheet" aria-label="More pages menu">
             <div class="nav-menu-header">
               <span>More Tools</span>
               <button type="button" class="btn btn-icon btn-ghost btn-sm" data-action="close-nav-menu" aria-label="Close menu">
                 ${icon('close')}
               </button>
             </div>
             <div class="nav-menu-items">
               ${MENU_NAV_ITEMS.map((item) => {
                 const badgeVal =
                   item.id === 'reminders'
                     ? urgentCount
                     : item.id === 'ask-vet'
                       ? openQuestionsCount
                       : 0;
                 return `
                   <button
                     type="button"
                     class="nav-menu-item ${store.activeView === item.id ? 'is-current' : ''}"
                     data-action="nav"
                     data-view="${item.id}"
                     aria-current="${store.activeView === item.id ? 'page' : 'false'}"
                   >
                     <span class="nav-menu-item-icon">${icon(item.ic)}</span>
                     <span class="nav-menu-item-copy">
                       <strong>${escapeHtml(item.label)}</strong>
                       <span>${escapeHtml(item.sub)}</span>
                     </span>
                     ${badgeVal > 0 ? `<span class="nav-badge">${badgeVal}</span>` : ''}
                   </button>
                 `;
               }).join('')}
             </div>
           </nav>`
        : ''
    }

    <nav class="mobile-nav" aria-label="Mobile navigation">
      ${NAV_ITEMS.map(
        (item) => `
        <button
          type="button"
          class="mobile-nav-btn"
          data-action="nav"
          data-view="${item.id}"
          aria-current="${store.activeView === item.id ? 'page' : 'false'}"
        >
          ${icon(item.ic)}
          <span>${item.short}</span>
        </button>`
      ).join('')}
      <button
        type="button"
        class="mobile-nav-btn ${store.navMenuOpen || isMenuViewActive ? 'is-menu-active' : ''}"
        data-action="toggle-nav-menu"
        aria-expanded="${store.navMenuOpen ? 'true' : 'false'}"
        aria-controls="nav-menu-sheet"
      >
        ${icon('menu')}
        <span>Menu</span>
        ${menuAlertCount > 0 ? `<span class="mobile-nav-dot">${menuAlertCount}</span>` : ''}
      </button>
    </nav>
  `;
  if (isTourActive()) renderTourOverlay();
}

function attachGlobalListeners() {
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    try {
      if (action === 'enter-demo') {
        await enterDemoMode(false);
        showToast('Entered Interactive Demo Mode.');
        return;
      }

      if (action === 'reset-demo') {
        await enterDemoMode(true);
        showToast('Demo data restored to fresh defaults.');
        return;
      }

      if (action === 'go-auth') {
        store.mode = 'auth';
        notify();
        return;
      }

      if (action === 'demo-role') {
        applyDemoRoleSim(btn.dataset.role);
        showToast('Switched Demo Mode family permission view.');
        return;
      }

      if (action === 'toggle-nav-menu') {
        store.navMenuOpen = !store.navMenuOpen;
        notify();
        return;
      }

      if (action === 'close-nav-menu') {
        if (store.navMenuOpen) {
          store.navMenuOpen = false;
          notify();
        }
        return;
      }

      if (action === 'nav') {
        store.navMenuOpen = false;
        store.activeView = btn.dataset.view || 'overview';
        window.scrollTo({ top: 0, behavior: 'instant' });
        notify();
        return;
      }

      if (action === 'select-or-open-pet') {
        const petId = btn.dataset.petId;
        if (!petId) return;
        store.navMenuOpen = false;
        if (store.activePetId === petId) {
          store.activeView = btn.dataset.view || 'health';
          window.scrollTo({ top: 0, behavior: 'instant' });
          notify();
        } else {
          store.activePetId = petId;
          notify();
          requestAnimationFrame(() => {
            const card = document.querySelector(`[data-pet-card="${CSS.escape(petId)}"]`);
            card?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'center' });
          });
        }
        return;
      }

      if (action === 'carousel-step') {
        const ordered = sortPetsForViewer(
          store.pets,
          store.user,
          store.households,
          store.settings.deviceOwner
        );
        if (!ordered.length) return;
        const dir = Number(btn.dataset.dir) || 1;
        const curIdx = Math.max(0, ordered.findIndex((p) => p.id === store.activePetId));
        const nextIdx = (curIdx + dir + ordered.length) % ordered.length;
        const nextPet = ordered[nextIdx];
        store.activePetId = nextPet.id;
        notify();
        requestAnimationFrame(() => {
          const card = document.querySelector(`[data-pet-card="${CSS.escape(nextPet.id)}"]`);
          card?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        });
        return;
      }

      if (action === 'select-pet') {
        store.navMenuOpen = false;
        store.activePetId = btn.dataset.petId;
        if (store.activeView === 'overview') store.activeView = 'health';
        notify();
        return;
      }

      if (action === 'select-pet-view') {
        store.navMenuOpen = false;
        store.activePetId = btn.dataset.petId;
        store.activeView = btn.dataset.view || 'health';
        if (store.activeView === 'reminders' && btn.dataset.petId) {
          store.remindersFilter = btn.dataset.petId;
        }
        window.scrollTo({ top: 0, behavior: 'instant' });
        notify();
        return;
      }

      if (action === 'subtab') {
        const group = btn.dataset.group;
        const tab = btn.dataset.tab;
        if (group === 'passport') store.passportSubTab = tab;
        if (group === 'health') store.healthSubTab = tab;
        if (group === 'boarding') store.boardingSubTab = tab;
        notify();
        return;
      }

      if (action === 'vaccine-completed-sort') {
        store.vaccineCompletedSort = btn.dataset.sort === 'type' ? 'type' : 'date';
        notify();
        return;
      }

      if (action === 'toggle-health-section') {
        const key = btn.dataset.section;
        if (key) {
          store.healthExpandedSections = store.healthExpandedSections || {};
          store.healthExpandedSections[key] = !store.healthExpandedSections[key];
          notify();
        }
        return;
      }

      if (action === 'finance-year') {
        store.financeYearFilter = btn.dataset.year || 'all';
        notify();
        return;
      }

      if (action === 'finance-toggle-cat') {
        const cat = btn.dataset.category || null;
        store.financeExpandedCategory = store.financeExpandedCategory === cat ? null : cat;
        notify();
        return;
      }

      if (action === 'insurance-confirm-month') {
        const pet = getActivePet();
        if (!pet || !canEditPet(pet)) {
          showToast('Read-only household.', true);
          return;
        }
        const prompt = getPendingInsurancePrompt(pet);
        if (!prompt) return;
        const entry = {
          id: uid('exp_ins'),
          date: prompt.suggestedDate,
          category: 'Pet Insurance',
          vendor: prompt.provider,
          description: `Pet Insurance (${prompt.monthLabel})`,
          amount: prompt.monthlyAmount,
          claimStatus: 'Not Claimed',
          reimbursedAmount: 0,
        };
        await savePet({
          ...pet,
          expenses: [...(pet.expenses || []), entry],
          insurancePlan: {
            ...(pet.insurancePlan || {}),
            enabled: true,
            provider: prompt.provider,
            monthlyAmount: prompt.monthlyAmount,
            billingDay: prompt.billingDay,
          },
        });
        showToast(`Recorded ${prompt.provider} (${prompt.monthLabel}) in Finance!`);
        return;
      }

      if (action === 'insurance-skip-month') {
        const pet = getActivePet();
        if (!pet || !canEditPet(pet)) return;
        const prompt = getPendingInsurancePrompt(pet);
        if (!prompt) return;
        const skipped = Array.from(new Set([...(pet.insurancePlan?.skippedMonths || []), prompt.ym]));
        await savePet({
          ...pet,
          insurancePlan: {
            ...(pet.insurancePlan || {}),
            skippedMonths: skipped,
          },
        });
        showToast(`Skipped insurance prompt for ${prompt.monthLabel}.`);
        return;
      }

      if (action === 'uber-start-ride') {
        const pet = getActivePet();
        if (!pet) return;
        const facilityName = btn.dataset.facility || 'Daycare';
        const address = btn.dataset.address || facilityName;
        setPendingUberRide({
          petId: pet.id,
          facilityName,
          address,
          startedAt: new Date().toISOString(),
        });
        const uberUrl = `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[formatted_address]=${encodeURIComponent(address)}`;
        window.open(uberUrl, '_blank', 'noopener,noreferrer');
        showToast(`Opening Uber for ${facilityName} — tap "Log Uber Charge" when your ride completes.`);
        return;
      }

      if (action === 'uber-log-charge') {
        const pet = getActivePet();
        if (!pet) return;
        const ride = store.pendingUberRide;
        openModal(
          'expense-form',
          {
            petId: pet.id,
            prefill: {
              date: todayISO(),
              category: 'Uber Pet & Transport',
              vendor: 'Uber Pet',
              description: ride?.facilityName ? `Home ↔ ${ride.facilityName}` : 'Uber Pet Ride',
              onSaved: () => setPendingUberRide(null),
            },
          },
          showToast
        );
        return;
      }

      if (action === 'uber-dismiss') {
        setPendingUberRide(null);
        return;
      }

      if (action === 'records-section') {
        store.recordsSection = btn.dataset.section || 'all';
        notify();
        return;
      }

      if (action === 'filter-reminders') {
        store.remindersFilter = btn.dataset.filter || 'all';
        notify();
        return;
      }

      if (action === 'toggle-reminder-group') {
        const group = btn.dataset.group;
        if (group) {
          store.remindersExpandedGroups[group] = !store.remindersExpandedGroups[group];
          notify();
        }
        return;
      }

      if (action === 'open-modal') {
        openModal(
          btn.dataset.modal,
          {
            petId: btn.dataset.petId,
            householdId: btn.dataset.householdId,
            existingId: btn.dataset.id || null,
          },
          showToast
        );
        return;
      }

      if (action === 'sync-drive') {
        await syncFromGoogleDrive(false);
        showToast('Synced latest family records from Google Drive.');
        return;
      }

      if (action === 'reconnect-drive') {
        await syncFromGoogleDrive(true);
        showToast('Reconnected to Google Drive and loaded your family households.');
        return;
      }

      if (action === 'print-pdf') {
        const pet = store.pets.find((p) => p.id === btn.dataset.petId) || getActivePet();
        if (pet) exportPetPDF(pet, btn.dataset.pdf || 'passport', store.settings);
        return;
      }

      if (action === 'export-ics-all') {
        const all = collectReminders(store.pets);
        const list =
          store.remindersFilter === 'all'
            ? all
            : all.filter((r) => r.petId === store.remindersFilter);
        if (!list.length) {
          showToast('No reminders to export.', true);
          return;
        }
        downloadTextFile('miles-and-poppy-reminders.ics', buildICS(list));
        showToast(`Exported ${list.length} reminder(s) to calendar (.ics).`);
        return;
      }

      if (action === 'export-ics-one') {
        const rem = collectReminders(store.pets).find((r) => r.id === btn.dataset.remId);
        if (!rem) return;
        downloadTextFile(`miles-and-poppy-${rem.petName.toLowerCase()}-${rem.dueDate.replace(/\//g, '-')}.ics`, buildICS([rem]));
        showToast('Downloaded calendar event (.ics).');
        return;
      }

      if (action === 'export-json-backup') {
        const payload = {
          app: 'Miles & Poppy',
          exportedAt: new Date().toISOString(),
          mode: store.mode,
          familyMembers: store.familyMembers || [],
          households: (store.households || []).map(({ id, name, alertEmails, calendarId }) => ({
            id,
            name,
            alertEmails: alertEmails || [],
            calendarId: calendarId || '',
          })),
          pets: (store.pets || []).map((pet) => {
            const clean = { ...pet };
            delete clean._driveFileId;
            return clean;
          }),
        };
        const stamp = todayISO().replace(/\//g, '-');
        downloadTextFile(
          `miles-and-poppy-backup-${stamp}.json`,
          JSON.stringify(payload, null, 2),
          'application/json;charset=utf-8'
        );
        showToast(`Downloaded backup of ${payload.pets.length} pet profile(s).`);
        return;
      }

      if (action === 'daycare-checkin') {
        const pet = getActivePet();
        if (!pet || !canEditPet(pet)) {
          showToast('Read-only household.', true);
          return;
        }
        const pack = normalizeDaycarePack(pet.daycarePack);
        if (pack.remainingDays <= 0) {
          showToast('Current 10+1 pack is full. Start a New Pack to keep checking in.', true);
          return;
        }
        const nextUsed = pack.usedDays + 1;
        const isBonusDay = nextUsed > pack.paidDays;
        const groomFac = (pet.boardingFacilities || []).find((f) => {
          const t = String(f.type || '').toLowerCase();
          return t.includes('groom') || t.includes('daycare');
        });
        const place = pack.facilityName || groomFac?.name || 'Daycare & Grooming';
        const entry = {
          id: uid('dc'),
          date: todayISO(),
          facilityName: place,
          isBonusDay,
          note: isBonusDay ? 'Used +1 free bonus day' : `Day ${nextUsed} of ${pack.paidDays} paid`,
        };
        const nextPack = {
          facilityName: place,
          paidDays: pack.paidDays,
          bonusDays: pack.bonusDays,
          usedDays: nextUsed,
          packPrice: pack.packPrice,
          linkedExpenseId: pack.linkedExpenseId,
          packsCompleted: pack.packsCompleted,
          packPurchasedDate: pack.packPurchasedDate || todayISO(),
          checkIns: [entry, ...pack.checkIns],
        };
        await savePet({ ...pet, daycarePack: nextPack });
        const rem = pack.totalDays - nextUsed;
        showToast(
          rem === 0
            ? `Checked in ${pet.name}! All ${pack.totalDays} days used — time for next 10+1 pack.`
            : rem === 1
              ? `Checked in ${pet.name}! Only 1 free bonus day left before next pack.`
              : `Checked in ${pet.name}! ${nextUsed}/${pack.totalDays} logged (${rem} left).`
        );
        return;
      }

      if (action === 'daycare-step') {
        const pet = getActivePet();
        if (!pet || !canEditPet(pet)) {
          showToast('Read-only household.', true);
          return;
        }
        const delta = Number(btn.dataset.delta) || 0;
        const pack = normalizeDaycarePack(pet.daycarePack);
        const nextUsed = Math.min(pack.totalDays, Math.max(0, pack.usedDays + delta));
        if (nextUsed === pack.usedDays) return;
        let nextCheckIns = [...pack.checkIns];
        if (delta > 0) {
          nextCheckIns = [
            {
              id: uid('dc'),
              date: todayISO(),
              facilityName: pack.facilityName || 'Daycare & Grooming',
              isBonusDay: nextUsed > pack.paidDays,
              note: nextUsed > pack.paidDays ? 'Bonus free day' : `Pack day ${nextUsed}`,
            },
            ...nextCheckIns,
          ];
        } else if (delta < 0 && nextCheckIns.length > nextUsed) {
          nextCheckIns = nextCheckIns.slice(1);
        }
        await savePet({
          ...pet,
          daycarePack: {
            facilityName: pack.facilityName,
            paidDays: pack.paidDays,
            bonusDays: pack.bonusDays,
            usedDays: nextUsed,
            packPrice: pack.packPrice,
            linkedExpenseId: pack.linkedExpenseId,
            packsCompleted: pack.packsCompleted,
            packPurchasedDate: pack.packPurchasedDate,
            checkIns: nextCheckIns,
          },
        });
        showToast(`Counter updated: ${nextUsed}/${pack.totalDays} used (${pack.totalDays - nextUsed} left).`);
        return;
      }

      if (action === 'daycare-set-slot') {
        const pet = getActivePet();
        if (!pet || !canEditPet(pet)) {
          showToast('Read-only household.', true);
          return;
        }
        const slot = Number(btn.dataset.slot) || 0;
        if (slot < 1) return;
        const pack = normalizeDaycarePack(pet.daycarePack);
        const clampedSlot = Math.min(pack.totalDays, Math.max(1, slot));
        const nextUsed = clampedSlot === pack.usedDays ? clampedSlot - 1 : clampedSlot;
        const place =
          pack.facilityName ||
          (pet.boardingFacilities || []).find((f) => {
            const t = String(f.type || '').toLowerCase();
            return t.includes('groom') || t.includes('daycare');
          })?.name ||
          'Daycare & Grooming';

        let nextCheckIns = [...pack.checkIns];
        if (nextUsed > pack.usedDays) {
          const added = [];
          for (let d = pack.usedDays + 1; d <= nextUsed; d += 1) {
            const isBonusDay = d > pack.paidDays;
            added.unshift({
              id: uid('dc'),
              date: todayISO(),
              facilityName: place,
              isBonusDay,
              note: isBonusDay ? 'Used +1 free bonus day' : `Day ${d} of ${pack.paidDays} paid`,
            });
          }
          nextCheckIns = [...added, ...nextCheckIns];
        } else if (nextUsed < pack.usedDays && nextCheckIns.length > nextUsed) {
          nextCheckIns = nextCheckIns.slice(nextCheckIns.length - nextUsed);
        }

        await savePet({
          ...pet,
          daycarePack: {
            facilityName: place,
            paidDays: pack.paidDays,
            bonusDays: pack.bonusDays,
            usedDays: nextUsed,
            packPrice: pack.packPrice,
            linkedExpenseId: pack.linkedExpenseId,
            packsCompleted: pack.packsCompleted,
            packPurchasedDate: pack.packPurchasedDate || todayISO(),
            checkIns: nextCheckIns,
          },
        });
        const rem = pack.totalDays - nextUsed;
        showToast(
          rem === 0
            ? `Logged ${nextUsed}/${pack.totalDays} — pack complete! Time for next 10+1 pack.`
            : rem === 1
              ? `${nextUsed}/${pack.totalDays} logged — only 1 free bonus day left!`
              : `Daycare count set to ${nextUsed}/${pack.totalDays} (${rem} left).`
        );
        return;
      }

      if (action === 'daycare-delete-checkin') {
        const pet = getActivePet();
        if (!pet || !canEditPet(pet)) {
          showToast('Read-only household.', true);
          return;
        }
        const cid = btn.dataset.checkinId;
        const pack = normalizeDaycarePack(pet.daycarePack);
        const nextCheckIns = pack.checkIns.filter((c) => c.id !== cid);
        const nextUsed = Math.max(0, pack.usedDays - 1);
        await savePet({
          ...pet,
          daycarePack: {
            facilityName: pack.facilityName,
            paidDays: pack.paidDays,
            bonusDays: pack.bonusDays,
            usedDays: nextUsed,
            packPrice: pack.packPrice,
            linkedExpenseId: pack.linkedExpenseId,
            packsCompleted: pack.packsCompleted,
            packPurchasedDate: pack.packPurchasedDate,
            checkIns: nextCheckIns,
          },
        });
        showToast('Removed check-in entry.');
        return;
      }

      if (action === 'daycare-reset-pack') {
        const pet = getActivePet();
        if (!pet || !canEditPet(pet)) {
          showToast('Read-only household.', true);
          return;
        }
        const pack = normalizeDaycarePack(pet.daycarePack);
        if (
          !window.confirm(
            `Start a fresh ${pack.paidDays} + ${pack.bonusDays} free (${pack.totalDays} days) pack for ${pet.name}?`
          )
        ) {
          return;
        }
        const completed = pack.packsCompleted + (pack.usedDays > 0 ? 1 : 0);
        const { daycarePack, expenses } = syncDaycarePackToExpenses(pet, {
          facilityName: pack.facilityName,
          paidDays: pack.paidDays,
          bonusDays: pack.bonusDays,
          usedDays: 0,
          packPrice: pack.packPrice,
          linkedExpenseId: '',
          packsCompleted: completed,
          packPurchasedDate: todayISO(),
          checkIns: [],
        });
        await savePet({
          ...pet,
          daycarePack,
          expenses,
        });
        showToast(
          pack.packPrice > 0
            ? `New ${pack.paidDays}+${pack.bonusDays} pack ready & billing charge recorded in Finance!`
            : `New ${pack.paidDays}+${pack.bonusDays} daycare pack ready (${pack.totalDays} days left)!`
        );
        return;
      }

      if (action === 'open-finance') {
        store.activeView = 'finance';
        window.scrollTo({ top: 0, behavior: 'instant' });
        notify();
        return;
      }

      if (action === 'delete-item') {
        const pet = getActivePet();
        if (!pet || !canEditPet(pet)) {
          showToast('Read-only household.', true);
          return;
        }
        const listKey = btn.dataset.list;
        const itemId = btn.dataset.itemId;
        const item = (pet[listKey] || []).find((i) => i.id === itemId);
        const label =
          btn.dataset.label ||
          item?.name ||
          item?.reason ||
          item?.question ||
          item?.vendor ||
          item?.clinic ||
          item?.destination ||
          'this record';
        const confirmed = await openConfirmDialog({
          title: 'Delete Record',
          message: `Remove “${label}” from ${pet.name}’s records?`,
          confirmLabel: 'Delete',
          cancelLabel: 'Keep',
          danger: true,
        });
        if (!confirmed) return;
        const nextList = (pet[listKey] || []).filter((i) => i.id !== itemId);
        await savePet({ ...pet, [listKey]: nextList });
        showToast(`Removed “${label}”.`);
        return;
      }

      if (action === 'view-doc') {
        const pet = getActivePet();
        const doc = pet?.documents?.find((d) => d.id === btn.dataset.docId);
        if (!doc) return;
        const blob = await resolveDocumentBlob(pet, doc);
        await openDocumentPreviewModal(doc, blob);
        return;
      }

      if (action === 'pin-doc') {
        const pet = getActivePet();
        const doc = pet?.documents?.find((d) => d.id === btn.dataset.docId);
        if (!doc) return;
        const isNowPinned = await togglePinDocument(pet, doc);
        showToast(
          isNowPinned
            ? `Pinned "${doc.name}" to Offline Travel Pack.`
            : `Removed "${doc.name}" from offline device storage.`
        );
        return;
      }

      if (action === 'unpin-doc-direct') {
        await unpinTravelDocument(btn.dataset.docId);
        await refreshPinnedDocs();
        showToast('Removed offline copy from this device.');
        return;
      }

      if (action === 'toggle-theme') {
        const cur = store.settings.theme || 'auto';
        const sysDark =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-color-scheme: dark)').matches;
        const currentlyDark = cur === 'dark' || (cur === 'auto' && sysDark);
        const nextTheme = currentlyDark ? 'light' : 'dark';
        updateSettings({ theme: nextTheme });
        showToast(nextTheme === 'dark' ? 'Switched to Dark Mode.' : 'Switched to Light Mode.');
        return;
      }

      if (action === 'copy-app-link') {
        const url = document.getElementById('share-app-url')?.value || getInstallShareUrl();
        try {
          await navigator.clipboard.writeText(url);
        } catch {
          const tmp = document.createElement('textarea');
          tmp.value = url;
          tmp.style.position = 'fixed';
          tmp.style.opacity = '0';
          document.body.appendChild(tmp);
          tmp.select();
          document.execCommand('copy');
          tmp.remove();
        }
        showToast('App link copied to clipboard!');
        return;
      }

      if (action === 'share-app-link') {
        const url = document.getElementById('share-app-url')?.value || getInstallShareUrl();
        if (navigator.share) {
          try {
            await navigator.share({
              title: 'Miles & Poppy — Family Pet Passport',
              text: 'Open and install our family Pet Passport app:',
              url,
            });
            showToast('Shared app link.');
            return;
          } catch (err) {
            if (err?.name === 'AbortError') return;
          }
        }
        try {
          await navigator.clipboard.writeText(url);
          showToast('Link copied — paste in Messages or WhatsApp to share!');
        } catch {
          showToast('Copy the link shown above to share with family.');
        }
        return;
      }

      if (action === 'install-pwa' || action === 'install-pwa-guide') {
        const requestedPlatform = btn.dataset.platform || null;
        if (deferredInstallPrompt && (!requestedPlatform || requestedPlatform === 'android')) {
          deferredInstallPrompt.prompt();
          const choice = await deferredInstallPrompt.userChoice;
          if (choice?.outcome === 'accepted') {
            deferredInstallPrompt = null;
            store.installPromptReady = false;
            notify();
            showToast('Miles & Poppy installed!');
          }
          return;
        }
        openModal(
          'install-pwa-guide',
          {
            platform: requestedPlatform,
            canPrompt: Boolean(deferredInstallPrompt),
            onTriggerNativeInstall: async () => {
              if (!deferredInstallPrompt) return;
              deferredInstallPrompt.prompt();
              const ch = await deferredInstallPrompt.userChoice;
              if (ch?.outcome === 'accepted') {
                deferredInstallPrompt = null;
                store.installPromptReady = false;
                notify();
                showToast('Miles & Poppy installed!');
              }
            },
          },
          showToast
        );
        return;
      }

      if (action === 'start-tour') {
        startSpotlightTour(0, () => showToast('App Spotlight Tour finished!'));
        return;
      }

      if (action === 'signout-wipe') {
        if (
          !window.confirm(
            'Sign out and permanently wipe all cached records and Offline Travel Pack files from this browser?'
          )
        ) {
          return;
        }
        endSpotlightTour(false);
        await signOutAndWipe();
        showToast('Signed out and wiped all local cache.');
      }
    } catch (err) {
      showToast(err?.message || 'Action failed.', true);
    }
  });

  document.addEventListener('change', async (e) => {
    const target = e.target;

    if (target.id === 'global-pet-select') {
      store.activePetId = target.value;
      notify();
      return;
    }

    if (target.dataset?.setting) {
      updateSettings({ [target.dataset.setting]: target.value });
      showToast('Preference saved.');
      return;
    }

    if (target.dataset?.action === 'toggle-travel-check') {
      const pet = getActivePet();
      if (!pet || !canEditPet(pet)) return;
      const tripId = target.dataset.tripId;
      const checkId = target.dataset.checkId;
      const nextTrips = (pet.travelPlans || []).map((t) =>
        t.id !== tripId
          ? t
          : {
              ...t,
              checklist: (t.checklist || []).map((c) =>
                c.id === checkId ? { ...c, done: target.checked } : c
              ),
            }
      );
      try {
        await savePet({ ...pet, travelPlans: nextTrips });
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    if (target.dataset?.action === 'toggle-pack-check') {
      const pet = getActivePet();
      if (!pet || !canEditPet(pet)) return;
      const stayId = target.dataset.stayId;
      const packId = target.dataset.packId;
      const nextStays = (pet.boardingStays || []).map((s) =>
        s.id !== stayId
          ? s
          : {
              ...s,
              packingList: (s.packingList || []).map((c) =>
                c.id === packId ? { ...c, done: target.checked } : c
              ),
            }
      );
      try {
        await savePet({ ...pet, boardingStays: nextStays });
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    if (target.dataset?.action === 'mark-preventative-given') {
      const petId = target.dataset.petId || store.activePetId;
      const pet = store.pets.find((p) => p.id === petId) || getActivePet();
      if (!pet || !canEditPet(pet)) {
        target.checked = false;
        showToast('Read-only household.', true);
        return;
      }
      const itemId = target.dataset.id;
      const today = todayISO();
      let updatedItem = null;
      const nextPreventatives = (pet.preventatives || []).map((p) => {
        if (p.id !== itemId) return p;
        updatedItem = markPreventativeGiven(p, today);
        return updatedItem;
      });
      if (!updatedItem) return;
      try {
        await savePet({ ...pet, preventatives: nextPreventatives });
        const nextStr = updatedItem.nextDueDate
          ? ` (next due ${formatDate(updatedItem.nextDueDate, store.settings.dateFormat)})`
          : '';
        showToast(`${updatedItem.name} marked given today${nextStr}.`);
      } catch (err) {
        target.checked = false;
        showToast(err.message, true);
      }
      return;
    }

    if (target.dataset?.action === 'toggle-vaccine-give') {
      const pet = getActivePet();
      if (!pet || !canEditPet(pet)) {
        target.checked = !target.checked;
        showToast('Read-only household.', true);
        return;
      }
      const vacId = target.dataset.id;
      const nextDecision = target.checked ? 'give' : 'skip';
      const nextVaccines = (pet.vaccines || []).map((v) =>
        v.id !== vacId
          ? v
          : {
              ...v,
              giveDecision: nextDecision,
              isOptional: nextDecision === 'skip' ? true : Boolean(v.isOptional),
            }
      );
      try {
        await savePet({ ...pet, vaccines: nextVaccines });
        showToast(
          nextDecision === 'skip'
            ? 'Marked Optional · Not Giving (reminders skipped).'
            : 'Marked Give (reminders active).'
        );
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    if (target.dataset?.action === 'ask-vet-toggle-answered') {
      const pet = getActivePet();
      if (!pet || !canEditPet(pet)) {
        target.checked = !target.checked;
        showToast('Read-only household.', true);
        return;
      }
      const qId = target.dataset.id;
      const isAnswered = target.checked;
      const primaryVet =
        (pet.vets || []).find((v) => (v.role || '').toLowerCase().includes('primary')) ||
        (pet.vets || [])[0] ||
        null;
      const nextQuestions = (pet.vetQuestions || []).map((q) =>
        q.id !== qId
          ? q
          : {
              ...q,
              answered: isAnswered,
              dateAnswered: isAnswered ? q.dateAnswered || todayISO() : '',
              vetClinic: isAnswered ? q.vetClinic || primaryVet?.clinic || '' : q.vetClinic || '',
            }
      );
      try {
        await savePet({ ...pet, vetQuestions: nextQuestions });
        showToast(isAnswered ? 'Marked answered (date recorded).' : 'Reopened question.');
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }
  });

  document.addEventListener('submit', async (e) => {
    if (e.target.id === 'google-connect-form') {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await connectGoogleDrive(
          String(fd.get('clientId') || ''),
          String(fd.get('rootFolderName') || 'Family-Pet-Hub')
        );
        showToast('Connected to your family Google Drive.');
      } catch (err) {
        showToast(err?.message || 'Could not sign in to Google Drive.', true);
      }
      return;
    }

    if (e.target.id === 'ask-vet-add-form') {
      e.preventDefault();
      const pet = getActivePet();
      if (!pet || !canEditPet(pet)) {
        showToast('Read-only household.', true);
        return;
      }
      const fd = new FormData(e.target);
      const question = String(fd.get('question') || '').trim();
      if (!question) return;
      const category = String(fd.get('category') || 'General').trim() || 'General';
      const newQ = {
        id: uid('vq'),
        question,
        category,
        dateAsked: todayISO(),
        answered: false,
        answer: '',
        dateAnswered: '',
        vetClinic: '',
      };
      try {
        await savePet({
          ...pet,
          vetQuestions: [newQ, ...(pet.vetQuestions || [])],
        });
        showToast('Question added (date automatically recorded).');
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    if (e.target.classList?.contains('ask-vet-answer-form')) {
      e.preventDefault();
      const pet = getActivePet();
      if (!pet || !canEditPet(pet)) {
        showToast('Read-only household.', true);
        return;
      }
      const qId = e.target.dataset.questionId;
      const fd = new FormData(e.target);
      const answer = String(fd.get('answer') || '').trim();
      const primaryVet =
        (pet.vets || []).find((v) => (v.role || '').toLowerCase().includes('primary')) ||
        (pet.vets || [])[0] ||
        null;
      const nextQuestions = (pet.vetQuestions || []).map((q) =>
        q.id !== qId
          ? q
          : {
              ...q,
              answered: true,
              answer,
              dateAnswered: todayISO(),
              vetClinic: q.vetClinic || primaryVet?.clinic || '',
            }
      );
      try {
        await savePet({ ...pet, vetQuestions: nextQuestions });
        showToast('Vet response saved (date automatically recorded).');
      } catch (err) {
        showToast(err.message, true);
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && store.navMenuOpen) {
      store.navMenuOpen = false;
      notify();
    }
  });

  window.addEventListener('online', () => {
    store.isOffline = false;
    notify();
    showToast('Back online.');
  });

  window.addEventListener('offline', () => {
    store.isOffline = true;
    notify();
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    store.installPromptReady = true;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    store.installPromptReady = false;
    notify();
    showToast('Miles & Poppy installed on your device!');
  });
}

async function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    try {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let updateNotified = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && !updateNotified) {
          updateNotified = true;
          showToast('Miles & Poppy updated to the latest version.');
        }
      });
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      reg.update().catch(() => {});
    } catch {
      // Service worker optional in restricted contexts
    }
  }
}

async function init() {
  subscribe(renderApp);
  attachGlobalListeners();
  await bootStore();
  registerServiceWorker();
}

init();
