# Oltag Digital — Security Architecture, Audit & Hardening Policy

**Target Production Application:** `https://oltagdigital.com/`  
**Last Updated:** 2026-12-10  
**Technology Stack (Detected):** Laravel 13 (PHP 8.5), Inertia.js v3, React 19, TypeScript, Tailwind CSS v4, MySQL (production) / SQLite (testing), `barryvdh/laravel-dompdf` v3.1, `pragmarx/google2fa` v9.1, `bacon/bacon-qr-code` v3.1, Razorpay Payment Gateway + HMAC Webhooks, Google Drive OAuth 2.0 Streaming.

> **Security Posture Disclaimer:** Security is defense-in-depth and continuous risk reduction. No web application or server environment can ever be guaranteed 100% immune to all future or zero-day attacks.

---

## 1. Security Audit Summary & Scope

This security audit and hardening implementation covers the **Oltag Digital** e-commerce platform (`https://oltagdigital.com/`) in this repository.

> **Scope Note on `pdf.oltagdigital.com`:** Server inspection confirmed that `/public_html/pdf` on Hostinger is a separate Git repository (`knitn525/pdf`) outside this workspace. Controls applied at the domain/Cloudflare/Hostinger edge benefit the origin, while code-level client-side PDF tool audits for `pdf.oltagdigital.com` must be run inside that separate repository. Within **this** repository (`oltagdigital.com`), PDF generation uses server-side DomPDF (`InvoicePdfService`) for buyer receipts/invoices (`OrderConfirmedMail`, `AdminOrderNotificationMail`, `/orders/{order}/invoice.pdf`).

---

## 2. Identified Vulnerabilities & Remediation Status

| ID | Finding | Severity | Status | Fix Implemented |
| --- | --- | --- | --- | --- |
| SEC-01 | Missing HTTP security headers (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, strict `CSP`) and leaked `X-Powered-By` header on `https://oltagdigital.com/` | **High** | Fixed & Deployed | `SecurityHeadersMiddleware` + `public/.htaccess` (`Header always unset X-Powered-By`) |
| SEC-02 | Missing rate limiting on `/login`, `/admin/login`, `/register`, `/checkout/*`, and `/cart/*` enabling brute-force / credential-stuffing attacks | **High** | Fixed & Deployed | Named rate limiters (`auth`, `commerce`, `admin`) in `AppServiceProvider` + route middleware |
| SEC-03 | Protocol-relative open redirect risk (`//evil.com`) in post-login `redirect` handling | **Medium** | Fixed & Deployed | `AuthController::isSafeLocalRedirect()` rejecting `//`, `\`, and control chars |
| SEC-04 | `image` validation allowed `.svg` uploads in `thumbnail` & unrestricted `preview_files.*` MIME types (stored XSS risk in `public/storage/previews/`) | **High** | Fixed & Deployed | `AdminProductController` restricts `thumbnail` to `jpg,jpeg,png,webp` and `preview_files` to `jpg,jpeg,png,webp,mp3,wav,ogg,mp4,webm` |
| SEC-05 | `dangerouslySetInnerHTML` DOM sinks in `Explore.tsx` (pagination labels) and `Admin/Settings/Index.tsx` (2FA QR SVG) | **Medium** | Fixed & Deployed | Replaced with safe text decoding in `Explore.tsx` and `<img src="data:image/svg+xml,...">` in `Index.tsx` |
| SEC-06 | Missing Drive File ID format guard before URL interpolation in `GoogleDriveService` (`getFileMetadata`, `openFileStream`) | **Medium** | Fixed & Deployed | `GoogleDriveService::assertValidDriveId()` enforces `^[a-zA-Z0-9_-]{10,128}$` |
| SEC-07 | Unsanitized filename in `Content-Disposition` response header for PDF invoices & downloads | **Low** | Fixed & Deployed | Stripped `\r`, `\n`, `"`, `/`, `\` + added `X-Content-Type-Options: nosniff` |
| SEC-08 | No dedicated bot/AI-agent/probe detection, security audit log table, or suspicious login alerts | **Medium** | Fixed & Deployed | `BotAndAiProtectionMiddleware`, `security_events` table, `SecurityAuditService`, `SecurityAlertMail`, `/admin/security` console |
| SEC-09 | Missing CORS policy file (`config/cors.php`) and optional Cloudflare Turnstile verification | **Low** | Fixed & Deployed | Strict `config/cors.php` + `TurnstileService` + `<TurnstileWidget />` |
| SEC-10 | No CI security gate or Software Bill of Materials (`sbom.json`) | **Low** | Fixed & Deployed | Added `.github/workflows/security.yml` and CycloneDX `sbom.json` |

---

## 3. Implemented Security Controls

