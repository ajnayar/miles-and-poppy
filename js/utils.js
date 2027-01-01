/* ==========================================================================
   Core Utilities — XSS Escaping, Dates, Units, Readiness, Travel & ICS Export
   ========================================================================== */

const ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Escape untrusted text before interpolating into HTML.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (ch) => ESCAPE_MAP[ch]);
}

/**
 * Generate a URL-safe unique identifier.
 * @param {string} [prefix]
 */
export function uid(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Return today's date as YYYY/MM/DD in local time (ISO slash storage format).
 * @param {Date} [now]
 */
export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
}

/**
 * Normalize any valid YYYY-MM-DD or YYYY/MM/DD string into stored ISO YYYY/MM/DD.
 * Returns '' if empty or invalid.
 * @param {string | undefined | null} raw
 */
export function normalizeStorageDate(raw) {
  const dt = parseISODate(raw);
  if (!dt) return '';
  return todayISO(dt);
}

/**
 * Parse a YYYY-MM-DD or YYYY/MM/DD string into a local-midnight Date object (avoids UTC drift).
 * @param {string | undefined | null} iso
 * @returns {Date | null}
 */
export function parseISODate(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  const dt = new Date(year, month, day);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== year ||
    dt.getMonth() !== month ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return dt;
}

/**
 * Whole days between two ISO dates (target - base).
 * Positive = future, 0 = today, negative = overdue.
 * @param {string} targetISO
 * @param {string} [baseISO]
 * @returns {number | null}
 */
export function daysUntil(targetISO, baseISO = todayISO()) {
  const target = parseISODate(targetISO);
  const base = parseISODate(baseISO);
  if (!target || !base) return null;
  const diffMs = target.getTime() - base.getTime();
  return Math.round(diffMs / 86400000);
}

/**
 * Add days to an ISO date string and return YYYY/MM/DD.
 * @param {string} iso
 * @param {number} days
 */
export function addDaysISO(iso, days) {
  const dt = parseISODate(iso);
  if (!dt) return '';
  dt.setDate(dt.getDate() + days);
  return todayISO(dt);
}

/**
 * Format an ISO date string according to user preference.
 * Default is concise unambiguous dd mmm yy (e.g., 21 Dec 26).
 * @param {string | undefined | null} iso
 * @param {'DMY_MMM' | 'US' | 'EU' | 'ISO'} [format]
 */
export function formatDate(iso, format = 'DMY_MMM') {
  const dt = parseISODate(iso);
  if (!dt) return '—';
  const y = dt.getFullYear();
  const yy = String(y).slice(-2);
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const mmm = SHORT_MONTHS[dt.getMonth()];
  if (format === 'US') return `${m}/${d}/${y}`;
  if (format === 'EU') return `${d}/${m}/${y}`;
  if (format === 'ISO') return `${y}/${m}/${d}`;
  return `${d} ${mmm} ${yy}`;
}

/**
 * Format human-readable age from DOB.
 * @param {string | undefined | null} dobISO
 * @param {string} [baseISO]
 */
export function formatAge(dobISO, baseISO = todayISO()) {
  const dob = parseISODate(dobISO);
  const now = parseISODate(baseISO);
  if (!dob || !now || dob > now) return '—';
  let years = now.getFullYear() - dob.getFullYear();
  let months = now.getMonth() - dob.getMonth();
  if (now.getDate() < dob.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years <= 0) return `${Math.max(1, months)} mo`;
  if (months === 0) return `${years} yr${years === 1 ? '' : 's'}`;
  return `${years} yr${years === 1 ? '' : 's'}, ${months} mo`;
}

/**
 * Convert stored weight (in lbs) to display unit.
 * @param {number | undefined | null} weightLbs
 * @param {'lbs' | 'kg'} [unit]
 */
export function formatWeight(weightLbs, unit = 'lbs') {
  if (weightLbs === null || weightLbs === undefined || Number.isNaN(Number(weightLbs))) {
    return '—';
  }
  const num = Number(weightLbs);
  if (unit === 'kg') {
    return `${(num * 0.45359237).toFixed(1)} kg`;
  }
  return `${num.toFixed(1)} lbs`;
}

/**
 * Convert display input weight into canonical stored lbs.
 * @param {number} value
 * @param {'lbs' | 'kg'} unit
 */
export function toStoredLbs(value, unit = 'lbs') {
  const n = Number(value);
  if (Number.isNaN(n)) return 0;
  return unit === 'kg' ? Number((n / 0.45359237).toFixed(2)) : Number(n.toFixed(2));
}

/**
 * Convert stored lbs to numeric display value.
 * @param {number} lbs
 * @param {'lbs' | 'kg'} unit
 */
export function fromStoredLbs(lbs, unit = 'lbs') {
  const n = Number(lbs);
  if (Number.isNaN(n)) return 0;
  return unit === 'kg' ? Number((n * 0.45359237).toFixed(1)) : Number(n.toFixed(1));
}

/**
 * Format currency value cleanly.
 * @param {number} amount
 * @param {string} [currency]
 */
export function formatCurrency(amount, currency = 'USD') {
  const val = Number(amount || 0);
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(val);
  } catch {
    return `${currency} ${val.toFixed(2)}`;
  }
}

export const REMINDER_HORIZON_DAYS = 5;

/**
 * Classify a due date into status metadata.
 * @param {string | undefined | null} dueISO
 * @param {string} [baseISO]
 * @returns {{ code: 'overdue' | 'soon' | 'ok' | 'none', label: string, badgeClass: string, days: number | null }}
 */
export function getDueStatus(dueISO, baseISO = todayISO()) {
  const days = daysUntil(dueISO, baseISO);
  if (days === null) {
    return { code: 'none', label: 'Completed / N/A', badgeClass: 'badge-neutral', days: null };
  }
  if (days < 0) {
    const abs = Math.abs(days);
    return {
      code: 'overdue',
      label: `Overdue ${abs}d`,
      badgeClass: 'badge-danger',
      days,
    };
  }
  if (days === 0) {
    return { code: 'soon', label: 'Due today', badgeClass: 'badge-danger', days: 0 };
  }
  if (days <= REMINDER_HORIZON_DAYS) {
    return { code: 'soon', label: `Due in ${days}d`, badgeClass: 'badge-warn', days };
  }
  return { code: 'ok', label: 'Current', badgeClass: 'badge-ok', days };
}

