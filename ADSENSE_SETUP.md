# Oltag Digital — Google AdSense Integration, Verification & Activation

- **Main Domain:** `https://oltagdigital.com/`
- **PDF Tools Subdomain:** `https://pdf.oltagdigital.com/`
- **Google AdSense Publisher ID:** `ca-pub-9067808309837795`
- **Google AdSense Approval Status:** **Pending Verification, Deployment Approval & Google Review** (visible ads remain **DISABLED** by default)

---

## 1. Publisher ID & Official Script Integration Status

The exact Google AdSense verification `<script>` is configured to load **once per public page**, asynchronously (`async`), with `crossorigin="anonymous"`, and with zero visible ad containers or Auto Ads enabled by default:

```html
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9067808309837795"
     crossorigin="anonymous"></script>
```

| Target | Status | Scope & Behavior |
|---|---|---|
| `https://oltagdigital.com/` (Laravel + Inertia + React) | **Implemented Locally (Pending Production Deploy Approval)** | Loaded once inside `<head>` (`resources/views/app.blade.php`) on public storefront GET routes only (`/`, `/explore`, `/categories`, `/bundles`, `/bundles/*`, `/products/*`, `/support`). Excluded from `/admin*`, `/login`, `/admin/login`, `/dashboard`, `/user*`, `/checkout*`, `/cart*`, `/orders/*`, `/downloads/*`, `/ads.txt`, and `404`. |
| `https://pdf.oltagdigital.com/` (Custom PHP App) | **Staged Locally (Pending Production Deploy Approval)** | Loaded once inside `<head>` (`components/header.php` via `includes/adsense.php`) on public tool, blog, and content pages. Excluded on `404` error responses. Existing `"ADVERTISEMENT - SPONSOR DECK"` boxes are suppressed while visible ads are disabled. |

---

## 2. `ads.txt` Configuration Status

- **Target File (`oltagdigital.com`):** `public/ads.txt` (plus explicit Laravel fallback route `GET /ads.txt` in `routes/web.php`)
- **Exact Authorized Seller Record:**
  ```txt
  google.com, pub-9067808309837795, DIRECT, f08c47fec0942fa0
  ```
- **HTTP Response Verification (Local Staging):** `200 OK`, `Content-Type: text/plain; charset=UTF-8`, accessible without authentication, allowed for `Mediapartners-Google`, `AdsBot-Google`, `Google-Display-Ads-Bot`, and `Googlebot`.
- **Live Production Status (`https://oltagdigital.com/ads.txt`):** Currently `404 Not Found` until local changes are approved and deployed.
- **PDF Subdomain (`pdf.oltagdigital.com`):** Per Google's `ads.txt` specification, root domain `https://oltagdigital.com/ads.txt` covers subdomains automatically unless a separate subdomain `ads.txt` is explicitly required.

---

## 3. Main Domain Verification Readiness (`oltagdigital.com`)

- Exact `ca-pub-9067808309837795` script integrated once in `resources/views/app.blade.php`.
- `public/ads.txt` + `GET /ads.txt` ready for public plain-text crawling.
- Google crawlers (`Mediapartners-Google/2.1`, `AdsBot-Google`, `Google-Display-Ads-Bot`, `Googlebot/2.1`) verified `200 OK` on `/` and `/ads.txt`.
- Existing Admin Settings page (`Admin/Settings/Index.tsx` via `AdminSettingsController`) extended without redesigning the dashboard to support:
  - **Emergency Disable Switch** (`emergency_disable`) — blocks script injection & CSP AdSense origins immediately.
  - **Verification Script Toggle** (`verification_enabled`).
  - **Global Visible Ads Toggle** (`global_enabled`, **OFF** by default).
  - **Main Domain Ads Toggle** (`main_enabled`, **OFF** by default).
  - **PDF Subdomain Ads Toggle** (`pdf_enabled`, **OFF** by default).
  - **Desktop & Mobile Placement Toggles** (`desktop_enabled`, `mobile_enabled`).
  - **Page-Specific Controls** (`home`, `explore`, `categories`, `bundles`, `product_detail`, `support`).
  - **Manual Ad Slot IDs** (`main_horizontal`, `pdf_home_top`, `pdf_home_bottom`, `pdf_blog_horizontal`, `pdf_tool_footer`) — blank by default (no invented Slot IDs).
  - **GDPR Consent Cookie Gate** (`consent_required`, **OFF** until a visible consent banner is approved).
