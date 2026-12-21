/* ==========================================================================
   Species-Filtered Vaccination & Preventative Catalog (Dogs & Cats)
   Includes core, non-core, puppy/kitten series, dewormers & heartworm/flea meds
   ========================================================================== */

export const VACCINE_DOSE_STAGES = [
  '',
  'Puppy / Kitten 1st Dose',
  'Puppy / Kitten 2nd Dose',
  'Puppy / Kitten 3rd Dose',
  'Puppy / Kitten 4th Dose',
  '1-Year Booster',
  '3-Year Booster',
  'Annual Booster',
  '6-Month Booster',
  'Single / Completed Dose',
];

export const VACCINE_CATALOG = {
  Dog: [
    {
      name: 'Rabies (3-Year)',
      short: 'Rabies (3-Yr)',
      category: 'Core',
      brands: ['Zoetis — Defensor 3', 'Merck — Nobivac 3-Rabies', 'Boehringer — Imrab 3'],
    },
    {
      name: 'Rabies (1-Year)',
      short: 'Rabies (1-Yr)',
      category: 'Core',
      brands: ['Zoetis — Defensor 1', 'Merck — Nobivac 1-Rabies', 'Boehringer — Imrab 1'],
    },
    {
      name: 'DAPP / DHPP (5-Way: Distemper, Adeno-2, Parainfluenza, Parvo)',
      short: 'DAPP / DHPP 5-Way',
      category: 'Core',
      brands: [
        'Zoetis — CDV-CAV2-CPIV-CPV MLV (Vanguard Plus 5)',
        'Merck — Nobivac Canine 1-DAPPv',
        'Elanco — Duramune Max 5',
        'Boehringer — Recombitek C4',
      ],
    },
    {
      name: 'DHLPPC / DAPP+L (7-Way / 8-Way incl. Lepto & Corona)',
      short: 'DHLPPC / 7-Way',
      category: 'Core / Combo',
      brands: [
        'Zoetis — Vanguard Plus 5/CV-L',
        'Merck — Nobivac Canine 1-DAPPv+L4',
        'Elanco — Duramune Max 5-CvK/4L',
      ],
    },
    {
      name: 'Bordetella (Kennel Cough)',
      short: 'Bordetella',
      category: 'Non-Core / Boarding',
      brands: ['Zoetis — Vanguard B / Bronchi-Shield Oral', 'Merck — Nobivac Intra-Trac3', 'Boehringer — Recombitek Oral'],
    },
    {
      name: 'Leptospirosis (4-Way)',
      short: 'Leptospirosis',
      category: 'Core / Regional',
      brands: ['Zoetis — Vanguard L4', 'Merck — Nobivac Lepto4', 'Boehringer — Recombitek 4 Lepto'],
    },
    {
      name: 'Canine Influenza (H3N2 / H3N8 Bivalent)',
      short: 'Canine Influenza',
      category: 'Non-Core / Boarding',
      brands: ['Merck — Nobivac Canine Flu Bivalent', 'Zoetis — Vanguard CIV H3N2/H3N8'],
    },
    {
      name: 'Lyme Disease (Borrelia burgdorferi)',
      short: 'Lyme Disease',
      category: 'Non-Core / Regional',
      brands: ['Zoetis — Vanguard crLyme', 'Merck — Nobivac Lyme', 'Boehringer — Recombitek Lyme'],
    },
    {
      name: 'Canine Coronavirus (CCV)',
      short: 'Coronavirus (CCV)',
      category: 'Non-Core',
      brands: ['Zoetis — Vanguard Plus CV', 'Elanco — Duramune CvK'],
    },
    {
      name: 'Rattlesnake Vaccine (Crotalus atrox)',
      short: 'Rattlesnake',
      category: 'Regional',
      brands: ['Red Rock Biologics — Rattlesnake Toxoid'],
    },
  ],
  Cat: [
    {
      name: 'Rabies (1-Year PureVax)',
      short: 'Rabies (1-Yr)',
      category: 'Core',
      brands: ['Boehringer — PureVax Feline Rabies 1 Yr', 'Merck — Nobivac 1-Rabies'],
    },
    {
      name: 'Rabies (3-Year)',
      short: 'Rabies (3-Yr)',
      category: 'Core',
      brands: ['Boehringer — PureVax Feline Rabies 3 Yr', 'Boehringer — Imrab 3 TF'],
    },
    {
      name: 'FVRCP (3-Way: Rhinotracheitis, Calicivirus, Panleukopenia)',
      short: 'FVRCP (3-Way)',
      category: 'Core',
      brands: ['Zoetis — Felocell 3', 'Boehringer — PureVax Feline 3', 'Merck — Nobivac Feline 1-HCP'],
    },
    {
      name: 'FeLV (Feline Leukemia Virus)',
      short: 'FeLV (Leukemia)',
      category: 'Core (Kittens) / Outdoor',
      brands: ['Boehringer — PureVax Recombinant FeLV', 'Zoetis — Leukocell 2', 'Merck — Nobivac Feline 2-FeLV'],
    },
    {
      name: 'FVRCP + Chlamydia (4-Way)',
      short: 'FVRCP + Chlamydia',
      category: 'Non-Core',
      brands: ['Zoetis — Felocell 4', 'Boehringer — PureVax Feline 4'],
    },
    {
      name: 'Bordetella bronchiseptica (Feline)',
      short: 'Bordetella (Cat)',
      category: 'Non-Core / Boarding',
      brands: ['Merck — Nobivac Feline-Bb'],
    },
  ],
};

