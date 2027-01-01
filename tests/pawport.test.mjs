import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addDaysISO,
  addMonthsISO,
  buildICS,
  buildPassportMRZ,
  buildRecurringMonthlyExpenses,
  collectReminders,
  computeNextDueFromFrequency,
  computeTravelWindows,
  daysUntil,
  escapeHtml,
  evaluateBoardingReadiness,
  formatAge,
  formatDate,
  formatDateDash,
  formatMicrochip,
  formatWeight,
  fromStoredLbs,
  getDueStatus,
  getEffectivePassportId,
  getEffectiveVaccineStatus,
  getHealthYearTabs,
  getLatestRabiesVaxNumber,
  getOtherVaccineClinics,
  getPendingInsurancePrompt,
  getSummaryVaccines,
  getVaccinesForYearBucket,
  isPreventativeDueWindow,
  markPreventativeGiven,
  normalizeDaycarePack,
  normalizeStorageDate,
  parseAndValidateBackup,
  parseISODate,
  splitVaccinesActiveAndCompleted,
  syncDaycarePackToExpenses,
  toStoredLbs,
} from '../js/utils.js';
import { getPreventativesForSpecies, getVaccinesForSpecies } from '../js/catalog.js';
import { createDemoData } from '../js/demo-data.js';
import { generateQRSvg } from '../js/qr.js';
import { resolveViewerPetPreference, restoreFromJsonBackup, sortPetsForViewer, store } from '../js/store.js';
import { TOUR_STEPS } from '../js/tour.js';

test('escapeHtml neutralizes XSS payloads', () => {
  const dirty = `<img src=x onerror="alert('xss')">&`;
  const clean = escapeHtml(dirty);
  assert.equal(clean, '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;');
});

test('timezone-safe date math, yyyy/mm/dd ISO storage, and dd mmm yy display', () => {
  assert.equal(daysUntil('2026/12/20', '2026/12/15'), 5);
  assert.equal(daysUntil('2026-12-10', '2026/12/15'), -5);
  assert.equal(addDaysISO('2026/12/15', 10), '2026/12/25');
  assert.equal(normalizeStorageDate('2026-12-21'), '2026/12/21');
  assert.equal(parseISODate('2026/02/31'), null); // rejects impossible calendar dates
  assert.equal(formatDate('2026/12/21'), '21 Dec 26');
  assert.equal(formatDate('2026/12/21', 'DMY_MMM'), '21 Dec 26');
  assert.equal(formatDate('2026/12/21', 'US'), '12/21/2026');
  assert.equal(formatDate('2026/12/21', 'EU'), '21/12/2026');
  assert.equal(formatDate('2026/12/21', 'ISO'), '2026/12/21');
  assert.equal(formatAge('2022/04/14', '2026/12/15'), '4 yrs, 8 mo');
});

test('unit conversions between lbs and kg round-trip cleanly', () => {
  const lbs = toStoredLbs(32, 'kg');
  assert.ok(lbs > 70 && lbs < 71);
  assert.equal(fromStoredLbs(lbs, 'kg'), 32);
  assert.equal(formatWeight(70.5, 'lbs'), '70.5 lbs');
  assert.equal(formatWeight(70.5, 'kg'), '32.0 kg');
});

test('due status badges classify overdue, soon (<=5d), current, and optional blank due dates', () => {
  assert.equal(getDueStatus('2026/12/10', '2026/12/15').code, 'overdue');
  assert.equal(getDueStatus('2026/12/20', '2026/12/15').code, 'soon');
  assert.equal(getDueStatus('2026/12/21', '2026/12/15').code, 'ok');
  assert.equal(getDueStatus('2027/06/01', '2026/12/15').code, 'ok');
  assert.equal(getDueStatus('', '2026/12/15').code, 'none');
  assert.equal(getDueStatus('', '2026/12/15').label, 'Completed / N/A');
});

test('species-filtered vaccine and preventative catalogs separate Dog and Cat options cleanly', () => {
  const dogVax = getVaccinesForSpecies('Dog').map((v) => v.name);
  const catVax = getVaccinesForSpecies('Cat').map((v) => v.name);
  assert.ok(dogVax.some((n) => n.includes('DAPP / DHPP')));
  assert.ok(dogVax.some((n) => n.includes('DHLPPC')));
  assert.ok(!dogVax.some((n) => n.includes('FVRCP')));
  assert.ok(catVax.some((n) => n.includes('FVRCP')));
  assert.ok(catVax.some((n) => n.includes('FeLV')));
  assert.ok(!catVax.some((n) => n.includes('DAPP')));

  const dogPrev = getPreventativesForSpecies('Dog').map((p) => p.name);
  const catPrev = getPreventativesForSpecies('Cat').map((p) => p.name);
  assert.ok(dogPrev.some((n) => n.includes('Simparica Trio')));
  assert.ok(dogPrev.some((n) => n.includes('Quad Dewormer')));
  assert.ok(catPrev.some((n) => n.includes('Revolution Plus')));
});

