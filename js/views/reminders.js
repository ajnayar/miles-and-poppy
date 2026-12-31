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
      : all.filter((r) => r.petId === remindersFilter);

  const overdue = filtered.filter((r) => r.days !== null && r.days < 0);
  const week = filtered.filter((r) => r.days !== null && r.days >= 0 && r.days <= 7);
  const month = filtered.filter((r) => r.days !== null && r.days > 7 && r.days <= 30);
  const later = filtered.filter((r) => r.days !== null && r.days > 30);

  const expandedGroups = store.remindersExpandedGroups || {};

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
        <button type="button" class="btn" data-action="nav" data-view="overview">
          ${icon('arrowLeft')} Family Hub
        </button>
        <button type="button" class="btn btn-primary" data-action="export-ics-all">
          ${icon('calendar')} Export Filtered (.ics)
        </button>
      </div>
    </header>

    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
      <button type="button" class="btn btn-sm ${remindersFilter === 'all' ? 'btn-primary' : ''}" data-action="filter-reminders" data-filter="all">
        All Pets (${all.length})
      </button>
      ${pets
        .map((pet) => {
          const count = all.filter((r) => r.petId === pet.id).length;
          return `
            <button type="button" class="btn btn-sm ${remindersFilter === pet.id ? 'btn-primary' : ''}" data-action="filter-reminders" data-filter="${escapeHtml(pet.id)}">
              ${escapeHtml(pet.name)} (${count})
            </button>
          `;
        })
        .join('')}
    </div>

    ${renderReminderGroup('overdue', 'Overdue', overdue, 'badge-danger', settings.dateFormat, true, false)}
    ${renderReminderGroup('week', 'Due Within 7 Days', week, 'badge-warn', settings.dateFormat, Boolean(expandedGroups.week), true)}
    ${renderReminderGroup('month', 'Due Within 30 Days', month, 'badge-gold', settings.dateFormat, Boolean(expandedGroups.month), true)}
    ${renderReminderGroup('later', 'Upcoming (30+ Days)', later, 'badge-ok', settings.dateFormat, Boolean(expandedGroups.later), true)}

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

function renderReminderGroup(groupKey, title, items, badgeClass, df, isExpanded, collapsible) {
  if (!items.length) return '';
  return `
    <section class="card">
      ${
        collapsible
          ? `<button
               type="button"
               class="reminder-group-toggle"
               data-action="toggle-reminder-group"
               data-group="${escapeHtml(groupKey)}"
               aria-expanded="${isExpanded}"
             >
               <span class="reminder-group-toggle-title">
                 <span>${escapeHtml(title)}</span>
                 <span class="badge ${badgeClass}">${items.length}</span>
               </span>
               <span class="reminder-group-toggle-hint">
                 <span>${isExpanded ? 'Hide' : 'Show'}</span>
                 <span aria-hidden="true">${isExpanded ? '▴' : '▾'}</span>
               </span>
             </button>`
          : `<div class="card-header">
               <h2 style="display:flex; align-items:center; gap:8px;">
                 ${escapeHtml(title)}
                 <span class="badge ${badgeClass}">${items.length}</span>
               </h2>
             </div>`
      }
      ${
        isExpanded
          ? `<div class="record-list" style="${collapsible ? 'margin-top:12px;' : ''}">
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
                       ${
                         r.category === 'Preventative' && r.sourceId && canEditHousehold(r.householdId)
                           ? r.days !== null && r.days <= 3
                             ? `<label class="vax-give-toggle is-ready" title="Mark given today (auto-advances next due date)">
                                  <input type="checkbox" data-action="mark-preventative-given" data-pet-id="${escapeHtml(r.petId)}" data-id="${escapeHtml(r.sourceId)}">
                                  <span>Given</span>
                                </label>`
                             : `<label class="vax-give-toggle is-disabled" title="Activates 3 days before due date (${r.days}d remaining)">
                                  <input type="checkbox" disabled>
                                  <span>Given (-3d)</span>
                                </label>`
                           : ''
                       }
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
             </div>`
          : ''
      }
    </section>
  `;
}
