# Miles & Poppy — $0 Private Family Setup Guide

Follow these 4 steps once to connect your public GitHub Pages PWA to your private family Google Drive and automated $0 reminders. **No credit card or paid tier is ever required.**

---

## Step 1: Deploy the App to GitHub Pages ($0)

1. Create a GitHub repository (e.g., `miles-and-poppy`) and push the contents of this app folder to the `main` branch.
   - **Privacy check:** Notice there are **zero** family emails, dog names, Drive Folder IDs, or OAuth Client IDs inside the repository.
2. In your GitHub repo, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. The included `.github/workflows/deploy-pages.yml` workflow will publish your PWA at:
   `https://<your-github-username>.github.io/<repo-name>/`

---

## Step 2: Create the Double-Locked Google Cloud OAuth Client ($0)

This step puts your family's Google accounts on a strict allowlist—anyone outside your family list is blocked by Google itself before they can ever obtain a token.

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create a new project (e.g., `miles-and-poppy-pet-app`). **Do not enable billing.**
2. Go to **APIs & Services → Library** and enable **Google Drive API**.
3. Go to **APIs & Services → OAuth consent screen**:
   - User Type: **External**.
   - App name: `Miles & Poppy`.
   - Scopes: Add `https://www.googleapis.com/auth/drive` (plus `openid`, `email`, `profile`).
   - **CRITICAL SECURITY SETTING:** Keep **Publishing status** set to **Testing** (never publish publicly!).
   - Under **Test users**, add ONLY the Gmail / Google addresses of your family members (you, wife, parents, sister, brother-in-law, nieces).
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins**: Add your GitHub Pages origin (e.g., `https://<your-github-username>.github.io`, and optionally `http://localhost:8080` for local testing).
5. Copy the generated **Client ID** (`1234567890-xxxx.apps.googleusercontent.com`) and share it privately with your family (e.g., in your family group chat). Each family member pastes it once on the Miles & Poppy Sign-In screen.

---

## Step 3: Create the Private Google Drive Household Folders ($0)

In your own Google Drive, create this exact folder structure:

```text
Family-Pet-Hub/                <-- Share as VIEWER with all family members
├── Our-Household/             <-- Share as EDITOR with your wife (and temporarily with parents/sister when dogsitting!)
├── Sister-Family/             <-- Share as EDITOR with your sister & brother-in-law
└── Parents-Household/         <-- Share as EDITOR with your parents
```

How Google Drive enforces your rules automatically:
- Everyone in the family automatically sees **all** pets across **all** household subfolders.
- Only **Editors** of `Our-Household` can edit your dogs' passports, vet logs, and care guides; everyone else is strictly **View-only** on Google's servers.
- Your sister and parents can freely click **+ Add Pet** inside their own household subfolder, and their pets immediately appear for the whole family!
- Need your parents to dogsit for a week with edit rights? Simply change their permission on `Our-Household` from Viewer → Editor in Google Drive, and switch it back afterward.

---

## Step 4: Turn On $0 Automated Email & Google Calendar Alerts (Apps Script)

1. Open [script.google.com](https://script.google.com) while signed into the Google account that owns `Family-Pet-Hub`.
2. Create a new project called `Miles & Poppy Reminders`.
3. Paste the full contents of `apps-script/Reminders.gs` into `Code.gs` and click **Save**.
4. In the Miles & Poppy web app, open **Reminders → Configure** for each household and enter:
   - **Alert Emails** (e.g., `you@gmail.com, wife@gmail.com`)
   - **Google Calendar ID** (`primary`, or a dedicated shared household calendar ID from Google Calendar Settings)
5. Back in Apps Script, select `installDailyTrigger` in the toolbar and click **Run** once to grant Drive, Calendar, and Gmail permissions.
6. Done! Every morning at 8:00 AM, Apps Script scans each household folder, emails only that household's owners at **30, 7, and 1 days** before due (plus overdue), and syncs upcoming dates to Google Calendar for native iOS & Android push notifications.

---

## Installing on Family Phones (iOS & Android)

- **iPhone / iPad (Safari):** Open your GitHub Pages URL → tap **Share** → **Add to Home Screen**.
- **Android (Chrome):** Open your GitHub Pages URL → tap the **⋮ menu** → **Add to Home screen / Install app**.