test('evaluateBoardingReadiness detects expired and valid kennel vaccines', () => {
  const demo = createDemoData();
  const barnaby = demo.pets.find((p) => p.id === 'pet_barnaby');
  const milo = demo.pets.find((p) => p.id === 'pet_milo');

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

  const checkMilo = evaluateBoardingReadiness(milo, ['Rabies', 'DHPP', 'Bordetella']);
  assert.equal(checkMilo.overall, 'fail');
});

test('computeTravelWindows calculates 24-120h tapeworm window and 10-day cert window', () => {
  const win = computeTravelWindows(
    {
      departureDate: '2026/12/29',
      requiresTapeworm: true,
      healthCertIssuedDate: '2026/12/22',
    },
    '2026/12/15'
  );
  assert.equal(win.daysToDeparture, 14);
  assert.equal(win.tapewormEarliest, '2026/12/24');
  assert.equal(win.tapewormLatest, '2026/12/28');
  assert.equal(win.certEarliest, '2026/12/19');
  assert.equal(win.certExpiry, '2027/01/01');
});

test('collectReminders skips blank optional Next Due Dates and buildICS handles yyyy/mm/dd', () => {
  const demo = createDemoData();
  const barnaby = demo.pets[0];
  barnaby.vaccines.push({
    id: 'vac_puppy_1',
    name: 'DAPP / DHPP (5-Way)',
    doseStage: 'Puppy / Kitten 1st Dose',
    dateGiven: '2026/05/01',
    nextDueDate: '',
  });
  const reminders = collectReminders(demo.pets, undefined, Infinity);
  assert.ok(!reminders.some((r) => r.id.includes('vac_puppy_1')));
  assert.ok(reminders.length >= 6);

  const ics = buildICS(reminders.slice(0, 2));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('BEGIN:VEVENT'));
  assert.ok(ics.includes('BEGIN:VALARM'));
  assert.ok(ics.endsWith('END:VCALENDAR'));
});

test('buildPassportMRZ and getEffectivePassportId work cleanly', () => {
  const demo = createDemoData();
  const mrz = buildPassportMRZ(demo.pets[0]);
  assert.equal(mrz.line1.length, 44);
  assert.equal(mrz.line2.length, 44);
  assert.ok(mrz.line1.startsWith('P<USABARNABY'));

  const autoId = getEffectivePassportId({
    id: 'pet_miles',
    name: 'Miles',
    dob: '2023/05/10',
    passport: { passportNumber: '', microchipNumber: '985112014839201' },
  });
  assert.equal(autoId, 'MP-MILES-2023-9201');
});

test('formatDateDash formats ISO dates as dd mmm yy', () => {
  assert.equal(formatDateDash('2026/01/05'), '05 Jan 26');
  assert.equal(formatDateDash('2027-11-22'), '22 Nov 27');
  assert.equal(formatDateDash(''), '—');
});

test('viewer preference defaults Miles for Meg/Ajay and Poppy for Priya/Binoy/Zoya', () => {
  const pets = [
    { id: 'pet_miles', name: 'Miles', featuredOrder: 1, owners: ['Ajay', 'Meg'] },
    { id: 'pet_poppy', name: 'Poppy', featuredOrder: 2, owners: ['Priya', 'Binoy', 'Zoya'] },
  ];
  assert.equal(resolveViewerPetPreference({ email: 'ajnayar@gmail.com' }), 'miles');
  assert.equal(resolveViewerPetPreference(null, 'Meg'), 'miles');
  assert.equal(resolveViewerPetPreference(null, 'Priya'), 'poppy');
  assert.equal(resolveViewerPetPreference(null, 'Binoy'), 'poppy');
  assert.equal(resolveViewerPetPreference(null, 'Zoya'), 'poppy');

  const forMeg = sortPetsForViewer(pets, null, [], 'Meg');
  assert.equal(forMeg[0].name, 'Miles');

  const forZoya = sortPetsForViewer(pets, null, [], 'Zoya');
  assert.equal(forZoya[0].name, 'Poppy');
  assert.equal(forZoya[1].name, 'Miles');
});

