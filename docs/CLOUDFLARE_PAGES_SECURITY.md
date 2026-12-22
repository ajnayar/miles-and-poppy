# Cloudflare Pages + Zero Trust Access Setup for Miles & Poppy

This guide moves the Miles & Poppy front end from public GitHub Pages to **Cloudflare Pages** (from a **private** GitHub repository) with **Cloudflare Access** blocking unauthenticated visitors, bots, and automated agents before the app even loads.

## 1. Make the GitHub Repository Private (Optional, Recommended)
1. Go to **GitHub → `ajnayar/miles-and-poppy` → Settings → General → Danger Zone**.
2. Click **Change visibility → Make private**.
3. *(Note: Disabling GitHub Pages stops the old public URL once Cloudflare Pages is live.)*

## 2. Deploy to Cloudflare Pages
1. Sign in to the [Cloudflare Dashboard](https://dash.cloudflare.com/) (Free plan is sufficient).
2. Go to **Workers & Pages → Create → Pages → Connect to Git**.
3. Select **`ajnayar/miles-and-poppy`** and configure:
   - **Production branch:** `initial-release`
   - **Framework preset:** `None`
   - **Build command:** *(leave blank)*
   - **Build output directory:** `/` *(or `.`)*
4. Click **Save and Deploy**. Cloudflare will automatically detect [`_headers`](../_headers) and apply strict HTTP security headers (`Content-Security-Policy`, `HSTS`, `X-Frame-Options: DENY`, `Permissions-Policy`, `COOP: same-origin-allow-popups`).
5. Copy your new URL (e.g. `https://miles-and-poppy.pages.dev`).

## 3. Add Your New URL to Google OAuth
1. Open [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).
2. Edit your existing **OAuth 2.0 Client ID**.
3. Under **Authorized JavaScript origins**, add your Cloudflare Pages URL (e.g., `https://miles-and-poppy.pages.dev`).
4. Click **Save**. *(Wait ~1 minute for Google to propagate the new origin.)*

## 4. Enable Cloudflare Access (Block Bots & Unauthorized Users)
1. In Cloudflare Dashboard, open **Zero Trust → Access → Applications → Add an application → Self-hosted**.
2. Set:
   - **Application name:** `Miles & Poppy`
   - **Application domain:** `miles-and-poppy.pages.dev` *(or your custom subdomain)*
3. Add a **Policy**:
   - **Action:** `Allow`
   - **Include → Emails:** Add only your family members' email addresses (e.g. Ajay, Meg, Priya, Binoy, Zoya).
4. Keep **One-time PIN** (email code) or **Google** enabled as the identity provider.
5. Save — now anyone (or any rogue AI agent) not on your family email list is blocked at Cloudflare's edge before any HTML or JavaScript is served.

## 5. Turn On Bot Protection
1. If you use a custom domain on Cloudflare, go to **Security → Bots** and enable **Bot Fight Mode**.
2. Keep **2FA (Passkey or Authenticator)** enabled on every family Google account with access to `Family-Pet-Hub`.
