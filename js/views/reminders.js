/* ==========================================================================
   Unified Reminders Center + .ics Export + Per-Household Apps Script Config
   ========================================================================== */

import { icon } from '../icons.js';
import { canEditHousehold } from '../store.js';
import { collectReminders, escapeHtml, formatDate } from '../utils.js';

export function renderRemindersView(store) {
  const { pets, households, settings, remindersFilter } = store;
  const all = collectReminders(pets);
  const filtered =
    remindersFilter === 'all'
      ? all
      : all.filter((r) => r.householdId === remindersFilter);

  const overdue = filtered.filter((r) => r.days !== null && r.days < 0);
  const week = filtered.filter((r) => r.days !== null && r.days >= 0 && r.days <= 7);
  const month = filtered.filter((r) => r.days !== null && r.days > 7 && r.days <= 30);
  const later = filtered.filter((r) => r.days !== null && r.days > 30);

  return `
    <header class="page-header">
      <div>
        <div class="eyebrow">Schedules &amp; Follow-Ups</div>
        <h1>Reminders &amp; Calendar Sync</h1>
        <p class="secondary" style="margin-top:4px;">
          Vaccinations, monthly preventatives, vet follow-ups, boarding check-ins, and international travel windows.
        </p>
      </div>
      <div class="page-header-actions">
        <button type="button" class="btn btn-primary" data-action="export-ics-all">
          ${icon('calendar')} Export Filtered (.ics)
        </button>
      </div>
    </header>

    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
      <button type="button" class="btn btn-sm ${remindersFilter === 'all' ? 'btn-primary' : ''}" data-action="filter-reminders" data-filter="all">
        All Family (${all.length})
      </button>
      ${households
        .map((hh) => {
          const count = all.filter((r) => r.householdId === hh.id).length;
          return `
            <button type="button" class="btn btn-sm ${remindersFilter === hh.id ? 'btn-primary' : ''}" data-action="filter-reminders" data-filter="${escapeHtml(hh.id)}">
              ${escapeHtml(hh.name)} (${count})
            </button>
          `;
        })
        .join('')}
    </div>

    ${renderReminderGroup('Overdue', overdue, 'badge-danger', settings.dateFormat)}
    ${renderReminderGroup('Due Within 7 Days', week, 'badge-warn', settings.dateFormat)}
    ${renderReminderGroup('Due Within 30 Days', month, 'badge-gold', settings.dateFormat)}
    ${renderReminderGroup('Upcoming (30+ Days)', later, 'badge-ok', settings.dateFormat)}

    <section class="card">
      <div class="card-header">
        <div>
          <h2>Per-Household Automated Alerts (Google Apps Script · $0)</h2>
          <p class="card-subtitle">
            <code>apps-script/Reminders.gs</code> scans each household folder daily, emails only that household’s owners at <strong>30, 7, and 1 day</strong> before due (plus overdue), and syncs events to Google Calendar for native iOS &amp; Android push alerts.
          </p>
        </div>
      </div>

      <div class="record-list">
        ${households
          .map((hh) => {
            const editable = canEditHousehold(hh.id);
            return `
              <div class="record-row">
                <div class="record-row-main">
                  <div class="record-row-title">
                    <span>${escapeHtml(hh.name)}</span>
                    <span class="badge ${editable ? 'badge-ok' : 'badge-neutral'}">${editable ? 'Editor' : 'View-Only'}</span>
                  </div>
                  <div class="record-row-meta">
                    <span><strong>Alert Emails:</strong> ${hh.alertEmails?.length ? escapeHtml(hh.alertEmails.join(', ')) : 'Not configured'}</span>
                    <span><strong>Google Calendar ID:</strong> <span class="mono">${escapeHtml(hh.calendarId || 'None')}</span></span>
                  </div>
                </div>
                ${
                  editable
                    ? `<button type="button" class="btn btn-sm" data-action="open-modal" data-modal="household-alerts" data-household-id="${escapeHtml(hh.id)}">
                         ${icon('edit')} Configure
                       </button>`
                    : ''
                }
              </div>
            `;
          })
          .join('')}
      </div>
    </section>
  `;
}

function renderReminderGroup(title, items, badgeClass, df) {
  if (!items.length) return '';
  return `
    <section class="card">
      <div class="card-header">
        <h2 style="display:flex; align-items:center; gap:8px;">
          ${escapeHtml(title)}
          <span class="badge ${badgeClass}">${items.length}</span>
        </h2>
      </div>
      <div class="record-list">
        ${items
          .map(
            (r) => `
            <div class="record-row">
              <div class="record-row-main">
                <div class="record-row-title">
                  <span>${escapeHtml(r.petName)}</span>
                  <span class="badge badge-neutral">${escapeHtml(r.householdName)}</span>
                  <span class="badge badge-gold">${escapeHtml(r.category)}</span>
                  <span class="badge ${r.status.badgeClass}">${escapeHtml(r.status.label)}</span>
                </div>
                <div class="record-row-meta">
                  <strong>${escapeHtml(r.title)}</strong>
                  <span class="tabular">Due ${escapeHtml(formatDate(r.dueDate, df))}</span>
                  ${r.notes ? `<span>${escapeHtml(r.notes)}</span>` : ''}
                </div>
              </div>
              <div class="record-row-actions">
                <button type="button" class="btn btn-sm" data-action="export-ics-one" data-rem-id="${escapeHtml(r.id)}" title="Download calendar invite">
                  ${icon('calendar')} .ics
                </button>
                <button type="button" class="btn btn-sm btn-ghost" data-action="select-pet-view" data-pet-id="${escapeHtml(r.petId)}" data-view="${r.category === 'Travel' ? 'passport' : r.category === 'Boarding' ? 'boarding' : 'health'}">
                  Open
                </button>
              </div>
            </div>`
          )
          .join('')}
      </div>
    </section>
  `;
}