test('getSummaryVaccines prioritizes latest active core shots and getOtherVaccineClinics derives additional hospitals', () => {
  const pet = {
    vets: [{ id: 'v1', role: 'Primary Vet', clinic: 'Oakridge Animal Hospital' }],
    vaccines: [
      {
        id: 'vac_1',
        name: 'Rabies (1-Year)',
        dateGiven: '2024/05/01',
        nextDueDate: '2025/05/01',
        vetClinic: 'Happy Tails Rescue',
      },
      {
        id: 'vac_2',
        name: 'Rabies (3-Year)',
        dateGiven: '2025/05/01',
        nextDueDate: '2028/05/01',
        vetClinic: 'Oakridge Animal Hospital',
      },
      {
        id: 'vac_3',
        name: 'Bordetella (Oral)',
        dateGiven: '2026/02/01',
        nextDueDate: '2027/02/01',
        vetClinic: 'City Pet urgent Care',
      },
    ],
  };

  const summary = getSummaryVaccines(pet);
  assert.equal(summary.length, 2);
  const rabies = summary.find((v) => v._family === 'rabies');
  assert.equal(rabies.id, 'vac_2');

  const others = getOtherVaccineClinics(pet);
  assert.deepEqual(others, ['Happy Tails Rescue', 'City Pet urgent Care']);
});

test('getHealthYearTabs and getVaccinesForYearBucket segregate by year and carry multi-year active vaccines forward', () => {
  const baseISO = '2026/12/21';
  const tabs = getHealthYearTabs(baseISO);
  assert.deepEqual(
    tabs.map((t) => t.label),
    ['2026', '2025', '2024', '> 3 years']
  );

  const pet = {
    vaccines: [
      {
        id: 'vac_2024_multi',
        name: 'Rabies (3-Year)',
        dateGiven: '2024/05/10',
        nextDueDate: '2027/05/10',
      },
      {
        id: 'vac_2022_old',
        name: 'Puppy DHPP',
        dateGiven: '2022/08/15',
        nextDueDate: '',
      },
      {
        id: 'vac_2026_new',
        name: 'Bordetella',
        dateGiven: '2026/11/01',
        nextDueDate: '2027/11/01',
      },
    ],
  };

  const in2026 = getVaccinesForYearBucket(pet, 2026, baseISO);
  assert.equal(in2026.length, 2);
  const rabies2026 = in2026.find((v) => v.id === 'vac_2024_multi');
  assert.equal(rabies2026._yearStatusLabel, 'Active');
  assert.equal(rabies2026._carriedForward, true);

  const in2025 = getVaccinesForYearBucket(pet, 2025, baseISO);
  assert.equal(in2025.length, 1);
  assert.equal(in2025[0].id, 'vac_2024_multi');
  assert.equal(in2025[0]._yearStatusLabel, 'Active');
  assert.equal(in2025[0]._carriedForward, true);

  const in2024 = getVaccinesForYearBucket(pet, 2024, baseISO);
  assert.equal(in2024.length, 1);
  assert.equal(in2024[0]._yearStatusLabel, 'Active');
  assert.equal(in2024[0]._carriedForward, false);

  const inOlder = getVaccinesForYearBucket(pet, 'older', baseISO);
  assert.equal(inOlder.length, 1);
  assert.equal(inOlder[0].id, 'vac_2022_old');
});

test('normalizeDaycarePack computes 10+1 free pack logged vs remaining counts cleanly', () => {
  const empty = normalizeDaycarePack({});
  assert.equal(empty.paidDays, 10);
  assert.equal(empty.bonusDays, 1);
  assert.equal(empty.totalDays, 11);
  assert.equal(empty.usedDays, 0);
  assert.equal(empty.remainingDays, 11);

  const mid = normalizeDaycarePack({ paidDays: 10, bonusDays: 1, usedDays: 4 });
  assert.equal(mid.usedDays, 4);
  assert.equal(mid.remainingDays, 7);
  assert.equal(mid.paidRemaining, 6);
  assert.equal(mid.bonusRemaining, 1);
  assert.equal(mid.inBonusZone, false);

  const bonusDay = normalizeDaycarePack({ paidDays: 10, bonusDays: 1, usedDays: 10 });
  assert.equal(bonusDay.remainingDays, 1);
  assert.equal(bonusDay.paidRemaining, 0);
  assert.equal(bonusDay.bonusRemaining, 1);
  assert.equal(bonusDay.inBonusZone, true);
  assert.equal(bonusDay.needsRenewal, false);

  const done = normalizeDaycarePack({ paidDays: 10, bonusDays: 1, usedDays: 11 });
  assert.equal(done.remainingDays, 0);
  assert.equal(done.needsRenewal, true);
});