- Main domain renders **zero visible advertisements** and **zero ad containers**.

---

## 4. PDF Subdomain Monetization Readiness (`pdf.oltagdigital.com`)

Staged in `C:\Users\Knitin\.gemini\antigravity\brain\bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4\scratch\pdf-staging` and saved as `C:\Users\Knitin\.gemini\antigravity\brain\bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4\scratch\pdf-adsense.patch`:

- Auto Ads remain **disabled** (`ADSENSE_AUTO_ADS_ENABLED = false`).
- Visible ads remain **disabled** (`ADSENSE_ADS_ENABLED = false`).
- Pre-existing `"ADVERTISEMENT - SPONSOR DECK"` placeholder boxes inside `components/ads.php` are suppressed while ads are disabled so no fake/blank boxes appear before approval.
- `tool_top` (directly above the PDF upload dropzone in `views/tool.php`) is permanently added to `$GLOBALS['ADSENSE_BLOCKED_SLOTS']` to prevent accidental clicks near upload/merge/split/convert controls.
- Manual responsive `<ins class="adsbygoogle">` support is wired only to safe zones (`home_top`, `home_bottom`, `blog_top`, `blog_bottom`, `blog_post_bottom`, `tool_footer`) and only activates after `ADSENSE_ADS_ENABLED = true` and a valid numeric Slot ID is entered.
- `.htaccess` updated to block direct public access to `.git`, `.env`, `composer.json`, `composer.lock`, and `includes/`.
- Defensive security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`) added in `index.php` without breaking client-side `pdf-lib`, `pdfjs-dist`, `jszip`, or `tesseract.js`.

---

## 5. Modified & Added Files List

### Main Domain Workspace (`Oltag Digital`)
- Added `public/ads.txt`
- Added `app/Services/AdSenseService.php`
- Added `tests/Feature/AdSenseIntegrationTest.php`
- Updated `config/services.php` (added `adsense` config section)
- Updated `.env.example` (added `ADSENSE_*` variables)
- Updated `routes/web.php` (added `/ads.txt` fallback route & `POST /admin/settings/adsense`)
- Updated `app/Http/Controllers/Admin/AdminSettingsController.php` (passed `adsense` props, added `updateAdSense()`)
- Updated `resources/views/app.blade.php` (single head verification `<script>` for public routes)
- Updated `app/Http/Middleware/SecurityHeadersMiddleware.php` (scoped AdSense CSP hosts to eligible public routes only)
- Updated `resources/js/Pages/Admin/Settings/Index.tsx` (added Google AdSense Controls card inside existing Settings page)

### PDF Subdomain Staged Repository (`scratch/pdf-staging` & `scratch/pdf-adsense.patch`)
- Added `includes/adsense.php`
- Updated `components/header.php`
- Updated `components/ads.php`
- Updated `index.php`
- Updated `.htaccess`
- Updated `views/home.php`
- Updated `views/tool.php`
- Updated `views/blog.php`
- Updated `views/blog-post.php`

---

## 6. Before-and-After Screenshots

All visual baseline ("before" on live production) and "after" (on local staging builds) PNG screenshots are stored in `C:\Users\Knitin\.gemini\antigravity\brain\bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4`:

| View | Before (Production) | After (Staged Local) |
|---|---|---|
| Main Home Desktop (`1440x900`) | [before_main_home_desktop.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/before_main_home_desktop.png) | [after_main_home_desktop.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/after_main_home_desktop.png) |
| Main Explore Desktop (`1440x900`) | [before_main_explore_desktop.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/before_main_explore_desktop.png) | [after_main_explore_desktop.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/after_main_explore_desktop.png) |
| Main Home Mobile (`390x844`) | [before_main_home_mobile.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/before_main_home_mobile.png) | [after_main_home_mobile.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/after_main_home_mobile.png) |
| PDF Home Desktop (`1440x900`) | [before_pdf_home_desktop.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/before_pdf_home_desktop.png) | [after_pdf_home_desktop.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/after_pdf_home_desktop.png) |
| PDF Tool Desktop (`/merge-pdf`, `1440x900`) | [before_pdf_tool_desktop.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/before_pdf_tool_desktop.png) | [after_pdf_tool_desktop.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/after_pdf_tool_desktop.png) |
| PDF Home Mobile (`390x844`) | [before_pdf_home_mobile.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/before_pdf_home_mobile.png) | [after_pdf_home_mobile.png](file:///C:/Users/Knitin/.gemini/antigravity/brain/bf8ce6c2-1f60-4e6a-b5d4-66ce81b73cd4/after_pdf_home_mobile.png) |

---

## 7. Layout Preservation Report

- **Main Domain (`oltagdigital.com`):** 100% of existing storefront layout, headers, footers, colors, typography, navigation, animations, and responsive breakpoints preserved unchanged (`scrollWidth <= clientWidth` verified at `1425 <= 1425` desktop and `390 <= 390` mobile).
- **PDF Subdomain (`pdf.oltagdigital.com`):** Headers, footers, 43+ tool cards, upload dropzone, and FAQ layout preserved unchanged (`scrollWidth <= clientWidth` verified at `1425 <= 1425` desktop and `390 <= 390` mobile). Static `"ADVERTISEMENT - SPONSOR DECK"` placeholder boxes that appeared before our change are hidden cleanly until Google AdSense approval and owner activation.

---

## 8. Google AdSense Policy Compliance & Privacy Consent Audit

| Policy Area | `pdf.oltagdigital.com` | `oltagdigital.com` (Main Domain) |
|---|---|---|
| About Us Page | Covered in hero & why-choose-us | Present (`/about`, linked from `/support`) |
| Contact Page | Present (`/contact`) | Present (`/support`) |
| Privacy Policy | Present (`/privacy-policy`) | Present (`/privacy-policy`, linked from `/support`) |
| Terms & Conditions | Present (`/terms`) | Present (`/terms`, linked from `/support`) |
| Cookie Policy | Mentioned inside `/privacy-policy` | Present (`/cookie-policy`, linked from `/support`) |
| Copyright & Original Content | Original 43+ client-side tools + insights blog articles | Original digital store products, categories, bundles |
| Crawler Accessibility | `robots.php` allows `/`; XML `sitemap.xml` present | `public/robots.txt` allows `/`; public pages `200 OK` |
| GDPR / Consent Interface | Cookie gate implemented (`ADSENSE_CONSENT_REQUIRED`) | Cookie gate implemented (`consent_required` + `oltag_ad_consent`) |

> **Action / Owner Approval Needed:** Per strict layout preservation and consent interface rules, no visible Cookie Consent / CMP banner or new footer links (`/about`, `/privacy-policy`, `/terms`, `/cookie-policy`) were added automatically to `oltagdigital.com` without approval. Adding these dedicated compliance pages and a minimal Google-certified CMP / consent banner is **strongly recommended before submitting `oltagdigital.com` for AdSense monetization review**.

---

## 9. Security & Privacy Verification Report

- **CSP Scoping:** `SecurityHeadersMiddleware.php` adds AdSense script/frame/connect origins **only** on eligible public storefront GET routes (`shouldLoadVerificationScript()`); `/admin*`, `/checkout*`, `/cart*`, `/dashboard`, `/login`, and `/downloads/*` retain strict non-AdSense CSP headers while preserving `object-src 'none'`, `frame-ancestors 'self'`, and `X-Content-Type-Options: nosniff`.
- **Client-Side PDF Privacy:** Zero uploaded PDFs, file names, or workspace contents are transmitted to AdSense or external servers (`pdf-lib`, `pdfjs-dist`, and `jszip` remain 100% browser-side).
- **Bot & Click-Fraud Protection:** `BotAndAiProtectionMiddleware` preserves Google crawlers (`Mediapartners-Google`, `AdsBot-Google`, `Googlebot`) on public routes while rate-limiting and blocking malicious automated probes on protected routes. `tool_top` ad proximity near interactive PDF buttons is blocked by design.
- **Supply Chain Audit:** `composer audit` reported `0` advisories; `npm audit --omit=dev` reported `0` vulnerabilities.

---

## 10. Verification & Performance Test Results

- **PHPUnit Suite (`php artisan test`):** `30 passed (398 assertions)` including `tests/Feature/AdSenseIntegrationTest.php` (`6` new tests covering `/ads.txt`, single script presence, private-route exclusion, CSP integrity, emergency kill switch, GDPR consent cookie gate, crawler access, and admin control validation).
- **TypeScript (`npx tsc --noEmit`):** Passed with 0 errors.
- **Vite Production Build (`npm run build`):** Built cleanly in `622ms` (`app-BvwfxnD3.css` `90.14 kB`, `app-CTwNotsi.js` `638.62 kB`).
- **PHP Lint (`pdf-staging`):** Zero syntax errors across all 20 `.php` files.
- **Browser Staging Verification (`http://127.0.0.1:8090` & `http://127.0.0.1:8091`):**
  - Exact script count inside `<head>`: `1` on both sites.
  - Visible ad units / placeholder boxes: `0` on both sites.
  - Zero CSP errors and zero app JS errors (`net::ERR_BLOCKED_BY_CLIENT` observed in headless Chrome only from a client adblocker extension blocking `pagead2.googlesyndication.com`).
  - `pdf.oltagdigital.com/merge-pdf` loaded `PDFLib`, `pdfjsLib 3.11.174`, `jszip`, and `#drop-zone` / `#file-input` cleanly.

---

## 11. Remaining Manual & Deployment Steps

1. **Approve Layout & Compliance Additions (Recommended):** Confirm whether to add `/about`, `/privacy-policy`, `/terms`, and `/cookie-policy` links + a Google-compatible cookie consent banner on `oltagdigital.com` (and consent banner / `oltagdigital.com` email update in `pdf.oltagdigital.com/contact`).
2. **Approve Production Deployment:** Authorize deploying the Laravel workspace updates to `https://oltagdigital.com/` and applying `scratch/pdf-adsense.patch` (plus `includes/adsense.php`) to `https://pdf.oltagdigital.com/`.
3. **Verify in Google AdSense Dashboard:** Add `oltagdigital.com` in AdSense (`ca-pub-9067808309837795`), confirm `https://oltagdigital.com/ads.txt` and site script detection pass, and ensure Auto Ads remain **OFF** in AdSense console.
4. **Add Real Slot IDs Only After Approval:** Once Google officially approves the site, create manual responsive Display ad units in AdSense, paste the numeric Slot IDs into `/admin/settings` (and `includes/adsense.php` on `pdf`), and toggle visible ads ON only after explicit owner confirmation.

---

## 12. Rollback Instructions

### Pre-Change Rollback Points Created
- **Main Laravel Repo Tag:** `pre-adsense-20261210` (`git tag pre-adsense-20261210`)
- **Hostinger PDF Subdomain Archive:** `~/backups/pdf_pre_adsense_20261210.tar.gz` (`1.4G`)
- **Hostinger MySQL Snapshot:** `~/backups/oltag_db_pre_security_20261210.sql.gz` (`15K`)

### Rollback Commands (Emergency)
1. **Instant Kill Switch (zero code deploy needed):** Log into `/admin/settings`, enable **Emergency Disable Switch**, and click **Save AdSense Settings** (or set `ADSENSE_EMERGENCY_DISABLE=true` in `.env` on main domain / `ADSENSE_EMERGENCY_DISABLE = true` in `includes/adsense.php` on PDF subdomain).
2. **Git Rollback (Main Domain):** `git checkout pre-adsense-20261210` (or `git revert` the AdSense commit) and re-run `npm run build` + `php artisan optimize:clear`.
3. **Hostinger PDF Subdomain Restore:** Extract `~/backups/pdf_pre_adsense_20261210.tar.gz` or `git -C ~/domains/oltagdigital.com/public_html/pdf checkout -- . && rm -f includes/adsense.php`.
