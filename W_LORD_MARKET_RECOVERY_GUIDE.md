# W LORD MARKET — Complete Backup & Beginner Android Recovery Guide

This guide explains **step-by-step**, in simple plain language for an Android phone user, how to protect, back up, upload to GitHub, redeploy on Cloudflare Pages or Vercel, connect `https://www.wlordmarket.com`, and safely restore your **W LORD MARKET** website and database without losing existing products, orders, sellers, or design.

---

## Important Safety Rules Before You Start

1. **Source Code ZIP ≠ Database Records**: Your source-code ZIP backs up the website code, images, pages, and configuration. Your **live Firestore database** (orders, customer profiles, seller contacts, reviews, live edits, settings) must be backed up separately using **Admin Console -> Backup & Recovery -> Export Full Live Firestore Database (.json)**.
2. **Never Overwrite Live Data Blindly**: Never upload an old database backup over a newer live store without previewing the counts first and confirming the restore inside the Admin Console.
3. **Never Upload `.env` Secrets to Public GitHub**: Only commit `.env.example` (which contains safe empty templates). Enter real secret keys inside Cloudflare Pages / Vercel Dashboard settings.

---

## Part 1 — How to Back Up Everything Safely

### A. Export Your Live Database (Do This Weekly & Before Any Big Update)
1. Open your browser on Android or desktop and go to `https://www.wlordmarket.com/#/admin` (or your active site URL `/#/admin`).
2. Sign in with the Administrator Google account (`ukusa2439@gmail.com`).
3. Tap the **Backup & Recovery** tab at the top of the Admin Control Center.
4. Tap **Export Full Live Firestore Database (.json)**.
5. Your device will download a file named like:
   `W_LORD_MARKET_DB_Backup_2026-12-01.json`
6. Save this `.json` file in **two safe places** outside GitHub (for example: Google Drive private folder + phone Downloads/SD card).

### B. Create & Verify a Source Code Backup ZIP (When Working Locally / In Workspace)
Run these two commands in the project root folder:
```bash
npm run backup
npm run backup:verify
```
This automatically:
- Creates the next numbered archive (`backups/W_LORD_MARKET_Backup_1_YYYY-MM-DD.zip`, `Backup_2`, etc.) **without ever overwriting previous backups**.
- Preserves nested folders (`src/`, `public/`, `scripts/`) and hidden dotfiles (`.gitignore`, `.env.example`) right at the ZIP root.
- Excludes `node_modules/`, `dist/`, `.git/`, and any `.env` secret files.
- Verifies all critical files, import paths, secret-scan cleanliness, and runs `npm run build`, updating `BACKUP_VERSIONS.json`.

---

## Part 2 — Step-by-Step Recovery on an Android Phone

### Step 1: Download & Extract the Backup ZIP on Android
1. Download your verified `W_LORD_MARKET_Backup_X.zip` file to your Android phone (**Downloads** folder).
2. Open the **Files by Google** app (or **ZArchiver** from Google Play — recommended because it cleanly shows hidden dotfiles like `.gitignore` and `.env.example`).
3. Tap the ZIP file -> **Extract here** into a clean folder named `w-lord-market`.
4. **Verify the extracted folder structure**: When you open `w-lord-market`, you MUST immediately see:
   - `package.json`
   - `index.html`
   - `vite.config.ts`
   - `tsconfig.json`
   - `vercel.json`
   - `.gitignore`
   - `.env.example`
   - `firebase-applet-config.json`
   - `firestore.rules`
   - `src/` folder (`App.tsx`, `components/`, `context/`, `data/`, `pages/`, `services/`, `types/`)
   - `public/` folder (`_redirects`, `robots.txt`, `sitemap.xml`)
   > **Warning:** Do NOT create an extra wrapper folder inside your repo (e.g., avoid `w-lord-market/w-lord-market/package.json`). `package.json` must be directly at the top root!

---