test('generateQRSvg produces valid self-contained SVG QR markup for app share URLs', () => {
  const svg = generateQRSvg('https://ajnayar.github.io/miles-and-poppy/');
  assert.ok(svg.startsWith('<svg viewBox="0 0 '));
  assert.ok(svg.includes('<path d="M'));
  assert.ok(svg.endsWith('</svg>'));
});

test('TOUR_STEPS covers all primary views and app features', () => {
  assert.equal(TOUR_STEPS.length, 7);
  const views = new Set(TOUR_STEPS.map((s) => s.view));
  for (const v of ['overview', 'health', 'boarding', 'reminders', 'passport', 'settings']) {
    assert.ok(views.has(v), `Expected Spotlight Tour to cover view "${v}"`);
  }
});

test('syncDaycarePackToExpenses automatically creates, updates, and preserves Finance ledger entries', () => {
  const pet = { id: 'p1', expenses: [{ id: 'exp_existing', category: 'Veterinary', amount: 120 }] };

  // 1. Entering a pack price creates a linked Finance bill
  const first = syncDaycarePackToExpenses(
    pet,
    { facilityName: 'Paws & Suds', paidDays: 10, bonusDays: 1, usedDays: 2, packPrice: 440, packPurchasedDate: '2026/12/01' },
    '2026/12/21'
  );
  assert.equal(first.expenses.length, 2);
  assert.ok(first.daycarePack.linkedExpenseId);
  const createdBill = first.expenses.find((e) => e.id === first.daycarePack.linkedExpenseId);
  assert.equal(createdBill.amount, 440);
  assert.equal(createdBill.category, 'Daycare & Grooming');
  assert.equal(normalizeDaycarePack(first.daycarePack).perDayRate, 40);

  // 2. Updating the pack price updates the same linked bill without duplicates
  const updated = syncDaycarePackToExpenses(
    { ...pet, expenses: first.expenses },
    { ...first.daycarePack, packPrice: 495 },
    '2026/12/21'
  );
  assert.equal(updated.expenses.length, 2);
  const updatedBill = updated.expenses.find((e) => e.id === updated.daycarePack.linkedExpenseId);
  assert.equal(updatedBill.amount, 495);

  // 3. Starting a new pack with linkedExpenseId cleared creates a second bill while preserving history
  const renewed = syncDaycarePackToExpenses(
    { ...pet, expenses: updated.expenses },
    { ...updated.daycarePack, usedDays: 0, linkedExpenseId: '', packPurchasedDate: '2026/12/21' },
    '2026/12/21'
  );
  assert.equal(renewed.expenses.length, 3);
});

test('addMonthsISO handles year rollovers and clamps shorter months safely', () => {
  assert.equal(addMonthsISO('2025/12/02', 1), '2026/01/02');
  assert.equal(addMonthsISO('2025/12/02', 11), '2026/11/02');
  assert.equal(addMonthsISO('2026/01/31', 1), '2026/02/28');
  assert.equal(addMonthsISO('2024/01/31', 1), '2024/02/29');
});

test('buildRecurringMonthlyExpenses generates 11 monthly 2026 premiums and skips duplicates', () => {
  const dec2025 = {
    id: 'exp_dec',
    date: '2025/12/02',
    category: 'Insurance Premium',
    vendor: 'Spot',
    description: 'Pet Insurance',
    amount: 60.91,
    claimStatus: 'Not Claimed',
    reimbursedAmount: 0,
  };

  const janStart = {
    ...dec2025,
    id: '',
    date: addMonthsISO(dec2025.date, 1),
  };

  const firstRun = buildRecurringMonthlyExpenses(janStart, 11, [dec2025]);
  assert.equal(firstRun.created.length, 11);
  assert.equal(firstRun.skippedCount, 0);
  assert.equal(firstRun.created[0].date, '2026/01/02');
  assert.equal(firstRun.created[10].date, '2026/11/02');
  assert.ok(firstRun.created.every((e) => e.amount === 60.91 && e.vendor === 'Spot'));
  assert.equal(new Set(firstRun.created.map((e) => e.id)).size, 11);

  // Repeating again skips all 11 existing months without creating duplicates
  const duplicateRun = buildRecurringMonthlyExpenses(janStart, 11, [dec2025, ...firstRun.created]);
  assert.equal(duplicateRun.created.length, 0);
  assert.equal(duplicateRun.skippedCount, 11);
});