export const PREVENTATIVE_CATALOG = {
  Dog: [
    {
      name: 'Simparica Trio (Heartworm, Flea, Tick & Worms)',
      short: 'Simparica Trio',
      defaultFrequency: 'Monthly',
      defaultDosage: '1 chewable (by weight)',
    },
    {
      name: 'NexGard Plus (Heartworm, Flea, Tick & Worms)',
      short: 'NexGard Plus',
      defaultFrequency: 'Monthly',
      defaultDosage: '1 chewable',
    },
    {
      name: 'Heartgard Plus (Heartworm, Roundworm, Hookworm)',
      short: 'Heartgard Plus',
      defaultFrequency: 'Monthly',
      defaultDosage: '1 chew',
    },
    {
      name: 'Interceptor Plus (Heartworm & 4 Intestinal Worms)',
      short: 'Interceptor Plus',
      defaultFrequency: 'Monthly',
      defaultDosage: '1 chewable',
    },
    {
      name: 'Credelio Quattro (Heartworm, Flea, Tick & Tapeworm)',
      short: 'Credelio Quattro',
      defaultFrequency: 'Monthly',
      defaultDosage: '1 chewable',
    },
    {
      name: 'Bravecto (Flea & Tick — 12-Week)',
      short: 'Bravecto (12-Wk)',
      defaultFrequency: 'Every 3 Months',
      defaultDosage: '1 chew',
    },
    {
      name: 'NexGard (Flea & Tick)',
      short: 'NexGard',
      defaultFrequency: 'Monthly',
      defaultDosage: '1 chew',
    },
    {
      name: 'Frontline Plus / K9 Advantix II (Topical Flea & Tick)',
      short: 'Flea & Tick Topical',
      defaultFrequency: 'Monthly',
      defaultDosage: '1 topical applicator',
    },
    {
      name: 'Quad Dewormer (Panacur / Fenbendazole + Pyrantel)',
      short: 'Quad Dewormer',
      defaultFrequency: 'One-Time / As Directed',
      defaultDosage: 'Per vet / rescue protocol',
    },
    {
      name: 'Drontal Plus (Broad-Spectrum Dewormer)',
      short: 'Drontal Plus',
      defaultFrequency: 'One-Time / As Directed',
      defaultDosage: 'By weight',
    },
    {
      name: 'Panacur C (Fenbendazole Dewormer)',
      short: 'Panacur (Fenbendazole)',
      defaultFrequency: 'One-Time / As Directed',
      defaultDosage: '3-day course',
    },
    {
      name: 'Pyrantel Pamoate (Roundworm & Hookworm)',
      short: 'Pyrantel Pamoate',
      defaultFrequency: 'One-Time / As Directed',
      defaultDosage: 'Liquid suspension',
    },
    {
      name: 'Praziquantel (Tapeworm — UK/Travel)',
      short: 'Praziquantel (Tapeworm)',
      defaultFrequency: 'One-Time / As Directed',
      defaultDosage: '24–120 hrs before travel',
    },
  ],
  Cat: [
    {
      name: 'Revolution Plus (Heartworm, Flea, Tick, Ear Mites & Worms)',
      short: 'Revolution Plus',
      defaultFrequency: 'Monthly',
      defaultDosage: '1 topical tube',
    },
    {
      name: 'NexGard Combo for Cats',
      short: 'NexGard Combo',
      defaultFrequency: 'Monthly',
      defaultDosage: '1 topical applicator',
    },
    {
      name: 'Bravecto Plus for Cats (2-Month)',
      short: 'Bravecto Plus',
      defaultFrequency: 'Every 2 Months',
      defaultDosage: '1 topical tube',
    },
    {
      name: 'Advantage Multi for Cats',
      short: 'Advantage Multi',
      defaultFrequency: 'Monthly',
      defaultDosage: '1 topical tube',
    },
    {
      name: 'Frontline Plus for Cats (Flea & Tick)',
      short: 'Frontline Plus',
      defaultFrequency: 'Monthly',
      defaultDosage: '1 topical applicator',
    },
    {
      name: 'Drontal for Cats (Broad-Spectrum Dewormer)',
      short: 'Drontal (Cat)',
      defaultFrequency: 'One-Time / As Directed',
      defaultDosage: 'By weight',
    },
    {
      name: 'Panacur / Pyrantel Dewormer',
      short: 'Panacur / Pyrantel',
      defaultFrequency: 'One-Time / As Directed',
      defaultDosage: 'Per vet protocol',
    },
  ],
};

export function getVaccinesForSpecies(species) {
  const norm = String(species || 'Dog').trim().toLowerCase();
  if (norm === 'cat') return VACCINE_CATALOG.Cat;
  if (norm === 'dog') return VACCINE_CATALOG.Dog;
  return [...VACCINE_CATALOG.Dog, ...VACCINE_CATALOG.Cat];
}

export function getPreventativesForSpecies(species) {
  const norm = String(species || 'Dog').trim().toLowerCase();
  if (norm === 'cat') return PREVENTATIVE_CATALOG.Cat;
  if (norm === 'dog') return PREVENTATIVE_CATALOG.Dog;
  return [...PREVENTATIVE_CATALOG.Dog, ...PREVENTATIVE_CATALOG.Cat];
}
