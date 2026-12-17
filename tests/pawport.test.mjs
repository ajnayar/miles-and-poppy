import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addDaysISO,
  buildICS,
  buildPassportMRZ,
  collectReminders,
  computeTravelWindows,
  daysUntil,
  escapeHtml,
  evaluateBoardingReadiness,
  formatAge,
  formatDate,
  formatWeight,
  fromStoredLbs,
  getDueStatus,
  getEffectivePassportId,
  toStoredLbs,
} from '../js/utils.js';
import { createDemoData } from '../js/demo-data.js';

test('escapeHtml neutralizes XSS payloads', () => {
  const dirty = `<img src=x onerror="alert('xss')">&`;
  const clean = escapeHtml(dirty);
  assert.equal(clean, '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;');
});

test('timezone-safe date math and formatting', () => {
  assert.equal(daysUntil('2026-12-20', '2026-12-15'), 5);
  assert.equal(daysUntil('2026-12-10', '2026-12-15'), -5);
  assert.equal(addDaysISO('2026-12-15', 10), '2026-12-25');
  assert.equal(formatDate('2026-12-15', 'US'), '12/15/2026');
  assert.equal(formatDate('2026-12-15', 'EU'), '15/12/2026');
  assert.equal(formatDate('2026-12-15', 'ISO'), '2026-12-15');
  assert.equal(formatAge('2022-04-14', '2026-12-15'), '4 yrs, 8 mo');
});

test('unit conversions between lbs and kg round-trip cleanly', () => {
  const lbs = toStoredLbs(32, 'kg');
  assert.ok(lbs > 70 && lbs < 71);
  assert.equal(fromStoredLbs(lbs, 'kg'), 32);
  assert.equal(formatWeight(70.5, 'lbs'), '70.5 lbs');
  assert.equal(formatWeight(70.5, 'kg'), '32.0 kg');
});

test('due status badges classify overdue, soon, and current correctly', () => {
  assert.equal(getDueStatus('2026-12-10', '2026-12-15').code, 'overdue');
  assert.equal(getDueStatus('2026-12-20', '2026-12-15').code, 'soon');
  assert.equal(getDueStatus('2027-06-01', '2026-12-15').code, 'ok');
});

test('evaluateBoardingReadiness detects expired and valid kennel vaccines', () => {
  const demo = createDemoData();
  const barnaby = demo.pets.find((p) => p.id === 'pet_barnaby');
  const milo = demo.pets.find((p) => p.id === 'pet_milo');

  // Barnaby's Bordetella expires in +5 days -> checkout in +10 days should fail readiness!
  const checkBarnabyLate = evaluateBoardingReadiness(
    barnaby,
    ['Rabies', 'DHPP', 'Bordetella'],
    addDaysISO(new Date().toISOString().slice(0, 10), 10)
  );
  assert.equal(checkBarnabyLate.overall, 'fail');
  assert.equal(
    checkBarnabyLate.results.find((r) => r.required === 'Bordetella').status,
    'expired'
  );

  // Milo's Bordetella is overdue by 2 days -> should fail immediately
  const checkMilo = evaluateBoardingReadiness(milo, ['Rabies', 'DHPP', 'Bordetella']);
  assert.equal(checkMilo.overall, 'fail');
});

test('computeTravelWindows calculates 24-120h tapeworm window and 10-day cert window', () => {
  const win = computeTravelWindows(
    {
      departureDate: '2026-12-29',
      requiresTapeworm: true,
      healthCertIssuedDate: '2026-12-22',
    },
    '2026-12-15'
  );
  assert.equal(win.daysToDeparture, 14);
  assert.equal(win.tapewormEarliest, '2026-12-24');
  assert.equal(win.tapewormLatest, '2026-12-28');
  assert.equal(win.certEarliest, '2026-12-19');
  assert.equal(win.certExpiry, '2027-01-01');
});

test('collectReminders and buildICS generate valid multi-household RFC 5545 output', () => {
  const demo = createDemoData();
  const reminders = collectReminders(demo.pets);
  assert.ok(reminders.length >= 6);
  // Sorted ascending by days until due
  for (let i = 1; i < reminders.length; i++) {
    assert.ok((reminders[i - 1].days ?? 9999) <= (reminders[i].days ?? 9999));
  }

  const ics = buildICS(reminders.slice(0, 2));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('BEGIN:VEVENT'));
  assert.ok(ics.includes('BEGIN:VALARM'));
  assert.ok(ics.endsWith('END:VCALENDAR'));
});

test('buildPassportMRZ generates two 44-character uppercase passport lines', () => {
  const demo = createDemoData();
  const mrz = buildPassportMRZ(demo.pets[0]);
  assert.equal(mrz.line1.length, 44);
  assert.equal(mrz.line2.length, 44);
  assert.ok(mrz.line1.startsWith('P<USABARNABY'));
});

test('getEffectivePassportId auto-generates clean ID when blank and preserves official number when provided', () => {
  const autoId = getEffectivePassportId({
    id: 'pet_miles',
    name: 'Miles',
    dob: '2023-05-10',
    passport: { passportNumber: '', microchipNumber: '985112014839201' },
  });
  assert.equal(autoId, 'MP-MILES-2023-9201');

  const explicit = getEffectivePassportId({
    id: 'pet_miles',
    name: 'Miles',
    passport: { passportNumber: 'EU-992104' },
  });
  assert.equal(explicit, 'EU-992104');
});