test('parseAndValidateBackup validates payloads, strips unsafe keys, and sanitizes photo URLs', () => {
  const raw = JSON.stringify({
    app: 'Miles & Poppy',
    exportedAt: '2026-12-22T12:00:00.000Z',
    familyMembers: ['AJ', 'Meg', 'AJ'],
    pets: [
      {
        id: 'pet_miles',
        name: 'Miles',
        species: 'Dog',
        photoUrl: 'javascript:alert(1)',
        _driveFileId: 'stale-id-should-strip',
        vaccines: [{ id: 'v1', name: 'Rabies', dateGiven: '2026/01/01' }],
        preventatives: [{ id: 'p1', name: 'Simparica Trio' }],
      },
      {
        id: 'pet_poppy',
        name: 'Poppy',
        photoUrl: 'data:image/jpeg;base64,AAAA',
        visits: [{ id: 'vis1', date: '2026/05/01' }],
      },
    ],
  });

  const parsed = parseAndValidateBackup(raw);
  assert.equal(parsed.summary.petCount, 2);
  assert.deepEqual(parsed.summary.petNames, ['Miles', 'Poppy']);
  assert.equal(parsed.summary.vaccineCount, 1);
  assert.equal(parsed.summary.preventativeCount, 1);
  assert.equal(parsed.summary.visitCount, 1);
  assert.deepEqual(parsed.familyMembers, ['AJ', 'Meg']);
  assert.equal(parsed.pets[0].photoUrl, '');
  assert.equal(parsed.pets[0]._driveFileId, undefined);
  assert.equal(parsed.pets[1].photoUrl, 'data:image/jpeg;base64,AAAA');
  assert.ok(Array.isArray(parsed.pets[0].expenses));

  assert.throws(() => parseAndValidateBackup('not json'), /Invalid JSON/);
  assert.throws(() => parseAndValidateBackup('{}'), /no pet profiles/i);
  assert.throws(() => parseAndValidateBackup(JSON.stringify({ pets: [{ id: 'x' }] })), /missing a name/i);
});

test('restoreFromJsonBackup supports safe Merge, Replace, and enforces read-only household protection', async () => {
  const prevState = {
    mode: store.mode,
    households: store.households,
    pets: store.pets,
    familyMembers: store.familyMembers,
    activePetId: store.activePetId,
  };

  try {
    store.mode = 'demo';
    store.households = [
      { id: 'hh_edit', name: 'Our Household', canEdit: true },
      { id: 'hh_ro', name: 'ReadOnly Household', canEdit: false },
    ];
    store.familyMembers = ['AJ'];
    store.pets = [
      { id: 'pet_miles', householdId: 'hh_edit', householdName: 'Our Household', name: 'Miles', vaccines: [] },
      { id: 'pet_extra', householdId: 'hh_edit', householdName: 'Our Household', name: 'Buddy', vaccines: [] },
      { id: 'pet_ro', householdId: 'hh_ro', householdName: 'ReadOnly Household', name: 'Shadow', vaccines: [] },
    ];
    store.activePetId = 'pet_miles';

    const backup = parseAndValidateBackup({
      familyMembers: ['AJ', 'Meg'],
      pets: [
        { id: 'pet_miles', householdId: 'hh_edit', name: 'Miles', breed: 'Golden Mix', vaccines: [{ id: 'v1', name: 'Rabies' }] },
        { id: 'pet_poppy', householdId: 'hh_edit', name: 'Poppy', species: 'Dog', vaccines: [] },
        { id: 'pet_ro', householdId: 'hh_ro', name: 'Shadow', breed: 'Attempted Override' },
      ],
    });

    // 1. Merge mode: updates Miles, adds Poppy, keeps Buddy untouched, skips read-only Shadow
    const mergeRes = await restoreFromJsonBackup(backup, { mode: 'merge' });
    assert.equal(mergeRes.updatedCount, 1);
    assert.equal(mergeRes.addedCount, 1);
    assert.equal(mergeRes.skippedReadOnlyCount, 1);
    assert.equal(store.pets.length, 4);
    assert.equal(store.pets.find((p) => p.id === 'pet_miles')?.breed, 'Golden Mix');
    assert.ok(store.pets.find((p) => p.id === 'pet_extra'));
    assert.equal(store.pets.find((p) => p.id === 'pet_ro')?.breed, undefined);
    assert.ok(store.familyMembers.includes('Meg'));

    // 2. Replace mode: replaces editable pets (removes Buddy), still preserves read-only Shadow
    const replaceRes = await restoreFromJsonBackup(backup, { mode: 'replace' });
    assert.equal(replaceRes.restoredCount, 2);
    assert.equal(store.pets.length, 3);
    assert.equal(store.pets.find((p) => p.id === 'pet_extra'), undefined);
    assert.ok(store.pets.find((p) => p.id === 'pet_ro'));

    // 3. Viewer-only user cannot restore
    store.households = [{ id: 'hh_ro', name: 'ReadOnly Household', canEdit: false }];
    await assert.rejects(() => restoreFromJsonBackup(backup, { mode: 'merge' }), /Read-only access/);
  } finally {
    Object.assign(store, prevState);
  }
});