/**
 * Evaluate whether a pet satisfies a boarding facility's required vaccines for a stay window.
 * @param {object} pet
 * @param {string[]} requiredVaccines
 * @param {string} checkOutISO
 */
export function evaluateBoardingReadiness(pet, requiredVaccines = [], checkOutISO = todayISO()) {
  const vaccines = Array.isArray(pet?.vaccines) ? pet.vaccines : [];
  const results = requiredVaccines.map((reqName) => {
    const norm = reqName.trim().toLowerCase();
    // Pick the matching vaccine record with the latest nextDueDate
    const matches = vaccines
      .filter((v) => (v.name || '').toLowerCase().includes(norm) || norm.includes((v.name || '').toLowerCase()))
      .sort((a, b) => (b.nextDueDate || '').localeCompare(a.nextDueDate || ''));

    const latest = matches[0];
    if (!latest) {
      return { required: reqName, status: 'missing', detail: 'No record on file', record: null };
    }
    if (!latest.nextDueDate) {
      return { required: reqName, status: 'warn', detail: 'Missing expiration date', record: latest };
    }
    const margin = daysUntil(latest.nextDueDate, checkOutISO);
    if (margin === null || margin < 0) {
      return {
        required: reqName,
        status: 'expired',
        detail: `Expires ${formatDate(latest.nextDueDate, 'DMY_MMM')} (before checkout)`,
        record: latest,
      };
    }
    if (margin <= 14) {
      return {
        required: reqName,
        status: 'warn',
        detail: `Valid through stay (${margin}d buffer after checkout)`,
        record: latest,
      };
    }
    return {
      required: reqName,
      status: 'pass',
      detail: `Valid until ${formatDate(latest.nextDueDate, 'DMY_MMM')}`,
      record: latest,
    };
  });

  const hasFail = results.some((r) => r.status === 'missing' || r.status === 'expired');
  const hasWarn = results.some((r) => r.status === 'warn');
  const overall = hasFail ? 'fail' : hasWarn ? 'warn' : 'pass';
  return { overall, results };
}

/**
 * Compute travel compliance windows (tapeworm 24-120h window & 10-day health cert window).
 * @param {object} trip
 * @param {string} [baseISO]
 */
export function computeTravelWindows(trip, baseISO = todayISO()) {
  const departureISO = trip?.departureDate;
  const daysToDeparture = daysUntil(departureISO, baseISO);
  // Echinococcus multilocularis tapeworm treatment: 1 to 5 days (24-120 hours) before arrival
  const tapewormEarliest = departureISO ? addDaysISO(departureISO, -5) : '';
  const tapewormLatest = departureISO ? addDaysISO(departureISO, -1) : '';
  // Official health certificate (USDA / EU Annex IV): typically valid 10 days from endorsement
  const certEarliest = departureISO ? addDaysISO(departureISO, -10) : '';
  const certExpiry = trip?.healthCertIssuedDate ? addDaysISO(trip.healthCertIssuedDate, 10) : '';
  const certDaysLeft = certExpiry ? daysUntil(certExpiry, baseISO) : null;

  return {
    daysToDeparture,
    tapewormEarliest,
    tapewormLatest,
    certEarliest,
    certExpiry,
    certDaysLeft,
  };
}

/**
 * Collect unified reminders across a list of pets within the reminder window (default: overdue + next 5 days).
 * @param {Array<object>} pets
 * @param {string} [baseISO]
 * @param {number} [maxDays]
 */
export function collectReminders(pets, baseISO = todayISO(), maxDays = REMINDER_HORIZON_DAYS) {
  const items = [];
  for (const pet of pets) {
    // Group vaccines by family (irrespective of vet clinic) and keep only the latest dose per family
    const latestByFamily = new Map();
    for (const v of pet.vaccines || []) {
      const fam = normalizeVaccineFamily(v.name);
      const prev = latestByFamily.get(fam);
      if (!prev) {
        latestByFamily.set(fam, v);
        continue;
      }
      const vDate = normalizeStorageDate(v.dateGiven);
      const pDate = normalizeStorageDate(prev.dateGiven);
      if (vDate > pDate) {
        latestByFamily.set(fam, v);
      } else if (vDate === pDate) {
        const vDue = normalizeStorageDate(v.nextDueDate);
        const pDue = normalizeStorageDate(prev.nextDueDate);
        if (vDue > pDue) latestByFamily.set(fam, v);
      }
    }

    for (const v of latestByFamily.values()) {
      if (!v.nextDueDate || v.giveDecision === 'skip') continue;
      const st = getDueStatus(v.nextDueDate, baseISO);
      items.push({
        id: `vac_${pet.id}_${v.id}`,
        petId: pet.id,
        petName: pet.name,
        householdId: pet.householdId,
        householdName: pet.householdName,
        category: 'Vaccination',
        title: `${v.name}${v.doseStage ? ` (${v.doseStage})` : ''} booster`,
        dueDate: v.nextDueDate,
        days: st.days,
        status: st,
        notes: v.vetClinic ? `Clinic: ${v.vetClinic}` : v.brand || '',
      });
    }
    for (const p of pet.preventatives || []) {
      if (!p.nextDueDate) continue;
      const st = getDueStatus(p.nextDueDate, baseISO);
      items.push({
        id: `prev_${pet.id}_${p.id}`,
        sourceId: p.id,
        petId: pet.id,
        petName: pet.name,
        householdId: pet.householdId,
        householdName: pet.householdName,
        category: 'Preventative',
        title: `${p.name} (${p.frequency || 'Recurring'})`,
        dueDate: p.nextDueDate,
        days: st.days,
        status: st,
        notes: p.dosage || '',
      });
    }
    const visitDates = (pet.visits || [])
      .map((vis) => normalizeStorageDate(vis.date))
      .filter(Boolean);
    for (const visit of pet.visits || []) {
      if (!visit.followUpDate) continue;
      const fuISO = normalizeStorageDate(visit.followUpDate);
      const visitISO = normalizeStorageDate(visit.date);
      // Skip follow-up reminder if a subsequent vet visit already occurred on or after followUpDate
      const attended = visitDates.some((d) => d >= fuISO && d > visitISO);
      if (attended) continue;
      const st = getDueStatus(visit.followUpDate, baseISO);
      items.push({
        id: `fu_${pet.id}_${visit.id}`,
        petId: pet.id,
        petName: pet.name,
        householdId: pet.householdId,
        householdName: pet.householdName,
        category: 'Vet Follow-up',
        title: visit.followUpReason || `Follow-up: ${visit.reason}`,
        dueDate: visit.followUpDate,
        days: st.days,
        status: st,
        notes: visit.clinic || '',
      });
    }
    for (const trip of pet.travelPlans || []) {
      if (!trip.departureDate) continue;
      const st = getDueStatus(trip.departureDate, baseISO);
      if (st.days !== null && st.days >= -3) {
        items.push({
          id: `trip_${pet.id}_${trip.id}`,
          petId: pet.id,
          petName: pet.name,
          householdId: pet.householdId,
          householdName: pet.householdName,
          category: 'Travel',
          title: `Trip to ${trip.destination}`,
          dueDate: trip.departureDate,
          days: st.days,
          status: st,
          notes: trip.requiresTapeworm
            ? `Tapeworm window: ${formatDate(addDaysISO(trip.departureDate, -5), 'DMY_MMM')} to ${formatDate(addDaysISO(trip.departureDate, -1), 'DMY_MMM')}`
            : 'Verify health certificate window',
        });
      }
    }
    for (const stay of pet.boardingStays || []) {
      if (!stay.checkInDate) continue;
      const st = getDueStatus(stay.checkInDate, baseISO);
      if (st.days !== null && st.days >= 0) {
        items.push({
          id: `stay_${pet.id}_${stay.id}`,
          petId: pet.id,
          petName: pet.name,
          householdId: pet.householdId,
          householdName: pet.householdName,
          category: 'Boarding',
          title: `Check-in: ${stay.facilityName}`,
          dueDate: stay.checkInDate,
          days: st.days,
          status: st,
          notes: stay.checkOutDate ? `Checkout ${formatDate(stay.checkOutDate, 'DMY_MMM')}` : '',
        });
      }
    }
  }
  return items
    .filter((item) => item.days !== null && item.days <= maxDays)
    .sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999));
}

