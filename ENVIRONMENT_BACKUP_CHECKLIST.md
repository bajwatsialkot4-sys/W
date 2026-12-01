# W LORD MARKET — Environment & Configuration Backup Checklist

**IMPORTANT SECURITY RULE:**
Never put private API keys, passwords, OAuth client secrets, `.env` files, or Payoneer account credentials into a public GitHub repository or inside a source-code ZIP meant for GitHub. Save actual secret values in an offline password manager (e.g., Bitwarden, 1Password, Google Password Manager) and enter them directly into **Cloudflare Pages** or **Vercel** Environment Variables settings.

---

## 1. Required Environment Variable Names (Safe Reference)

Keep a record of these exact variable names (already mirrored safely in `.env.example`):

| Variable Name | Visibility | Purpose in W LORD MARKET | Where to Configure |
| :--- | :--- | :--- | :--- |
| `APP_URL` | Public | Canonical domain URL (`https://www.wlordmarket.com`) | Cloudflare Pages / Vercel |
| `VITE_WHATSAPP_NUMBER` | Public | Official WhatsApp Business order desk (`923057390977` format without `+`) | Cloudflare Pages / Vercel / Admin Settings |
| `VITE_EMAIL_WEBHOOK_URL` | Semi-private URL | Optional webhook endpoint (Formspree / Make / Cloud Function) for transactional order alerts | Cloudflare Pages / Vercel |
| `VITE_GA_MEASUREMENT_ID` | Public | Optional Google Analytics 4 Measurement ID (`G-XXXXXXXXXX`) | Cloudflare Pages / Vercel / Admin Settings |
| `GEMINI_API_KEY` | **PRIVATE SECRET** | Only required if optional server-side AI features are enabled in future | Server-side host secrets ONLY (never `VITE_`) |

---

## 2. Firebase Project & Firestore Configuration

Client-side Firebase connection metadata lives in `firebase-applet-config.json` (Firebase Web SDK identifiers are designed for browser apps, protected by Firestore Security Rules and Google Auth domain allowlists):

- **Firebase Project ID**: `ai-studio-applet-webapp-35a8b`
- **Firestore Database ID**: `ai-studio-cadencetimeblock-3d744e01-de56-492a-a923-3022d1e43121`
- **Authorized Admin Google Email**: `ukusa2439@gmail.com`
- **Schema & Security Rules Files** (preserved in source backup):
  - `firebase-blueprint.json`
  - `firestore.rules`
  - `firebase-applet-config.json`

### Firebase Console Recovery Checklist (If Restoring to a New Project)
1. Enable **Google Sign-In** in Firebase Authentication -> Sign-in method.
2. Add your production domains (`wlordmarket.com`, `www.wlordmarket.com`, plus your `*.pages.dev` or `*.vercel.app` preview domain) to **Firebase Authentication -> Settings -> Authorized domains**.
3. Deploy `firestore.rules` so customer PII isolation, seller subcollection protection, and Admin (`ukusa2439@gmail.com`) rules remain active.

---

## 3. Private Credentials Checklist (Store OUTSIDE GitHub)

Check off each item after saving it securely in your password manager / encrypted vault:

- [ ] Google Account credentials + 2FA recovery codes for `ukusa2439@gmail.com` (Administrator Console + Firebase + Google Search Console)
- [ ] GitHub account login + 2FA recovery codes + Personal Access Token (if used)
- [ ] Cloudflare account login + DNS records backup for `wlordmarket.com`
- [ ] Vercel account login (secondary/standby deployment)
- [ ] Domain Registrar login for `wlordmarket.com` (nameservers / EPP transfer code)
- [ ] Cloudinary account login (`kyjntlkg` & `dc0ytviey` media libraries hosting product images & brand logo)
- [ ] Payoneer business credentials & invoice workflow access
- [ ] Email Webhook endpoint URL / Formspree API key (`VITE_EMAIL_WEBHOOK_URL`)
- [ ] Latest **Live Firestore Database JSON Export** (`W_LORD_MARKET_DB_Backup_<date>.json` exported from Admin Console -> Backup & Recovery) saved in encrypted cloud drive / USB / private phone storage

---

## 4. Marketplace Operational Settings (Also Exported in DB JSON)

These settings live in Firestore `/settings/marketplace` (and fallback defaults in `src/data/catalog.ts`) and are automatically included when you export a Database Backup in the Admin Console:

- Free shipping threshold (`$100` USD default)
- Standard international shipping fee (`$15` USD default)
- Active currency list & conversion rates (`USD`, `EUR`, `GBP`, `AED`, `SAR`, `PKR`, `CAD`)
- Commission rates (`Standard 8%`, `Seller 5%`, `Gold 3%`)
- Support Email, WhatsApp Desk, Factory Address, and Payoneer workflow notice