test('getPendingInsurancePrompt detects unpaid current month and respects paid or skipped months', () => {
  const pet = {
    id: 'p_miles',
    passport: { insuranceProvider: 'Spot Pet Insurance' },
    expenses: [
      { id: 'e1', date: '2026/11/02', category: 'Pet Insurance', vendor: 'Spot', amount: 60.91 },
    ],
  };

  // Unpaid in Dec 2026 -> returns prompt
  const prompt = getPendingInsurancePrompt(pet, '2026/12/23');
  assert.ok(prompt);
  assert.equal(prompt.ym, '2026/12');
  assert.equal(prompt.monthlyAmount, 60.91);
  assert.equal(prompt.suggestedDate, '2026/12/02');

  // Already paid in Dec 2026 -> null
  const paidPet = {
    ...pet,
    expenses: [...pet.expenses, { id: 'e2', date: '2026/12/02', category: 'Pet Insurance', vendor: 'Spot', amount: 60.91 }],
  };
  assert.equal(getPendingInsurancePrompt(paidPet, '2026/12/23'), null);

  // Skipped in Dec 2026 -> null
  const skippedPet = {
    ...pet,
    insurancePlan: { skippedMonths: ['2026/12'] },
  };
  assert.equal(getPendingInsurancePrompt(skippedPet, '2026/12/23'), null);
});

test('collectReminders removes superseded earlier clinic reminders when a newer dose was given at another vet', () => {
  const pet = {
    id: 'p_miles',
    name: 'Miles',
    householdId: 'hh_ours',
    householdName: 'Our Household',
    vaccines: [
      { id: 'v_bm_rabies', name: 'Rabies (1-Year)', dateGiven: '2024/11/18', nextDueDate: '2025/11/18', vetClinic: 'Bryn Mawr Vet' },
      { id: 'v_rv_rabies', name: 'Rabies (3-Year)', dateGiven: '2025/11/20', nextDueDate: '2027/11/20', vetClinic: 'Radnor Vet' },
      { id: 'v_bm_dapp', name: 'DAPP K9 (1-Year)', dateGiven: '2024/11/18', nextDueDate: '2025/11/18', vetClinic: 'Bryn Mawr Vet' },
      { id: 'v_rv_dhpp', name: 'DHP-P Booster (2-Year)', dateGiven: '2025/11/20', nextDueDate: '2027/11/20', vetClinic: 'Radnor Vet' },
      { id: 'v_bm_bord', name: 'Bordetella Oral', dateGiven: '2025/03/28', nextDueDate: '2025/09/26', vetClinic: 'Bryn Mawr Vet' },
      { id: 'v_rv_bord', name: 'Bordetella I/N', dateGiven: '2026/08/20', nextDueDate: '2027/02/18', vetClinic: 'Radnor Vet' },
    ],
    visits: [
      { id: 'vis1', date: '2026/08/31', reason: 'Ear Exam', followUpDate: '2026/09/08', followUpReason: 'Recheck' },
      { id: 'vis2', date: '2026/09/08', reason: 'Recheck Exam' },
    ],
  };

  // Default 5-day window: no items due within 5 days (superseded overdue Bryn Mawr shots are removed)
  assert.equal(collectReminders([pet], '2026/12/23').length, 0);

  // Full horizon: only the 3 Radnor Vet shots remain (earlier Bryn Mawr shots & attended follow-up removed)
  const remsAll = collectReminders([pet], '2026/12/23', Infinity);
  assert.equal(remsAll.length, 3);
  assert.ok(remsAll.every((r) => r.days > 0));
  assert.ok(remsAll.every((r) => r.notes.includes('Radnor Vet')));
});

