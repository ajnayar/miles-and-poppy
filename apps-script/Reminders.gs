/**
 * ============================================================================
 * Miles & Poppy — $0 Per-Household Email & Google Calendar Reminder Automation
 * ============================================================================
 * Paste this file into https://script.google.com under the Google account that
 * owns your "Family-Pet-Hub" Google Drive folder.
 *
 * One-time setup:
 *   1. Run `installDailyTrigger()` once (authorizes Drive, Mail, Calendar).
 *   2. Optionally run `runDailyPetReminders()` once to verify immediately.
 *
 * Security & Privacy:
 *   - Runs 100% inside your own Google account at $0 cost.
 *   - Reads each household's `household.json` (alertEmails + calendarId) and
 *     `pet-*.json` files directly from Google Drive.
 *   - Emails ONLY that household's configured recipients (no family spam!).
 *   - Syncs due dates idempotently to each household's Google Calendar so iOS
 *     and Android devices receive native push notifications automatically.
 */

const CONFIG = {
  ROOT_FOLDER_NAME: 'Family-Pet-Hub',
  ALERT_LEAD_DAYS: [5, 3, 1, 0], // Alerts within the next 5 days + overdue (< 0 days, capped weekly)
  CALENDAR_SYNC_HORIZON_DAYS: 120,
  TRIGGER_HOUR_LOCAL: 8, // 8:00 AM daily
};

/**
 * Run once from the Apps Script editor to install a daily 8 AM trigger.
 */
function installDailyTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach((t) => {
    if (t.getHandlerFunction() === 'runDailyPetReminders') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('runDailyPetReminders')
    .timeBased()
    .everyDays(1)
    .atHour(CONFIG.TRIGGER_HOUR_LOCAL)
    .create();
  Logger.log('Installed daily Miles & Poppy reminder trigger at %s:00.', CONFIG.TRIGGER_HOUR_LOCAL);
}

/**
 * Main daily job: scans Family-Pet-Hub household folders, syncs Google Calendar,
 * and emails per-household reminder digests.
 */
function runDailyPetReminders() {
  const roots = DriveApp.getFoldersByName(CONFIG.ROOT_FOLDER_NAME);
  if (!roots.hasNext()) {
    Logger.log('Root folder "%s" not found in Google Drive.', CONFIG.ROOT_FOLDER_NAME);
    return;
  }
  const rootFolder = roots.next();
  const today = stripTime_(new Date());

  // Scan household subfolders (skipping any root-level documents folder)
  const householdFolders = rootFolder.getFolders();
  while (householdFolders.hasNext()) {
    const hhFolder = householdFolders.next();
    if (hhFolder.getName().toLowerCase() === 'documents') continue;
    processHouseholdFolder_(hhFolder, today);
  }

  // Also check if any pet-*.json files live directly inside Family-Pet-Hub root
  processHouseholdFolder_(rootFolder, today);
}

function processHouseholdFolder_(hhFolder, today) {
  const meta = readJsonInFolder_(hhFolder, 'household.json') || {};
  const householdName = meta.name || hhFolder.getName();
  const alertEmails = Array.isArray(meta.alertEmails) ? meta.alertEmails.filter(Boolean) : [];
  const calendarId = (meta.calendarId || '').trim();

  const pets = [];
  const files = hhFolder.getFiles();
  while (files.hasNext()) {
    const file = files.next();
    const name = file.getName();
    if (name.indexOf('pet-') === 0 && name.slice(-5) === '.json') {
      try {
        pets.push(JSON.parse(file.getBlob().getDataAsString('UTF-8')));
      } catch (err) {
        Logger.log('Skipping invalid JSON %s: %s', name, err);
      }
    }
  }

  if (!pets.length) return;

  const allReminders = [];
  pets.forEach((pet) => {
    collectPetReminders_(pet, today).forEach((r) => allReminders.push(r));
  });

  // 1. Sync upcoming events to this household's Google Calendar
  if (calendarId) {
    syncCalendarEvents_(calendarId, householdName, allReminders);
  }

  // 2. Send email digest only for items hitting exact lead days or overdue (every 7 days)
  const emailItems = allReminders.filter((r) => {
    if (CONFIG.ALERT_LEAD_DAYS.indexOf(r.daysUntil) !== -1) return true;
    if (r.daysUntil < 0 && Math.abs(r.daysUntil) % 7 === 1) return true; // weekly overdue nudge
    return false;
  });

  if (emailItems.length && alertEmails.length) {
    sendHouseholdDigestEmail_(alertEmails, householdName, emailItems);
  }
}

function collectPetReminders_(pet, today) {
  const out = [];
  const pushItem = (id, category, title, dueISO, notes) => {
    const dt = parseISO_(dueISO);
    if (!dt) return;
    const daysUntil = Math.round((dt.getTime() - today.getTime()) / 86400000);
    out.push({
      id: id,
      petName: pet.name || 'Pet',
      category: category,
      title: title,
      dueDate: dueISO,
      dateObj: dt,
      daysUntil: daysUntil,
      notes: notes || '',
    });
  };

  const latestByFamily = {};
  (pet.vaccines || []).forEach((v) => {
    const fam = normalizeVaccineFamily_(v.name);
    const prev = latestByFamily[fam];
    if (!prev || String(v.dateGiven || '') > String(prev.dateGiven || '')) {
      latestByFamily[fam] = v;
    }
  });
  Object.keys(latestByFamily).forEach((fam) => {
    const v = latestByFamily[fam];
    if (v.nextDueDate && v.giveDecision !== 'skip') {
      const stage = v.doseStage ? ' (' + v.doseStage + ')' : '';
      pushItem('vac_' + pet.id + '_' + v.id, 'Vaccination', v.name + stage + ' booster', v.nextDueDate, v.vetClinic || v.brand);
    }
  });

  (pet.preventatives || []).forEach((p) => {
    if (p.nextDueDate) {
      pushItem('prev_' + pet.id + '_' + p.id, 'Preventative', p.name, p.nextDueDate, p.dosage);
    }
  });

  (pet.visits || []).forEach((vis) => {
    if (vis.followUpDate) {
      pushItem('fu_' + pet.id + '_' + vis.id, 'Vet Follow-up', vis.followUpReason || vis.reason, vis.followUpDate, vis.clinic);
    }
  });

  (pet.travelPlans || []).forEach((trip) => {
    if (trip.departureDate) {
      pushItem('trip_' + pet.id + '_' + trip.id, 'International Travel', 'Trip to ' + trip.destination, trip.departureDate, trip.airline);
      if (trip.requiresTapeworm) {
        const dep = parseISO_(trip.departureDate);
        if (dep) {
          const twDate = new Date(dep.getTime() - 3 * 86400000); // 72 hrs prior target
          pushItem(
            'tw_' + pet.id + '_' + trip.id,
            'Travel Tapeworm Window',
            'Echinococcus tapeworm treatment for ' + trip.destination,
            formatISO_(twDate),
            'Must be administered 24–120 hours before arrival.'
          );
        }
      }
    }
  });

  (pet.boardingStays || []).forEach((stay) => {
    if (stay.checkInDate) {
      pushItem('stay_' + pet.id + '_' + stay.id, 'Boarding', 'Check-in: ' + stay.facilityName, stay.checkInDate, 'Checkout ' + (stay.checkOutDate || ''));
    }
  });

  return out.sort((a, b) => a.daysUntil - b.daysUntil);
}

function syncCalendarEvents_(calendarId, householdName, reminders) {
  let cal;
  try {
    cal = calendarId === 'primary' ? CalendarApp.getDefaultCalendar() : CalendarApp.getCalendarById(calendarId);
  } catch (err) {
    Logger.log('Unable to open calendar %s for %s: %s', calendarId, householdName, err);
    return;
  }
  if (!cal) return;

  const upcoming = reminders.filter(
    (r) => r.daysUntil >= -1 && r.daysUntil <= CONFIG.CALENDAR_SYNC_HORIZON_DAYS
  );

  upcoming.forEach((r) => {
    const tag = '[MilesPoppyID:' + r.id + ']';
    const summary = '[' + r.petName + '] ' + r.title;
    const desc = r.category + ' reminder from Miles & Poppy.\n' + (r.notes ? r.notes + '\n' : '') + tag;

    const searchStart = new Date(r.dateObj.getTime() - 7 * 86400000);
    const searchEnd = new Date(r.dateObj.getTime() + 7 * 86400000);
    const existing = cal.getEvents(searchStart, searchEnd).filter((ev) => {
      return (ev.getDescription() || '').indexOf(tag) !== -1;
    });

    if (existing.length) {
      const ev = existing[0];
      if (ev.getTitle() !== summary) ev.setTitle(summary);
      if (ev.getDescription() !== desc) ev.setDescription(desc);
    } else {
      const created = cal.createAllDayEvent(summary, r.dateObj, { description: desc });
      created.addPopupReminder(7 * 24 * 60); // 7 days before
      created.addPopupReminder(24 * 60);     // 1 day before
    }
  });
}

function sendHouseholdDigestEmail_(recipients, householdName, items) {
  const subject = 'Miles & Poppy Reminder (' + householdName + '): ' + items.length + ' pet item' + (items.length === 1 ? '' : 's') + ' need attention';
  const rows = items
    .map((r) => {
      const status =
        r.daysUntil < 0
          ? 'OVERDUE (' + Math.abs(r.daysUntil) + 'd)'
          : r.daysUntil === 0
            ? 'DUE TODAY'
            : 'In ' + r.daysUntil + ' day' + (r.daysUntil === 1 ? '' : 's');
      return (
        '<tr>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #e5dfd5;"><strong>' + escapeHtml_(r.petName) + '</strong></td>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #e5dfd5;">' + escapeHtml_(r.category) + '</td>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #e5dfd5;">' + escapeHtml_(r.title) + (r.notes ? '<br><small style="color:#666;">' + escapeHtml_(r.notes) + '</small>' : '') + '</td>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #e5dfd5;">' + escapeHtml_(r.dueDate) + '</td>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #e5dfd5;font-weight:bold;color:' + (r.daysUntil <= 1 ? '#96362A' : '#1B324B') + ';">' + escapeHtml_(status) + '</td>' +
        '</tr>'
      );
    })
    .join('');

  const htmlBody =
    '<div style="font-family:Georgia,serif;max-width:640px;margin:0 auto;color:#18232E;">' +
    '<div style="background:#1B324B;color:#FAF7F2;padding:16px 20px;border-bottom:3px solid #B48A3E;border-radius:10px 10px 0 0;">' +
    '<div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#DFBF7A;">Miles &amp; Poppy Family Pet Passport</div>' +
    '<h2 style="margin:4px 0 0;font-size:20px;">' + escapeHtml_(householdName) + ' — Upcoming Pet Reminders</h2>' +
    '</div>' +
    '<div style="background:#FAF7F2;padding:16px 20px;border:1px solid #e5dfd5;border-top:0;border-radius:0 0 10px 10px;font-family:-apple-system,Arial,sans-serif;font-size:14px;">' +
    '<table style="width:100%;border-collapse:collapse;background:#fff;border:1px solid #e5dfd5;">' +
    '<thead><tr style="background:#f2ece1;text-align:left;font-size:12px;text-transform:uppercase;">' +
    '<th style="padding:8px 10px;">Pet</th><th style="padding:8px 10px;">Type</th><th style="padding:8px 10px;">Item</th><th style="padding:8px 10px;">Due</th><th style="padding:8px 10px;">Status</th>' +
    '</tr></thead><tbody>' + rows + '</tbody></table>' +
    '<p style="margin-top:14px;font-size:12px;color:#6C7782;">Sent automatically from your private Google Drive Miles &amp; Poppy script ($0). Only this household’s recipients receive this alert.</p>' +
    '</div></div>';

  MailApp.sendEmail({
    to: recipients.join(','),
    subject: subject,
    htmlBody: htmlBody,
  });
}

function readJsonInFolder_(folder, fileName) {
  const files = folder.getFilesByName(fileName);
  if (!files.hasNext()) return null;
  try {
    return JSON.parse(files.next().getBlob().getDataAsString('UTF-8'));
  } catch (err) {
    return null;
  }
}

function parseISO_(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(iso.trim());
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatISO_(dt) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return y + '/' + m + '/' + d;
}

function stripTime_(dt) {
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

function escapeHtml_(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeVaccineFamily_(name) {
  const s = String(name || '').toLowerCase().trim();
  if (!s) return 'other';
  if (s.indexOf('rabies') !== -1) return 'rabies';
  if (s.indexOf('dapp') !== -1 || s.indexOf('dhpp') !== -1 || s.indexOf('dhp-p') !== -1 || s.indexOf('dhp') !== -1 || s.indexOf('dhlppc') !== -1 || s.indexOf('distemper') !== -1 || s.indexOf('parvo') !== -1) return 'dhpp';
  if (s.indexOf('fvrcp') !== -1 || s.indexOf('rhinotracheitis') !== -1) return 'fvrcp';
  if (s.indexOf('felv') !== -1 || s.indexOf('leukemia') !== -1) return 'felv';
  if (s.indexOf('bordetella') !== -1 || s.indexOf('kennel') !== -1) return 'bordetella';
  if (s.indexOf('lepto') !== -1) return 'leptospirosis';
  if (s.indexOf('influenza') !== -1 || s.indexOf('flu') !== -1) return 'influenza';
  if (s.indexOf('lyme') !== -1) return 'lyme';
  return s.split('(')[0].trim();
}