### Step 2: Upload the Project to GitHub (Preserving Folders & Hidden Files)

You have two options on Android — **Option A (Termux / Git CLI — Best)** or **Option B (GitHub Mobile Website)**:

#### Option A — Using Termux on Android (Recommended: Automatically Keeps All Nested Folders & Hidden Files)
1. Install **Termux** (from F-Droid or GitHub Releases) or open any terminal where `git` is installed.
2. Create a new **Private** repository on GitHub (tap `+` -> `New repository`, name it `w-lord-market`, keep **Private** checked, do NOT initialize with README).
3. In your extracted `w-lord-market` directory, run:
```bash
git init
git branch -M main
git add -A
git status
git commit -m "W LORD MARKET Backup 1 - Verified Full Release"
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/w-lord-market.git
git push -u origin main
```
4. Also create a locked safety backup branch right away:
```bash
git checkout -b backup-v1-working
git push -u origin backup-v1-working
git checkout main
```

#### Option B — Using Chrome Browser on Android (Without Termux)
1. Go to `https://github.com` in Chrome -> switch Chrome menu (`⋮`) to **Desktop site** if needed.
2. Tap `+` -> **New repository** -> name it `w-lord-market` (choose **Private**) -> **Create repository**.
3. Tap **uploading an existing file**.
4. **CRITICAL ON ANDROID**:
   - In your file picker, make sure **"Show hidden files"** is turned ON (in ZArchiver / Files menu) so `.gitignore` and `.env.example` are selected!
   - Upload root files first (`package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `vercel.json`, `.gitignore`, `.env.example`, `firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`, `metadata.json`, `BACKUP_VERSIONS.json`, `README`/guides).
   - For nested folders (`src/` and `public/`), create/upload folders preserving exact names (`src/components`, `src/context`, `src/data`, `src/pages`, `src/services`, `src/types`, `src/assets/images`, `public/_redirects`, `public/robots.txt`, `public/sitemap.xml`) — or drag-and-drop the extracted `src` and `public` folders directly on a desktop browser/GitHub Desktop so nested folders never flatten.
5. Commit directly to the `main` branch with message `Initial verified W LORD MARKET backup`.

#### How to Restore an Earlier GitHub Commit If an Update Breaks
1. Open your GitHub repository -> tap **Commits** (clock icon).
2. Find the last working commit -> copy its **Commit ID** (7-character hash) or use your `backup-v1-working` branch.
3. On CLI: `git checkout <COMMIT_ID> -b recovery-restore` and push, OR in Cloudflare Pages / Vercel dashboard click **Deployments -> Rollback / Redeploy** on the previous working build!

---

### Step 3: Deploy Recovery on Cloudflare Pages

> Do **NOT** touch your working live production deployment unless you are actually recovering a broken site or setting up a mirror.

1. Log in to **Cloudflare Dashboard** (`https://dash.cloudflare.com`) on your phone browser.
2. Go to **Workers & Pages -> Create -> Pages -> Connect to Git**.
3. Select your GitHub account and pick repository **`w-lord-market`**.
4. Enter these exact **Build Settings**:
   - **Production branch**: `main`
   - **Framework preset**: `Vite` (or `None`)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Root directory**: `/` (leave blank or `/`)
5. Open **Environment variables** -> add safe runtime variables:
   - `APP_URL` = `https://www.wlordmarket.com`
   - `VITE_WHATSAPP_NUMBER` = `923057390977`
   - `VITE_EMAIL_WEBHOOK_URL` = *(your saved Formspree/webhook URL, if used)*
   - `VITE_GA_MEASUREMENT_ID` = *(your `G-XXXXXXXXXX` ID, if used)*
   - `NODE_VERSION` = `20`
6. Click **Save and Deploy**.
7. Verify SPA routing: `public/_redirects` (`/* /index.html 200`) is automatically copied to `dist/_redirects`, ensuring all routes and refresh work properly.

---

### Step 4: Deploy Recovery on Vercel (Alternative / Standby Host)

1. Log in to **Vercel Dashboard** (`https://vercel.com`) on your phone browser.
2. Tap **Add New... -> Project -> Import Git Repository** -> choose **`w-lord-market`**.
3. Confirm exact settings:
   - **Production Branch**: `main`
   - **Framework Preset**: `Vite`
   - **Root Directory**: `./`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - *(Note: `vercel.json` is already in root to route `/(.*)` -> `/index.html` cleanly.)*
4. Expand **Environment Variables** and add:
   - `APP_URL` = `https://www.wlordmarket.com`
   - `VITE_WHATSAPP_NUMBER` = `923057390977`
   - `VITE_EMAIL_WEBHOOK_URL` = *(optional saved webhook URL)*
   - `VITE_GA_MEASUREMENT_ID` = *(optional GA4 ID)*
5. Tap **Deploy**.

---

### Step 5: Connect Custom Domain (`https://www.wlordmarket.com`) Later

1. **In Cloudflare Pages**: Go to your Pages project -> **Custom domains -> Set up a custom domain** -> add `www.wlordmarket.com` and `wlordmarket.com` -> confirm DNS CNAME/apex records point cleanly with **Full (strict)** SSL.
2. **In Vercel**: Project -> **Settings -> Domains** -> add `www.wlordmarket.com` and `wlordmarket.com` -> add the exact `A` / `CNAME` DNS records shown by Vercel inside your domain DNS panel.
3. **CRITICAL Firebase Auth Step**:
   Open **Firebase Console -> Authentication -> Settings -> Authorized domains** and ensure ALL of these are listed:
   - `www.wlordmarket.com`
   - `wlordmarket.com`
   - Your Cloudflare (`*.pages.dev`) or Vercel (`*.vercel.app`) domain
   *(Otherwise Google Sign-In for Customers, Sellers, and Admin will show an `auth/unauthorized-domain` error!)*

---

### Step 6: Restore Your Firestore Database Safely

1. If you are recovering onto a **brand-new Firebase project**, first update `firebase-applet-config.json` with the new project credentials, enable Google Auth, and deploy `firestore.rules`.
2. Open the deployed site -> go to `/#/admin` -> sign in with `ukusa2439@gmail.com`.
3. Open **Backup & Recovery**.
4. Under **Verify & Restore Database Backup**, tap **Choose Backup File (.json)** and select your saved `W_LORD_MARKET_DB_Backup_YYYY-MM-DD.json`.
5. Review the automatic **Backup Verification Report**:
   - Confirm `VERIFIED SAFE` badge is green.
   - Check the record counts (Products, Sellers, Seller Private Contacts, Orders, Customers, Reviews, Inquiries).
   - Confirm no errors or leaked secrets are reported.
6. Check the safety acknowledgment box, type **`RESTORE W LORD MARKET`**, and tap **Execute Safe Firestore Restore**.
   *(This merges records safely in chunks without deleting unrelated live records.)*

---

### Step 7: Final Live Website Test Checklist

After restoring code or database, test every journey on your Android phone:
1. **Homepage**: Opens cleanly with no horizontal scroll; banners, categories, and product images load.
2. **Catalog & Search**: `/#/products` displays products cleanly across categories with working pagination & filters.
3. **Product Details & Cart**: Select size & color -> Add to Cart -> adjust quantity -> open Checkout.
4. **Order Placement & Tracking**: Place a test order -> confirm Order ID (`WLM-...`) generates -> check `/#/track-order` with Order Number + Email.
5. **Seller Flow**: Open `/#/seller-login` and `/#/seller-register` -> verify Seller Dashboard loads.
6. **Admin Flow**: Open `/#/admin` -> sign in with `ukusa2439@gmail.com` -> confirm Orders, Sellers, Commission Settings, and Backup & Recovery all display real data.