test('formatMicrochip breaks microchip numbers into readable groups of 3 or 4', () => {
  assert.equal(formatMicrochip('985112014839201'), '985 112 014 839 201');
  assert.equal(formatMicrochip('900 164-004281990'), '900 164 004 281 990');
  assert.equal(formatMicrochip('1234567890'), '1234 5678 90');
  assert.equal(formatMicrochip('12345678'), '1234 5678');
  assert.equal(formatMicrochip(''), '');
});

test('collectReminders and getSummaryVaccines suppress Optional Not Give vaccines from overdue alerts', () => {
  const pet = {
    id: 'p_miles',
    name: 'Miles',
    householdId: 'hh_ours',
    householdName: 'Our Household',
    vaccines: [
      { id: 'v_rabies', name: 'Rabies (3-Year)', dateGiven: '2025/11/20', nextDueDate: '2027/11/20' },
      { id: 'v_lepto', name: 'Leptospirosis (4-Way)', dateGiven: '2025/04/03', nextDueDate: '2026/04/03', isOptional: true, giveDecision: 'skip' },
      { id: 'v_flu', name: 'Canine Influenza', dateGiven: '2025/05/05', nextDueDate: '2026/05/05', isOptional: true, giveDecision: 'skip' },
    ],
  };

  assert.equal(collectReminders([pet], '2026/12/29').length, 0);
  const remsAll = collectReminders([pet], '2026/12/29', Infinity);
  assert.equal(remsAll.length, 1);
  assert.equal(remsAll[0].title, 'Rabies (3-Year) booster');

  const summary = getSummaryVaccines(pet, '2026/12/29');
  const skipped = summary.filter((v) => v._isSkipped);
  assert.equal(skipped.length, 2);
  assert.ok(skipped.every((v) => v._isOptional && !v._isActive));
});

test('collectReminders only returns events overdue or due within the next 5 days by default', () => {
  const pet = {
    id: 'p_miles',
    name: 'Miles',
    householdId: 'hh_ours',
    householdName: 'Our Household',
    preventatives: [
      { id: 'p_over', name: 'Overdue Med', frequency: 'Monthly', nextDueDate: '2026/12/30' },
      { id: 'p_in5', name: 'Simparica Trio', frequency: 'Monthly', nextDueDate: '2027/01/05' },
      { id: 'p_day6', name: 'Too Far Med', frequency: 'Monthly', nextDueDate: '2027/01/06' },
      { id: 'p_day40', name: 'Way Later Med', frequency: 'Monthly', nextDueDate: '2027/02/10' },
    ],
  };
  const rems = collectReminders([pet], '2026/12/31');
  assert.deepEqual(
    rems.map((r) => r.sourceId),
    ['p_over', 'p_in5']
  );
});

test('getEffectiveVaccineStatus and getVaccinesForYearBucket mark earlier Bordetella doses as Renewed when a newer dose is Active', () => {
  const pet = {
    id: 'p_miles',
    name: 'Miles',
    vaccines: [
      { id: 'v_bord_old1', name: 'Bordetella Oral', dateGiven: '2025/09/26', nextDueDate: '2026/03/26', vetClinic: 'Bryn Mawr Vet' },
      { id: 'v_bord_old2', name: 'Bordetella I/N', dateGiven: '2026/02/20', nextDueDate: '2026/08/25', vetClinic: 'Radnor Vet' },
      { id: 'v_bord_new', name: 'Bordetella (Kennel Cough) — Intranasal', dateGiven: '2026/08/20', nextDueDate: '2027/02/18', vetClinic: 'Radnor Vet' },
    ],
  };

  assert.equal(getEffectiveVaccineStatus(pet.vaccines[0], pet, '2026/12/29').label, 'Renewed');
  assert.equal(getEffectiveVaccineStatus(pet.vaccines[1], pet, '2026/12/29').label, 'Renewed');
  assert.equal(getEffectiveVaccineStatus(pet.vaccines[2], pet, '2026/12/29').code, 'ok');

  const y2026 = getVaccinesForYearBucket(pet, 2026, '2026/12/29');
  const oldIn2026 = y2026.filter((v) => v.id !== 'v_bord_new');
  assert.equal(oldIn2026.length, 2);
  assert.ok(oldIn2026.every((v) => v._yearStatusLabel === 'Renewed' && v._yearBadgeClass === 'badge-neutral'));
  assert.equal(y2026.find((v) => v.id === 'v_bord_new')?._yearStatusLabel, 'Active');
});

