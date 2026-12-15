# Miles & Poppy — Private Family Pet Passport PWA ($0 Forever)

A mobile-first, zero-dependency Progressive Web App designed for families to manage International Pet Passports, veterinary records, vaccination schedules, travel compliance, boarding readiness, and care guides—hosted for **$0** on **GitHub Pages + Google Drive + Google Apps Script**.

## Privacy & Anti-Hacker Architecture

- **Zero personal data in GitHub:** No family emails, pet names, Google Drive Folder IDs, or OAuth Client IDs are committed to the repository.
- **Zero third-party npm supply-chain dependencies:** Built with clean native ES modules, modern Vanilla CSS, and browser APIs (`<dialog>`, IndexedDB, Service Worker, `@media print`).
- **Double-locked access control:**
  1. Google Cloud OAuth stays in **Testing mode** with an explicit allowlist of your family's Google accounts.
  2. **Google Drive native folder ACLs** enforce `Editor` vs `Viewer` permissions per household on Google's own servers.
- **Strict Content Security Policy (CSP):** Only allows scripts from `'self'` and Google Identity Services (`accounts.google.com/gsi/client`), blocks external trackers, and loads private document scans via authenticated `Blob` URLs (never public Drive links).
- **One-tap Sign Out & Wipe Local Cache:** Revokes the Google OAuth session and wipes IndexedDB, localStorage, sessionStorage, and caches immediately.

## Highlights

- **Multi-Household Family Hub:** Everyone sees all pets across the family with clear household/permission badges; each extended family household (e.g., Sister & BIL, Parents) can create and edit unlimited pet pages in their own subfolder while remaining View-only on your dogs (and promotable to Editor in Drive when dogsitting).
- **International Pet Passport & Travel Compliance:** Official passport-style booklet (microchip #/implant date/registry, passport #, issuing vet, insurance, license, MRZ summary), FAVN Rabies Titer log, Drive-backed Document Vault with opt-in **Offline Travel Pack** pinning, plus destination compliance checklists (EU, UK, Japan, Canada, Custom) with automated **Echinococcus tapeworm 24–120 hr windows** and **10-day health certificate countdowns**.
- **Complete Health Hub + Expenses & Insurance:** Primary/24-7 ER vet directory (tap-to-call & Maps), structured vaccination schedule (brand/lot/due badges), recurring preventatives, active meds & allergies, vet visit log with an interactive **SVG Weight Trend Chart**, and vet/boarding expense + insurance claim reimbursement ledger.
- **Boarding & Family Care Guide:** Boarding/groomer directory, stay history with packing checklists, automatic **Kennel Vaccine Readiness Check**, and a calm read-only **Family Care Guide** (forbidden foods, feeding times, meds, quirks, emergency contacts).
- **Automated Reminders ($0):** In-app Reminders Center, `.ics` calendar export, and `apps-script/Reminders.gs` for daily per-household email digests (30/7/1 days + overdue) and Google Calendar push-notification sync.
- **Client-Side Vector PDF Exports:** Generate printable Passport Summaries, Boarding Kennel Readiness Packets, and Emergency Family Care Sheets directly in the browser.
- **Interactive Demo Mode:** Test every feature and simulate different family roles immediately before connecting Google Drive.

## Local Preview & Tests

```bash
# Run automated unit tests (Node.js 22+)
node --test tests/pawport.test.mjs

# Serve locally to preview the PWA
python3 -m http.server 8080
```

Then open `http://localhost:8080` and click **Open Interactive Demo Mode**. See [SETUP.md](./SETUP.md) to deploy to GitHub Pages and connect Google Drive + Apps Script.