- **HTTP & Browser Hardening (`SecurityHeadersMiddleware`, `public/.htaccess`, `config/cors.php`):**
  - `Content-Security-Policy` (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'self'`, `base-uri 'self'`, `form-action` restricted to self + Google OAuth + Razorpay, `script-src` restricted to `'self'`, `'wasm-unsafe-eval'`, `checkout.razorpay.com`, and `challenges.cloudflare.com`, `worker-src 'self' blob:`)
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains` (HTTPS / production)
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Cross-Origin-Resource-Policy: same-site`
  - `X-Robots-Tag: noindex, nofollow, noarchive` and `Cache-Control: no-store, private` on `/admin/*`, `/dashboard`, `/user`, `/my-downloads`, `/orders/*`, `/downloads/*`, `/checkout`, `/login`, `/register`, `/two-factor-challenge`
- **Authentication, Authorization & Session Security:**
  - Dedicated `/admin/login` rejecting non-admin accounts (`AuthController::adminLogin`)
  - Mandatory/available TOTP Authenticator 2FA (`TwoFactorAuthService`, `AdminTwoFactorController`, `/two-factor-challenge`) with encrypted secrets & single-use recovery codes
  - Role-based access control (`EnsureUserIsAdmin`, `OrderPolicy`), encrypted impersonation audit trail (`impersonation_started`/`stopped`), `HttpOnly` + `SameSite=Lax` cookies
- **Payment & Digital Asset Protection:**
  - Razorpay HMAC-SHA256 signature verification on checkout (`RazorpayService::verifyCheckoutSignature`) and webhooks (`WebhookController::razorpay`, CSRF-exempt only for `/webhooks/razorpay`)
  - Time-limited signed URLs (`30` minutes) + active `Entitlement` check (`DownloadController`) + 64 KB chunked streaming from Google Drive (`openFileStream`) with zero local server storage

---

## 4. Verified Security Test Results (Local Staging)

All verification commands below were executed against the hardened codebase after the final edit:

- `composer audit --no-interaction`: **0 security vulnerability advisories**
- `npm audit --audit-level=moderate`: **0 vulnerabilities** (`170` total dependencies audited)
- `npx tsc --noEmit`: **0 TypeScript errors**
- `npm run build`: **Succeeded** (`public/build/assets/app-BIljrhNB.js`, `app-Dv7bvc3B.css`)
- `php artisan test`: **24 tests passed, 338 assertions** (including `SecurityHardeningTest`, `AdminTwoFactorTest`, `UserAndAdminDashboardsTest`, `GoogleDriveIntegrationTest`, `EmailAndInvoicePdfTest`, and `OltagEcommerceJourneysTest`)

---

## 5. Document Privacy & Client-Side Security Verification

- **Oltag Digital Storefront (`oltagdigital.com`):**
  - Buyer PDF invoices (`InvoicePdfService`) are generated in-memory via DomPDF and streamed directly in the HTTP response or email attachment — no temporary invoice files are written to public storage.
  - Purchased digital downloads are stored privately in Google Drive (`oltag assets`) and streamed through signed, authenticated routes (`DownloadController`) without exposing raw Google Drive URLs or credentials to the browser bundle.
  - Confirmed zero backend secrets (`GOOGLE_DRIVE_CLIENT_SECRET`, `RAZORPAY_KEY_SECRET`, `MAIL_PASSWORD`, `APP_KEY`) exist inside `resources/js/`.
- **Separate PDF Tools App (`pdf.oltagdigital.com`):**
  - Resides in a separate repository outside this workspace; verify client-side PDF Web Workers, Blob URL revocation, decompression bomb limits, and no-analytics-exfiltration directly in that repository before enabling any shared origins.

---

## 6. AI Agent & Automated Bot Protection Report

- **Global Path & Payload Interception (`BotAndAiProtectionMiddleware`):**
  - Blocks and logs traversal (`../`, `%2e%2e`, `%00`), sensitive file probes (`.env`, `.git`, `composer.json`, `.sql`, `.sqlite`, `.log`, `wp-login.php`, `phpmyadmin`), and SQLi/XSS query payloads with `403`.
- **Automated Agent & Scraper Controls:**
  - Blocks known headless browsers, CLI clients, and AI crawlers (`GPTBot`, `ClaudeBot`, `CCBot`, `Bytespider`, `PerplexityBot`, `curl`, `python-requests`, `playwright`, `puppeteer`, `sqlmap`, `nikto`, etc.) from `/admin/*`, `/checkout/*`, `/cart/*`, `/dashboard`, `/user`, `/my-downloads`, `/orders/*`, `/downloads/*`, `/two-factor-challenge`.
  - Preserves legitimate search engine bots (`Googlebot`, `Bingbot`, etc.) on public storefront GET routes while enforcing `X-Robots-Tag: noindex, nofollow` on private/admin pages.
- **Adaptive Rate Limiting & Turnstile:**
  - Sliding-window per-IP throttle (`180 req/min` global adaptive limit) + `throttle:auth` (`8/min` per email+IP), `throttle:commerce` (`30/min`), `throttle:admin` (`90/min`).
  - Optional Cloudflare Turnstile verification (`TurnstileService`) integrated on `/login`, `/admin/login`, `/register`, and `/support`.
- **AI Coding Agent Governance:**
  - Production deployments, DNS changes, and destructive operations require explicit human approval; `.env` is gitignored and secret scanning runs in `.github/workflows/security.yml`.

---

## 7. Cloudflare & Hostinger Security Checklist (Manual / Approval-Gated)

*No DNS or hosting infrastructure changes were modified automatically.* Verify/enable these controls in Cloudflare and Hostinger hPanel:

- [ ] **Cloudflare SSL/TLS:** Set encryption mode to **Full (Strict)**, enable **Always Use HTTPS**, and enable **Automatic HTTPS Rewrites**.
- [ ] **Cloudflare WAF & DDoS:** Enable Cloudflare Managed Ruleset + OWASP Core Ruleset, **Bot Fight Mode**, and **Under Attack Mode** readiness.
- [ ] **Cloudflare Turnstile:** Create a Turnstile widget for `oltagdigital.com` and add `TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` to Hostinger `/public_html/.env`.
- [ ] **Origin Server Protection:** Restrict origin HTTP/HTTPS access or enable Cloudflare Authenticated Origin Pulls; disable FTP if unused; keep SSH key-only on port `65002`.
- [ ] **Hostinger `.env` Production Flags:** Ensure `APP_ENV=production`, `APP_DEBUG=false`, `SESSION_SECURE_COOKIE=true`, and `SESSION_ENCRYPT=true` in `/public_html/.env`.
- [ ] **Hostinger File Permissions:** Keep `.env` at `600`/`640`, directories `755`, files `644`, and `Disable Directory Indexing` active in `.htaccess` (`Options -Indexes`).

---

## 8. Backup & Rollback Plan

1. **Before Every Production Deploy:**
   - Tag the current production commit in Git (`git tag pre-deploy-YYYYMMDD-HHMM`) and export a compressed MySQL dump (`mysqldump ... | gzip > ~/backups/oltag_db_YYYYMMDD.sql.gz`, stored outside `public_html` with `chmod 600`).
   - Back up `/public_html/.env` securely offline (never commit to Git).
2. **Rollback Procedure:**
   - **Code Rollback:** `git checkout <previous-tag>` → `composer install --no-dev --optimize-autoloader` → re-upload previous `public/build/` → `/opt/alt/php85/usr/bin/php artisan optimize:clear && php artisan route:cache && php artisan view:cache`.
   - **Database Rollback:** Only roll back migrations if needed (`php artisan migrate:rollback --step=1`), or restore from encrypted MySQL backup (`gunzip < backup.sql.gz | mysql ...`).

---

## 9. Remaining Security Risks

1. **Separate `pdf.oltagdigital.com` Codebase:** Located in `/public_html/pdf` (separate repository) and not audited at code level in this pass.
2. **Admin MFA Enforcement:** TOTP 2FA is implemented and ready in `/admin/settings`; ensure every admin account (`role = admin`) has 2FA confirmed active.
3. **Google OAuth App Verification:** While Google Cloud OAuth consent screen is in Testing/Unverified status, only approved test users can authorize Drive; ensure only trusted admin accounts are authorized.
4. **Cloudflare Edge Controls:** Cloudflare WAF, Turnstile keys, and Full (Strict) SSL require configuration in the Cloudflare dashboard.

---

## 10. Long-Term Security Maintenance Roadmap

- **Weekly:** Review `/admin/security` audit logs and `olltagdigital@gmail.com` alert emails; verify automated backups.
- **Monthly:** Run `composer audit` & `npm audit`; review Hostinger PHP 8.5 & SSL certificate status; rotate any temporary credentials if staff access changes.
- **Quarterly:** Rotate Gmail App Password / Google OAuth client secret if needed; review Razorpay webhook delivery logs; test backup restoration in a staging environment.
- **On Every PR / Release:** Require `.github/workflows/security.yml` CI checks (`composer audit`, `npm audit`, secret scan, TypeScript, Vite build, and 24+ PHPUnit security & functional tests) to pass before merging to `main`.

---

## Incident Response Quick Reference

- **Suspected Admin Compromise:** Log into `/admin/settings` → change admin password immediately → **Disable & Re-enroll 2FA** (regenerates secret & invalidates old recovery codes) → inspect `/admin/security` and `/admin/users` → invalidate sessions (`DELETE FROM sessions` in DB).
- **Suspected Credential Leak:** Rotate compromised keys immediately in Google Cloud Console, Razorpay Dashboard, or Google Account App Passwords, update `/public_html/.env`, and run `php artisan config:clear`.