test('isPreventativeDueWindow activates -3 days from due date and markPreventativeGiven advances nextDueDate', () => {
  const simparica = {
    id: 'prev_1',
    name: 'Simparica Trio (Green 44–88 lbs)',
    frequency: 'Monthly',
    dosage: '1 chewable tablet',
    lastGivenDate: '2026/12/01',
    nextDueDate: '2027/01/01',
  };

  assert.equal(isPreventativeDueWindow(simparica, '2026/12/28').active, false);
  assert.equal(isPreventativeDueWindow(simparica, '2026/12/29').active, true);
  assert.equal(isPreventativeDueWindow(simparica, '2026/12/30').active, true);
  assert.equal(isPreventativeDueWindow(simparica, '2027/01/05').active, true);

  const updated = markPreventativeGiven(simparica, '2026/12/30');
  assert.equal(updated.name, simparica.name);
  assert.equal(updated.dosage, simparica.dosage);
  assert.equal(updated.lastGivenDate, '2026/12/30');
  assert.equal(updated.nextDueDate, '2027/01/30');

  assert.equal(computeNextDueFromFrequency('Every 3 Months', '2026/12/30'), '2027/03/30');
  assert.equal(computeNextDueFromFrequency('Weekly', '2026/12/30'), '2027/01/06');
  assert.equal(computeNextDueFromFrequency('One-Time / As Directed', '2026/12/30'), '');
});

test('splitVaccinesActiveAndCompleted separates Presently Active and Completed doses cleanly', () => {
  const pet = {
    id: 'p_miles',
    name: 'Miles',
    vaccines: [
      { id: 'v_bord_new', name: 'Bordetella (Kennel Cough) — Intranasal', dateGiven: '2026/08/20', nextDueDate: '2027/02/18' },
      { id: 'v_bord_old', name: 'Bordetella (Kennel Cough) — Intranasal', dateGiven: '2026/03/11', nextDueDate: '2026/09/09' },
      { id: 'v_rabies', name: 'Rabies (3-Year)', dateGiven: '2025/11/20', nextDueDate: '2027/11/20' },
      { id: 'v_puppy', name: 'DAPP 5-Way (DHPP)', dateGiven: '2024/10/05', nextDueDate: '' },
      { id: 'v_lepto', name: 'Leptospirosis (4-Way)', dateGiven: '2025/04/03', nextDueDate: '2026/04/03', isOptional: true, giveDecision: 'skip' },
    ],
  };

  const byDate = splitVaccinesActiveAndCompleted(pet, '2026/12/31', 'date');
  assert.deepEqual(
    byDate.active.map((v) => v.id),
    ['v_bord_new', 'v_rabies']
  );
  assert.deepEqual(
    byDate.completed.map((v) => v.id),
    ['v_bord_old', 'v_lepto', 'v_puppy']
  );
  assert.equal(byDate.completed[0]._completedLabel, 'Renewed');
  assert.equal(byDate.completed[1]._completedLabel, 'Optional · Not Giving');
  assert.equal(byDate.completed[2]._completedLabel, 'Completed');

  const byType = splitVaccinesActiveAndCompleted(pet, '2026/12/31', 'type');
  assert.deepEqual(
    byType.completed.map((v) => v.id),
    ['v_bord_old', 'v_puppy', 'v_lepto']
  );
});

test('getLatestRabiesVaxNumber returns latest Rabies tag number or falls back to lotNumber', () => {
  const miles = {
    vaccines: [
      { id: 'v1', name: 'Rabies (1-Year)', dateGiven: '2024/11/18', lotNumber: '717316', notes: 'Rabies Tag No. 352075; Dr. Righi' },
      { id: 'v2', name: 'Rabies (3-Year)', dateGiven: '2025/11/20', lotNumber: '18656', notes: 'Rabies Tag No. 41718; Lot Exp 01/16/27' },
    ],
  };
  assert.equal(getLatestRabiesVaxNumber(miles), '41718');

  const lotFallback = {
    vaccines: [
      { id: 'v3', name: 'Rabies (3-Year)', dateGiven: '2026/01/10', lotNumber: 'LOT-9981', notes: 'Given at annual visit' },
    ],
  };
  assert.equal(getLatestRabiesVaxNumber(lotFallback), 'LOT-9981');
  assert.equal(getLatestRabiesVaxNumber({ vaccines: [] }), '');
});








