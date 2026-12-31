/* ==========================================================================
   Interactive Spotlight Tour — Guided Feature Walkthrough across Views
   ========================================================================== */

import { icon } from './icons.js';
import { notify, store } from './store.js';
import { escapeHtml } from './utils.js';

export const TOUR_STEPS = [
  {
    id: 'family-hub',
    view: 'overview',
    selector: '.pet-carousel-section',
    badge: '1 · Family Hub',
    title: 'Pet Cards with Top-Left & Top-Right Alerts',
    body: 'Tap a pet card to open their Health Hub. The top-left "?" button opens Ask the Vet (and gently blinks when open questions are waiting), while the top-right bell opens Reminders (and gently blinks when shots or preventatives are due).',
  },
  {
    id: 'vet-directory',
    view: 'health',
    subTabGroup: 'health',
    subTab: 'vaccines',
    selector: '.vet-hero-card',
    badge: '2 · Veterinary Care',
    title: 'Primary Vet Card & Quick Actions',
    body: 'Your primary vet, clinic hours, address, and emergency hospital appear right at the top of Health Hub with one-tap Call & Directions.',
  },
  {
    id: 'health-vaccines',
    view: 'health',
    subTabGroup: 'health',
    subTab: 'vaccines',
    selector: '.subtabs[aria-label="Health sections"]',
    badge: '3 · Simplified Health Hub',
    title: 'Presently Active vs. Completed Vaccinations',
    body: 'Vaccinations are cleanly split into "Presently Active" and "Completed" (sortable by Date or Type)—with flat tabs for Medications & Preventatives and Vet Visits.',
  },
  {
    id: 'grooming-daycare',
    view: 'boarding',
    subTabGroup: 'boarding',
    subTab: 'grooming',
    selector: '.daycare-hero-card',
    badge: '4 · Grooming & Daycare',
    title: '10 + 1 Free Daycare Check-In Counter',
    body: 'Keep exact count of your 10-day (+1 free = 11 days) daycare packs, book an Uber pickup ride, and track Kennel Readiness and Family Care Guides.',
  },
  {
    id: 'reminders',
    view: 'reminders',
    selector: '.main-content',
    badge: '5 · Care Reminders',
    title: 'Unified Alerts & Calendar (.ics) Sync',
    body: 'Accessible from the top-right bell icon on any pet card or from the bottom Hamburger Menu—showing Overdue items immediately with upcoming windows folded neatly below.',
  },
  {
    id: 'passport-travel',
    view: 'passport',
    subTabGroup: 'passport',
    subTab: 'booklet',
    selector: '.main-content',
    badge: '6 · Pet Passport & Vault',
    title: 'Auto-Generated Passport, Travel & Scans',
    body: 'Open Pet Passport anytime from the bottom Hamburger Menu to view each pet’s live passport, international travel windows, private Drive scans, and printable PDFs.',
  },
  {
    id: 'settings-install',
    view: 'settings',
    selector: '#install-qr-card',
    badge: '7 · Settings & PWA Install',
    title: 'Theme, Backups & Family Sharing',
    body: 'Found inside the bottom Hamburger Menu—switch Light/Dark mode, choose your phone owner profile, export/restore JSON backups, or share the install QR with family.',
  },
];

const tourState = {
  active: false,
  stepIndex: 0,
  onComplete: null,
};

let cleanupListeners = null;

export function isTourActive() {
  return tourState.active;
}

export function startSpotlightTour(startIndex = 0, onComplete = null) {
  if (store.mode === 'auth') return false;
  tourState.active = true;
  tourState.stepIndex = Math.max(0, Math.min(TOUR_STEPS.length - 1, startIndex));
  tourState.onComplete = onComplete;
  applyStepNavigation(TOUR_STEPS[tourState.stepIndex]);
  bindTourListeners();
  renderTourOverlay();
  return true;
}

export function endSpotlightTour(completed = false) {
  tourState.active = false;
  if (cleanupListeners) {
    cleanupListeners();
    cleanupListeners = null;
  }
  const root = document.getElementById('tour-root');
  if (root) root.innerHTML = '';
  if (completed && typeof tourState.onComplete === 'function') {
    tourState.onComplete();
  }
  tourState.onComplete = null;
}

export function stepSpotlightTour(delta) {
  if (!tourState.active) return;
  const next = tourState.stepIndex + delta;
  if (next < 0) return;
  if (next >= TOUR_STEPS.length) {
    endSpotlightTour(true);
    return;
  }
  tourState.stepIndex = next;
  applyStepNavigation(TOUR_STEPS[tourState.stepIndex]);
  renderTourOverlay();
}

function applyStepNavigation(step) {
  let changed = false;
  if (step.view && store.activeView !== step.view) {
    store.activeView = step.view;
    changed = true;
  }
  if (step.subTabGroup === 'health' && step.subTab && store.healthSubTab !== step.subTab) {
    store.healthSubTab = step.subTab;
    changed = true;
  }
  if (step.subTabGroup === 'boarding' && step.subTab && store.boardingSubTab !== step.subTab) {
    store.boardingSubTab = step.subTab;
    changed = true;
  }
  if (step.subTabGroup === 'passport' && step.subTab && store.passportSubTab !== step.subTab) {
    store.passportSubTab = step.subTab;
    changed = true;
  }
  if (changed) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    notify();
  }
}