/**
 * Generate a standard RFC 5545 .ics calendar string for one or more reminders.
 * @param {Array<{ id: string, petName: string, title: string, dueDate: string, category: string, notes?: string }>} events
 */
export function buildICS(events) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const esc = (s) =>
    String(s || '')
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Miles & Poppy//Family Pet Passport//EN',
    'CALSCALE:GREGORIAN',
  ];

  for (const ev of events) {
    const norm = normalizeStorageDate(ev.dueDate);
    const dt = norm.replace(/[-/]/g, '');
    if (!/^\d{8}$/.test(dt)) continue;
    const nextDay = addDaysISO(norm, 1).replace(/[-/]/g, '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${esc(ev.id)}@milesandpoppy.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dt}`,
      `DTEND;VALUE=DATE:${nextDay}`,
      `SUMMARY:${esc(`[${ev.petName}] ${ev.title}`)}`,
      `DESCRIPTION:${esc(`${ev.category} reminder from Miles & Poppy.${ev.notes ? ' ' + ev.notes : ''}`)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-P7D',
      `DESCRIPTION:${esc(`${ev.petName}: ${ev.title} due in 7 days`)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/**
 * Return official passport number if entered, or auto-generate a clean digital Passport ID.
 * @param {object} pet
 */
export function getEffectivePassportId(pet) {
  const manual = String(pet?.passport?.passportNumber || '').trim();
  if (manual) return manual;
  const slug = String(pet?.name || 'PET')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8) || 'PET';
  const year = (pet?.dob || pet?.createdAt || todayISO()).slice(0, 4) || '2026';
  const suffix = String(pet?.passport?.microchipNumber || pet?.id || '')
    .replace(/[^A-Z0-9]/gi, '')
    .slice(-4)
    .toUpperCase();
  return suffix ? `MP-${slug}-${year}-${suffix}` : `MP-${slug}-${year}`;
}

/**
 * Generate an authentic-looking MRZ (Machine Readable Zone) footer for the passport booklet.
 * @param {object} pet
 */
export function buildPassportMRZ(pet) {
  const clean = (s) =>
    String(s || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '<')
      .slice(0, 18);
  const country = (pet?.passport?.issuingCountry || 'USA').toUpperCase().slice(0, 3).padEnd(3, '<');
  const name = clean(pet?.name || 'PET');
  const species = clean(pet?.species || 'DOG').slice(0, 3);
  const num = clean(getEffectivePassportId(pet)).slice(0, 14).padEnd(14, '<');
  const chip = clean(pet?.passport?.microchipNumber || '000000000000000').slice(0, 15).padEnd(15, '<');
  const line1 = `P<${country}${name}<<${species}`.padEnd(44, '<').slice(0, 44);
  const line2 = `${num}${country}${chip}`.padEnd(44, '<').slice(0, 44);
  return { line1, line2 };
}

/**
 * Validate a phone number and return a safe tel: href.
 * @param {string} phone
 */
export function safeTelHref(phone) {
  const cleaned = String(phone || '').replace(/[^+\d]/g, '');
  return cleaned ? `tel:${cleaned}` : '';
}

/**
 * Format a microchip number into readable groups of 3 or 4 characters.
 * 15-digit ISO microchips (and any length divisible by 3) use groups of 3 (e.g. "985 112 014 839 201");
 * other lengths > 4 use groups of 4 (e.g. "1234 5678 90").
 * @param {string} value
 */
export function formatMicrochip(value) {
  const cleaned = String(value || '').replace(/[\s-]+/g, '').trim();
  if (!cleaned) return '';
  if (cleaned.length <= 4) return cleaned;
  const size = cleaned.length % 3 === 0 ? 3 : 4;
  return cleaned.match(new RegExp(`.{1,${size}}`, 'g')).join(' ');
}

/**
 * Build a safe Google Maps search URL for an address.
 * @param {string} address
 */
export function safeMapsHref(address) {
  if (!address) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

/**
 * Format an ISO date string concisely as dd mmm yy (e.g., 15 Jan 27).
 * @param {string | undefined | null} iso
 */
export function formatDateDash(iso) {
  const dt = parseISODate(iso);
  if (!dt) return '—';
  const d = String(dt.getDate()).padStart(2, '0');
  const mmm = SHORT_MONTHS[dt.getMonth()];
  const yy = String(dt.getFullYear()).slice(-2);
  return `${d} ${mmm} ${yy}`;
}

export function normalizeVaccineFamily(name) {
  const s = String(name || '').toLowerCase().trim();
  if (!s) return 'other';
  if (s.includes('rabies')) return 'rabies';
  if (s.includes('dapp') || s.includes('dhpp') || s.includes('dhp-p') || s.includes('dhp') || s.includes('dhlppc') || s.includes('distemper') || s.includes('parvo')) return 'dhpp';
  if (s.includes('fvrcp') || s.includes('rhinotracheitis')) return 'fvrcp';
  if (s.includes('felv') || s.includes('leukemia')) return 'felv';
  if (s.includes('bordetella') || s.includes('kennel')) return 'bordetella';
  if (s.includes('lepto')) return 'leptospirosis';
  if (s.includes('influenza') || s.includes('flu')) return 'influenza';
  if (s.includes('lyme')) return 'lyme';
  return s.split('(')[0].trim();
}

const CORE_VACCINE_FAMILIES = new Set(['rabies', 'dhpp', 'fvrcp', 'felv', 'bordetella', 'leptospirosis']);

/**
 * Extract the active & most important vaccinations for Health Hub Summary:
 * picks the latest/active record per vaccine family, prioritizing Core + upcoming/overdue boosters.
 * @param {object} pet
 */
export function getSummaryVaccines(pet, baseISO = todayISO()) {
  const list = Array.isArray(pet?.vaccines) ? pet.vaccines : [];
  const byFamily = new Map();
  for (const v of list) {
    const fam = normalizeVaccineFamily(v.name);
    const existing = byFamily.get(fam);
    if (!existing) {
      byFamily.set(fam, v);
      continue;
    }
    const vHasDue = Boolean(v.nextDueDate);
    const eHasDue = Boolean(existing.nextDueDate);
    if (vHasDue && !eHasDue) {
      byFamily.set(fam, v);
    } else if (vHasDue === eHasDue) {
      const vDate = v.nextDueDate || v.dateGiven || '';
      const eDate = existing.nextDueDate || existing.dateGiven || '';
      if (vDate > eDate) byFamily.set(fam, v);
    }
  }

  return Array.from(byFamily.entries())
    .map(([family, vax]) => {
      const days = vax.nextDueDate ? daysUntil(vax.nextDueDate, baseISO) : null;
      const isSkipped = vax.giveDecision === 'skip';
      const isActive = isSkipped ? false : days === null ? true : days >= 0;
      return {
        ...vax,
        _family: family,
        _isCore: CORE_VACCINE_FAMILIES.has(family),
        _isOptional: Boolean(vax.isOptional),
        _isSkipped: isSkipped,
        _isActive: isActive,
        _daysLeft: days,
      };
    })
    .filter((v) => v._isCore || Boolean(v.nextDueDate) || v._isSkipped)
    .sort((a, b) => {
      if (a._isSkipped !== b._isSkipped) return a._isSkipped ? 1 : -1;
      if (a._isActive !== b._isActive) return a._isActive ? -1 : 1;
      if (Boolean(a.nextDueDate) !== Boolean(b.nextDueDate)) {
        return a.nextDueDate ? -1 : 1;
      }
      if (a._isCore !== b._isCore) return a._isCore ? -1 : 1;
      return (a.nextDueDate || '9999').localeCompare(b.nextDueDate || '9999');
    });
}

/**
 * Build dynamic year tabs for Health Hub: present year (e.g. 2026), -1 (2025), -2 (2024), and '> 3 years'.
 * @param {string} [baseISO]
 */
export function getHealthYearTabs(baseISO = todayISO()) {
  const dt = parseISODate(baseISO) || new Date();
  const y = dt.getFullYear();
  return [
    { id: `year:${y}`, label: String(y), bucket: y },
    { id: `year:${y - 1}`, label: String(y - 1), bucket: y - 1 },
    { id: `year:${y - 2}`, label: String(y - 2), bucket: y - 2 },
    { id: 'year:older', label: '> 3 years', bucket: 'older', olderThanYear: y - 2 },
  ];
}

/**
 * Map each normalized vaccine family to its latest administered dose for a pet.
 * @param {object} pet
 */
export function getLatestVaccineByFamily(pet) {
  const latestByFamily = new Map();
  for (const v of pet?.vaccines || []) {
    const fam = normalizeVaccineFamily(v.name);
    const prev = latestByFamily.get(fam);
    if (!prev) {
      latestByFamily.set(fam, v);
      continue;
    }
    const vDate = normalizeStorageDate(v.dateGiven);
    const pDate = normalizeStorageDate(prev.dateGiven);
    if (vDate > pDate) {
      latestByFamily.set(fam, v);
    } else if (vDate === pDate) {
      const vDue = normalizeStorageDate(v.nextDueDate);
      const pDue = normalizeStorageDate(prev.nextDueDate);
      if (vDue > pDue) latestByFamily.set(fam, v);
    }
  }
  return latestByFamily;
}

/**
 * Extract the latest Rabies vaccination tag / certificate / lot number for a pet.
 * Prioritizes explicit tagNumber, then "Rabies Tag No. ..." in notes, then lotNumber.
 * @param {object} pet
 */
export function getLatestRabiesVaxNumber(pet) {
  const latestMap = getLatestVaccineByFamily(pet);
  const rabies = latestMap.get('rabies');
  if (!rabies) return '';
  const explicit = String(rabies.rabiesTagNumber || rabies.tagNumber || '').trim();
  if (explicit) return explicit;
  const notes = String(rabies.notes || '');
  const tagMatch =
    notes.match(/rabies\s*tag\s*(?:no\.?|number|#)?\s*[:#-]?\s*([A-Z0-9-]+)/i) ||
    notes.match(/\btag\s*(?:no\.?|number|#)\s*[:#-]?\s*([A-Z0-9-]+)/i);
  if (tagMatch?.[1]) return tagMatch[1].trim();
  return String(rabies.lotNumber || '').trim();
}

/**
 * Compute the effective display status for an individual vaccine dose,
 * treating earlier doses in the same vaccine family as Renewed (never Overdue)
 * once a newer dose has been administered.
 * @param {object} v
 * @param {object} pet
 * @param {string} [baseISO]
 */
export function getEffectiveVaccineStatus(v, pet, baseISO = todayISO(), latestMap = null) {
  if (v?.giveDecision === 'skip') {
    return {
      code: 'skipped',
      label: v.isOptional ? 'Optional · Not Giving' : 'Not Giving',
      badgeClass: 'badge-neutral',
      days: null,
      superseded: false,
    };
  }
  const map = latestMap || getLatestVaccineByFamily(pet);
  const latest = map.get(normalizeVaccineFamily(v?.name));
  if (latest && latest.id !== v?.id) {
    return {
      code: 'renewed',
      label: 'Renewed',
      badgeClass: 'badge-neutral',
      days: null,
      superseded: true,
    };
  }
  return { ...getDueStatus(v?.nextDueDate, baseISO), superseded: false };
}

/**
 * Divide all vaccinations cleanly into two sections:
 *  - active: presently active doses (latest per vaccine family, not skipped, with a future nextDueDate
 *    or an un-renewed overdue due date requiring renewal).
 *  - completed: all renewed/superseded earlier doses, completed series doses with no nextDueDate,
 *    and Optional · Not Giving past doses. Preserves the complete historical record.
 * @param {object} pet
 * @param {string} [baseISO]
 * @param {'date' | 'type'} [completedSort]
 */
export function splitVaccinesActiveAndCompleted(pet, baseISO = todayISO(), completedSort = 'date') {
  const list = Array.isArray(pet?.vaccines) ? pet.vaccines : [];
  const latestMap = getLatestVaccineByFamily(pet);
  const active = [];
  const completed = [];

  for (const v of list) {
    const fam = normalizeVaccineFamily(v.name);
    const st = getEffectiveVaccineStatus(v, pet, baseISO, latestMap);
    const hasFutureOrPendingDue = Boolean(v.nextDueDate) && !st.superseded && st.code !== 'skipped';

    const enriched = {
      ...v,
      _family: fam,
      _status: st,
    };

    if (hasFutureOrPendingDue) {
      active.push(enriched);
    } else {
      const completedLabel =
        st.code === 'skipped'
          ? st.label
          : st.superseded
            ? 'Renewed'
            : 'Completed';
      completed.push({
        ...enriched,
        _completedLabel: completedLabel,
      });
    }
  }

  active.sort((a, b) =>
    normalizeStorageDate(a.nextDueDate || '9999/12/31').localeCompare(
      normalizeStorageDate(b.nextDueDate || '9999/12/31')
    )
  );

  if (completedSort === 'type') {
    completed.sort((a, b) => {
      const nameCmp = String(a.name || '').localeCompare(String(b.name || ''));
      if (nameCmp !== 0) return nameCmp;
      return normalizeStorageDate(b.dateGiven || b.nextDueDate || '').localeCompare(
        normalizeStorageDate(a.dateGiven || a.nextDueDate || '')
      );
    });
  } else {
    completed.sort((a, b) =>
      normalizeStorageDate(b.dateGiven || b.nextDueDate || '').localeCompare(
        normalizeStorageDate(a.dateGiven || a.nextDueDate || '')
      )
    );
  }

  return { active, completed };
}

/**
 * Segregate vaccinations by year bucket. A multi-year vaccine given in 2024 valid until 2027
 * appears in 2024, 2025, and 2026 as 'Active' with its Next Due Date.
 * @param {object} pet
 * @param {number | 'older'} bucket
 * @param {string} [baseISO]
 */
export function getVaccinesForYearBucket(pet, bucket, baseISO = todayISO()) {
  const dt = parseISODate(baseISO) || new Date();
  const currentYear = dt.getFullYear();
  const cutoffYear = currentYear - 2;
  const list = Array.isArray(pet?.vaccines) ? pet.vaccines : [];
  const latestByFamily = getLatestVaccineByFamily(pet);
  const results = [];

  for (const v of list) {
    const gDt = parseISODate(v.dateGiven);
    const dDt = parseISODate(v.nextDueDate);
    const givenYear = gDt ? gDt.getFullYear() : null;
    const dueYear = dDt ? dDt.getFullYear() : null;
    const days = v.nextDueDate ? daysUntil(v.nextDueDate, baseISO) : null;
    const latest = latestByFamily.get(normalizeVaccineFamily(v.name));
    const isSuperseded = Boolean(latest && latest.id !== v.id);

    if (bucket === 'older') {
      const inOlder =
        (givenYear !== null && givenYear < cutoffYear) ||
        (givenYear === null && (!dueYear || dueYear < cutoffYear));
      if (!inOlder) continue;

      let yearStatusLabel = 'Completed';
      let yearBadgeClass = 'badge-neutral';
      if (v.giveDecision === 'skip') {
        yearStatusLabel = v.isOptional ? 'Optional · Not Giving' : 'Not Giving';
      } else if (isSuperseded) {
        yearStatusLabel = 'Renewed';
      } else if (days !== null) {
        if (days >= 0) {
          yearStatusLabel = 'Active';
          yearBadgeClass = 'badge-ok';
        } else {
          yearStatusLabel = 'Expired';
          yearBadgeClass = 'badge-neutral';
        }
      }
      results.push({
        ...v,
        _carriedForward: false,
        _givenYear: givenYear,
        _dueYear: dueYear,
        _daysLeft: days,
        _yearStatusLabel: yearStatusLabel,
        _yearBadgeClass: yearBadgeClass,
      });
      continue;
    }

    const targetYear = Number(bucket);
    const matchesGivenYear = givenYear === targetYear;
    const carriedForward =
      givenYear !== null && givenYear < targetYear && dueYear !== null && dueYear >= targetYear;
    const matchesDueOnly = givenYear === null && dueYear === targetYear;
    if (!matchesGivenYear && !carriedForward && !matchesDueOnly) continue;

    let yearStatusLabel = 'Completed / Series';
    let yearBadgeClass = 'badge-neutral';
    if (v.giveDecision === 'skip') {
      yearStatusLabel = v.isOptional ? 'Optional · Not Giving' : 'Not Giving';
      yearBadgeClass = 'badge-neutral';
    } else if (isSuperseded) {
      yearStatusLabel = 'Renewed';
      yearBadgeClass = 'badge-neutral';
    } else if (dueYear !== null) {
      if (targetYear < currentYear) {
        if (dueYear > targetYear || (dueYear === targetYear && days !== null && days >= 0)) {
          yearStatusLabel = 'Active';
          yearBadgeClass = 'badge-ok';
        } else if (dueYear === targetYear) {
          yearStatusLabel = `Due in ${targetYear}`;
          yearBadgeClass = 'badge-warn';
        } else {
          yearStatusLabel = 'Expired';
          yearBadgeClass = 'badge-neutral';
        }
      } else if (days !== null && days >= 0) {
        yearStatusLabel = 'Active';
        yearBadgeClass = 'badge-ok';
      } else if (days !== null) {
        yearStatusLabel = `Overdue ${Math.abs(days)}d`;
        yearBadgeClass = 'badge-danger';
      }
    }

    results.push({
      ...v,
      _carriedForward: carriedForward,
      _givenYear: givenYear,
      _dueYear: dueYear,
      _daysLeft: days,
      _yearStatusLabel: yearStatusLabel,
      _yearBadgeClass: yearBadgeClass,
    });
  }

  return results.sort((a, b) => {
    const aAct = a._yearStatusLabel === 'Active';
    const bAct = b._yearStatusLabel === 'Active';
    if (aAct !== bAct) return aAct ? -1 : 1;
    return (b.dateGiven || b.nextDueDate || '').localeCompare(a.dateGiven || a.nextDueDate || '');
  });
}

/**
 * Normalize a pet's Daycare / Grooming prepaid pack counter (default: 10 paid + 1 free = 11 days).
 * @param {object} [pack]
 */
export function normalizeDaycarePack(pack = {}) {
  const paidDays = Math.max(1, Number.parseInt(pack?.paidDays ?? 10, 10) || 10);
  const bonusDays = Math.max(0, Number.parseInt(pack?.bonusDays ?? 1, 10) ?? 1);
  const totalDays = paidDays + bonusDays;
  const rawUsed =
    pack?.usedDays !== undefined && pack?.usedDays !== null
      ? Number.parseInt(pack.usedDays, 10)
      : Array.isArray(pack?.checkIns)
        ? pack.checkIns.length
        : 0;
  const usedDays = Math.min(totalDays, Math.max(0, Number.isNaN(rawUsed) ? 0 : rawUsed));
  const remainingDays = Math.max(0, totalDays - usedDays);
  const paidRemaining = Math.max(0, paidDays - usedDays);
  const bonusRemaining = Math.max(0, remainingDays - paidRemaining);
  const rawPrice = Number(pack?.packPrice ?? 0);
  const packPrice = !Number.isNaN(rawPrice) && rawPrice > 0 ? Number(rawPrice.toFixed(2)) : 0;
  const perDayRate = packPrice > 0 ? Number((packPrice / totalDays).toFixed(2)) : 0;

  return {
    facilityName: String(pack?.facilityName || '').trim(),
    paidDays,
    bonusDays,
    totalDays,
    usedDays,
    remainingDays,
    paidRemaining,
    bonusRemaining,
    packPrice,
    perDayRate,
    linkedExpenseId: String(pack?.linkedExpenseId || '').trim(),
    inBonusZone: bonusDays > 0 && remainingDays > 0 && remainingDays <= bonusDays,
    needsRenewal: remainingDays === 0,
    packsCompleted: Math.max(0, Number.parseInt(pack?.packsCompleted ?? 0, 10) || 0),
    packPurchasedDate: normalizeStorageDate(pack?.packPurchasedDate) || '',
    checkIns: Array.isArray(pack?.checkIns) ? pack.checkIns : [],
  };
}

/**
 * Automatically create, update, or remove the corresponding Finance ledger entry
 * when a Daycare & Grooming pack billing charge amount is saved.
 * @param {object} pet
 * @param {object} rawPack
 * @param {string} [baseISO]
 */
export function syncDaycarePackToExpenses(pet, rawPack, baseISO = todayISO()) {
  const pack = normalizeDaycarePack(rawPack);
  const existingExpenses = Array.isArray(pet?.expenses) ? pet.expenses : [];
  const nextPack = {
    facilityName: pack.facilityName,
    paidDays: pack.paidDays,
    bonusDays: pack.bonusDays,
    usedDays: pack.usedDays,
    packPrice: pack.packPrice,
    linkedExpenseId: pack.linkedExpenseId,
    packsCompleted: pack.packsCompleted,
    packPurchasedDate: pack.packPurchasedDate,
    checkIns: pack.checkIns,
  };

  if (pack.packPrice <= 0) {
    const filtered = pack.linkedExpenseId
      ? existingExpenses.filter((e) => e.id !== pack.linkedExpenseId)
      : existingExpenses;
    nextPack.linkedExpenseId = '';
    return { daycarePack: nextPack, expenses: filtered };
  }

  const vendor = pack.facilityName || 'Daycare & Grooming';
  const desc = `Daycare ${pack.paidDays}+${pack.bonusDays} Free Pack (${pack.totalDays} days total)`;
  const expDate = pack.packPurchasedDate || baseISO;
  const linkedIdx = pack.linkedExpenseId
    ? existingExpenses.findIndex((e) => e.id === pack.linkedExpenseId)
    : -1;

  if (linkedIdx >= 0) {
    const cur = existingExpenses[linkedIdx];
    const updated = {
      ...cur,
      date: expDate,
      category: 'Daycare & Grooming',
      vendor,
      description: desc,
      amount: pack.packPrice,
      sourceType: 'daycarePack',
    };
    const nextExpenses = [
      ...existingExpenses.slice(0, linkedIdx),
      updated,
      ...existingExpenses.slice(linkedIdx + 1),
    ];
    return { daycarePack: nextPack, expenses: nextExpenses };
  }

  const expId = pack.linkedExpenseId || uid('exp_dc');
  nextPack.linkedExpenseId = expId;
  const created = {
    id: expId,
    date: expDate,
    category: 'Daycare & Grooming',
    vendor,
    description: desc,
    amount: pack.packPrice,
    claimStatus: 'Not Claimed',
    reimbursedAmount: 0,
    sourceType: 'daycarePack',
  };
  return {
    daycarePack: nextPack,
    expenses: [...existingExpenses, created],
  };
}

/**
 * Collect distinct clinic/hospital names from vaccination entries that are not already
 * listed in the primary/saved Vet Directory cards.
 * @param {object} pet
 * @returns {string[]}
 */
export function getOtherVaccineClinics(pet) {
  const listed = new Set(
    (pet?.vets || [])
      .map((v) => String(v.clinic || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const seen = new Set();
  const others = [];
  for (const vax of pet?.vaccines || []) {
    const clinic = String(vax.vetClinic || '').trim();
    if (!clinic) continue;
    const key = clinic.toLowerCase();
    if (listed.has(key) || seen.has(key)) continue;
    seen.add(key);
    others.push(clinic);
  }
  return others;
}

/**
 * Add whole calendar months to an ISO date string (YYYY/MM/DD or YYYY-MM-DD),
 * clamping days like 31 to the target month's last day, and return YYYY/MM/DD.
 * @param {string} iso
 * @param {number} months
 * @returns {string}
 */
export function addMonthsISO(iso, months) {
  const dt = parseISODate(iso);
  if (!dt || !Number.isFinite(Number(months))) return '';
  const offset = Math.trunc(Number(months));
  const rawMonth = dt.getMonth() + offset;
  const targetYear = dt.getFullYear() + Math.floor(rawMonth / 12);
  const targetMonth = ((rawMonth % 12) + 12) % 12;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(dt.getDate(), lastDay);
  return todayISO(new Date(targetYear, targetMonth, clampedDay));
}

/**
 * Determine whether a repetitive preventative/medication is within its -3 day
 * administration window (3 days or fewer before due date, or already overdue).
 * @param {object} item
 * @param {string} [baseISO]
 * @param {number} [leadDays]
 */
export function isPreventativeDueWindow(item, baseISO = todayISO(), leadDays = 3) {
  const freq = String(item?.frequency || '').toLowerCase();
  if (!item?.nextDueDate || freq.includes('one-time')) {
    return { active: false, days: null, isRecurring: false };
  }
  const days = daysUntil(item.nextDueDate, baseISO);
  if (days === null) return { active: false, days: null, isRecurring: true };
  return { active: days <= leadDays, days, isRecurring: true };
}

/**
 * Compute the next due date (YYYY/MM/DD) from a given date based on frequency.
 * @param {string} frequency
 * @param {string} [givenISO]
 */
export function computeNextDueFromFrequency(frequency, givenISO = todayISO()) {
  const freq = String(frequency || 'Monthly').toLowerCase();
  if (freq.includes('one-time')) return '';
  if (freq.includes('week')) {
    return addDaysISO(givenISO, freq.includes('2') || freq.includes('bi') ? 14 : 7);
  }
  if (freq.includes('2 month')) return addMonthsISO(givenISO, 2);
  if (freq.includes('3 month')) return addMonthsISO(givenISO, 3);
  if (freq.includes('6 month')) return addMonthsISO(givenISO, 6);
  if (freq.includes('annual') || freq.includes('year')) return addMonthsISO(givenISO, 12);
  return addMonthsISO(givenISO, 1);
}

/**
 * Mark a repetitive preventative/medication as given on `givenISO` without
 * re-entering medicine details, automatically advancing `nextDueDate`.
 * @param {object} item
 * @param {string} [givenISO]
 */
export function markPreventativeGiven(item, givenISO = todayISO()) {
  const nextDue = computeNextDueFromFrequency(item?.frequency || 'Monthly', givenISO);
  return {
    ...item,
    lastGivenDate: givenISO,
    nextDueDate: nextDue,
  };
}

function expenseDedupeKey(expense) {
  const dateKey = normalizeStorageDate(expense?.date);
  const cat = String(expense?.category || '').trim().toLowerCase();
  const vendor = String(expense?.vendor || '').trim().toLowerCase();
  const amount = Number(expense?.amount || 0).toFixed(2);
  return `${dateKey}|${cat}|${vendor}|${amount}`;
}

/**
 * Generate recurring monthly expense entries starting at `baseExpense.date`.
 * `totalMonths` = total entries starting from `baseExpense.date` (e.g. 11 creates base + 10 more).
 * Skips any month that already exists in `existingExpenses` with the same date, category, vendor, and amount.
 * @param {object} baseExpense
 * @param {number} totalMonths
 * @param {object[]} [existingExpenses]
 * @returns {{ created: object[], skippedCount: number }}
 */
export function buildRecurringMonthlyExpenses(baseExpense, totalMonths, existingExpenses = []) {
  const count = Math.max(1, Math.min(60, Math.trunc(Number(totalMonths) || 1)));
  const startISO = normalizeStorageDate(baseExpense?.date);
  if (!startISO) return { created: [], skippedCount: 0 };

  const existingKeys = new Set((existingExpenses || []).map(expenseDedupeKey));
  const created = [];
  let skippedCount = 0;

  for (let i = 0; i < count; i += 1) {
    const date = i === 0 ? startISO : addMonthsISO(startISO, i);
    const entry = {
      ...baseExpense,
      id: i === 0 && baseExpense.id ? baseExpense.id : uid('exp'),
      date,
    };
    const key = expenseDedupeKey(entry);
    if (existingKeys.has(key)) {
      skippedCount += 1;
      continue;
    }
    existingKeys.add(key);
    created.push(entry);
  }

  return { created, skippedCount };
}

const BACKUP_ARRAY_FIELDS = [
  'owners',
  'allergies',
  'conditions',
  'vaccines',
  'preventatives',
  'medications',
  'vets',
  'visits',
  'expenses',
  'boardingFacilities',
  'boardingStays',
  'titerTests',
  'travelPlans',
  'documents',
];

function sanitizePhotoUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('data:image/') || s.startsWith('./') || s.startsWith('assets/')) {
    return s;
  }
  return '';
}

function stripDangerousKeys(value) {
  if (Array.isArray(value)) return value.map(stripDangerousKeys);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype' || k === '_driveFileId') {
      continue;
    }
    out[k] = stripDangerousKeys(v);
  }
  return out;
}

/**
 * Validate and normalize a Miles & Poppy JSON backup payload before restore.
 * Accepts either a raw JSON string or a parsed object.
 * @param {string | object} rawInput
 */
export function parseAndValidateBackup(rawInput) {
  let parsed = rawInput;
  if (typeof rawInput === 'string') {
    if (!rawInput.trim()) {
      throw new Error('The selected JSON file is empty.');
    }
    if (rawInput.length > 25 * 1024 * 1024) {
      throw new Error('Backup file is too large (max 25 MB).');
    }
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      throw new Error('Invalid JSON file. Please choose a backup downloaded from Miles & Poppy.');
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid backup format: expected a Miles & Poppy JSON backup object.');
  }

  if (!Array.isArray(parsed.pets) || parsed.pets.length === 0) {
    throw new Error('Backup file contains no pet profiles (`pets` array is missing or empty).');
  }

  const cleanRoot = stripDangerousKeys(parsed);
  const pets = cleanRoot.pets.map((rawPet, idx) => {
    if (!rawPet || typeof rawPet !== 'object' || Array.isArray(rawPet)) {
      throw new Error(`Invalid pet entry at position ${idx + 1}.`);
    }
    const name = String(rawPet.name || '').trim();
    if (!name) {
      throw new Error(`Pet entry #${idx + 1} is missing a name.`);
    }

    const normalized = {
      ...rawPet,
      id: String(rawPet.id || '').trim() || uid('pet'),
      name,
      species: String(rawPet.species || 'Dog').trim() || 'Dog',
      photoUrl: sanitizePhotoUrl(rawPet.photoUrl),
      passport: rawPet.passport && typeof rawPet.passport === 'object' && !Array.isArray(rawPet.passport)
        ? rawPet.passport
        : {},
      careGuide: rawPet.careGuide && typeof rawPet.careGuide === 'object' && !Array.isArray(rawPet.careGuide)
        ? rawPet.careGuide
        : {},
    };

    for (const field of BACKUP_ARRAY_FIELDS) {
      normalized[field] = Array.isArray(rawPet[field]) ? rawPet[field] : [];
    }
    normalized.owners = normalized.owners.map((o) => String(o || '').trim()).filter(Boolean);
    return normalized;
  });

  const familyMembers = Array.isArray(cleanRoot.familyMembers)
    ? Array.from(new Set(cleanRoot.familyMembers.map((m) => String(m || '').trim()).filter(Boolean)))
    : [];

  const households = Array.isArray(cleanRoot.households)
    ? cleanRoot.households.filter((h) => h && typeof h === 'object')
    : [];

  const summary = {
    app: String(cleanRoot.app || 'Miles & Poppy'),
    exportedAt: cleanRoot.exportedAt ? String(cleanRoot.exportedAt) : '',
    petCount: pets.length,
    petNames: pets.map((p) => p.name),
    vaccineCount: pets.reduce((sum, p) => sum + p.vaccines.length, 0),
    preventativeCount: pets.reduce((sum, p) => sum + p.preventatives.length, 0),
    visitCount: pets.reduce((sum, p) => sum + p.visits.length, 0),
    expenseCount: pets.reduce((sum, p) => sum + p.expenses.length, 0),
  };

  return {
    app: summary.app,
    exportedAt: summary.exportedAt,
    familyMembers,
    households,
    pets,
    summary,
  };
}

/**
 * Determine whether a pet has an unconfirmed monthly insurance charge for the current month.
 * Infers monthlyAmount and provider from `pet.insurancePlan` or existing Pet Insurance expenses.
 * @param {object} pet
 * @param {string} [baseISO]
 */
export function getPendingInsurancePrompt(pet, baseISO = todayISO()) {
  if (!pet) return null;
  const plan = pet.insurancePlan || {};
  if (plan.enabled === false) return null;

  const ym = normalizeStorageDate(baseISO).slice(0, 7); // YYYY/MM
  if (!/^\d{4}\/\d{2}$/.test(ym)) return null;

  const skipped = Array.isArray(plan.skippedMonths) ? plan.skippedMonths : [];
  if (skipped.includes(ym)) return null;

  const expenses = Array.isArray(pet.expenses) ? pet.expenses : [];
  const insExpenses = expenses
    .filter((e) => {
      const cat = String(e.category || '').toLowerCase();
      const desc = String(e.description || '').toLowerCase();
      return cat.includes('insurance') || desc.includes('pet insurance');
    })
    .sort((a, b) => normalizeStorageDate(b.date).localeCompare(normalizeStorageDate(a.date)));

  const alreadyPaidThisMonth = insExpenses.some((e) =>
    normalizeStorageDate(e.date).startsWith(ym)
  );
  if (alreadyPaidThisMonth) return null;

  const monthlyAmount = Number(plan.monthlyAmount || insExpenses[0]?.amount || 0);
  if (!(monthlyAmount > 0)) return null;

  const provider =
    plan.provider ||
    pet.passport?.insuranceProvider ||
    insExpenses[0]?.vendor ||
    'Pet Insurance';
  const billingDay = Math.max(
    1,
    Math.min(28, Math.trunc(Number(plan.billingDay || insExpenses[0]?.date?.slice(8, 10) || 1)))
  );
  const dt = parseISODate(`${ym}/01`);
  const monthLabel = dt ? `${SHORT_MONTHS[dt.getMonth()]} ${dt.getFullYear()}` : ym;

  return {
    ym,
    monthLabel,
    provider,
    monthlyAmount,
    billingDay,
    suggestedDate: `${ym}/${String(billingDay).padStart(2, '0')}`,
  };
}