function bindTourListeners() {
  if (cleanupListeners) cleanupListeners();
  const onKey = (e) => {
    if (!tourState.active) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      endSpotlightTour(false);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepSpotlightTour(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepSpotlightTour(-1);
    }
  };
  const onRelayout = () => {
    if (tourState.active) positionSpotlight();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', onRelayout);
  window.addEventListener('scroll', onRelayout, true);
  cleanupListeners = () => {
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onRelayout);
    window.removeEventListener('scroll', onRelayout, true);
  };
}

export function renderTourOverlay() {
  const root = document.getElementById('tour-root');
  if (!root) return;
  if (!tourState.active) {
    root.innerHTML = '';
    return;
  }
  const step = TOUR_STEPS[tourState.stepIndex];
  const isFirst = tourState.stepIndex === 0;
  const isLast = tourState.stepIndex === TOUR_STEPS.length - 1;

  root.innerHTML = `
    <div class="tour-layer" role="dialog" aria-modal="true" aria-labelledby="tour-step-title">
      <div class="tour-click-shield" data-tour-action="close" aria-hidden="true"></div>
      <div class="tour-spotlight-box" id="tour-spotlight-box" aria-hidden="true"></div>
      <div class="tour-popover" id="tour-popover">
        <div class="tour-popover-head">
          <span class="badge badge-gold">${escapeHtml(step.badge)}</span>
          <span class="tour-step-counter tabular">${tourState.stepIndex + 1} / ${TOUR_STEPS.length}</span>
          <button type="button" class="btn btn-sm btn-ghost" data-tour-action="close" aria-label="Close tour" style="margin-left:auto;">
            ${icon('close')}
          </button>
        </div>
        <h3 id="tour-step-title" class="tour-popover-title">${escapeHtml(step.title)}</h3>
        <p class="tour-popover-body">${escapeHtml(step.body)}</p>
        <div class="tour-progress-dots" aria-hidden="true">
          ${TOUR_STEPS.map(
            (s, i) => `<span class="tour-progress-dot ${i === tourState.stepIndex ? 'active' : i < tourState.stepIndex ? 'done' : ''}"></span>`
          ).join('')}
        </div>
        <div class="tour-popover-actions">
          <button type="button" class="btn btn-sm btn-ghost" data-tour-action="close">Skip Tour</button>
          <div style="display:flex; gap:8px; margin-left:auto;">
            ${
              !isFirst
                ? `<button type="button" class="btn btn-sm" data-tour-action="prev">${icon('chevronLeft')} Back</button>`
                : ''
            }
            <button type="button" class="btn btn-sm btn-primary" data-tour-action="${isLast ? 'finish' : 'next'}">
              ${isLast ? `${icon('check')} Finish Tour` : `Next ${icon('chevronRight')}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  root.querySelectorAll('[data-tour-action]').forEach((el) => {
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const act = el.dataset.tourAction;
      if (act === 'next') stepSpotlightTour(1);
      else if (act === 'prev') stepSpotlightTour(-1);
      else if (act === 'finish') endSpotlightTour(true);
      else if (act === 'close') endSpotlightTour(false);
    });
  });

  requestAnimationFrame(() => {
    const targetEl =
      document.querySelector(step.selector) || document.querySelector('.main-content');
    if (targetEl) {
      const r = targetEl.getBoundingClientRect();
      if (r.top < 60 || r.bottom > window.innerHeight - 60) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    positionSpotlight();
    setTimeout(positionSpotlight, 220);
  });
}

function positionSpotlight() {
  if (!tourState.active) return;
  const step = TOUR_STEPS[tourState.stepIndex];
  const box = document.getElementById('tour-spotlight-box');
  const pop = document.getElementById('tour-popover');
  if (!box || !pop) return;

  const targetEl =
    document.querySelector(step.selector) || document.querySelector('.main-content');
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (!targetEl) {
    box.style.opacity = '0';
    pop.style.left = `${Math.max(12, Math.round((vw - pop.offsetWidth) / 2))}px`;
    pop.style.top = `${Math.max(16, Math.round((vh - pop.offsetHeight) / 2))}px`;
    return;
  }

  const raw = targetEl.getBoundingClientRect();
  const pad = 6;
  const top = Math.max(8, raw.top - pad);
  const left = Math.max(8, raw.left - pad);
  const right = Math.min(vw - 8, raw.right + pad);
  const bottom = Math.min(vh - 8, raw.bottom + pad);
  const width = Math.max(80, right - left);
  const height = Math.min(vh - top - 16, Math.max(56, bottom - top));

  box.style.opacity = '1';
  box.style.top = `${Math.round(top)}px`;
  box.style.left = `${Math.round(left)}px`;
  box.style.width = `${Math.round(width)}px`;
  box.style.height = `${Math.round(height)}px`;

  const popW = Math.min(400, vw - 24);
  pop.style.width = `${popW}px`;
  const popH = pop.offsetHeight || 220;

  let popTop;
  if (top + height + 14 + popH <= vh - 12) {
    popTop = top + height + 14;
  } else if (top - 14 - popH >= 12) {
    popTop = top - 14 - popH;
  } else {
    popTop = Math.max(12, vh - popH - 16);
  }
  const popLeft = Math.min(vw - popW - 12, Math.max(12, left));

  pop.style.top = `${Math.round(popTop)}px`;
  pop.style.left = `${Math.round(popLeft)}px`;
}
