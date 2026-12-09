# Oltag Digital — Digital Product E-Commerce Platform

Built with **Laravel 13**, **React**, **TypeScript**, **Inertia.js**, **Tailwind CSS v4**, and **MySQL** (with SQLite support for quick local preview).

---

## Local Preview Instructions

1. **Install dependencies** (already installed in this workspace):
   ```sh
   composer install
   npm install
   ```
2. **Environment**:
   - Local `.env` is pre-configured with SQLite (`DB_CONNECTION=sqlite`) and `RAZORPAY_SIMULATOR_ENABLED=true`.
   - Ensure `php.ini` has `pdo_sqlite`, `pdo_mysql`, `fileinfo`, `gd`, and `zip` enabled.
3. **Migrate, link storage, and seed demo catalog**:
   ```sh
   php artisan migrate
   php artisan storage:link
   php artisan db:seed
   ```
4. **Build frontend & start the local server**:
   ```sh
   npm run build
   php artisan serve
   ```
5. **Open in browser**:
   - Storefront: `http://127.0.0.1:8000`
   - Admin Dashboard: `http://127.0.0.1:8000/admin`

---

## Creating the Store Owner Account

Never hardcode production credentials. Create or promote the store owner account safely using:

```sh
php artisan oltag:create-owner
```

Or non-interactively:

```sh
php artisan oltag:create-owner --name="Oltag Owner" --email="owner@oltagdigital.in" --password="YourStrongPassword123!"
```

*(In `local` / `testing` environments, `DatabaseSeeder` also seeds clearly labelled demo accounts: `owner@oltagdigital.test` / `OltagDemoAdmin!2026` and `customer@oltagdigital.test` / `OltagDemoUser!2026`.)*

---

## Hostinger Deployment Guide (Shared / Cloud / VPS)

1. **Create a MySQL database** in Hostinger hPanel and copy the database name, username, password, and host (`127.0.0.1` or Hostinger's MySQL host).
2. **Upload the project** (or deploy via Git) outside `public_html`, and point the domain's document root to `public/` (or symlink `public_html` -> `public`).
3. **Configure `.env`** from `.env.example`:
   - Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://oltagdigital.in`
   - Set `DB_CONNECTION=mysql` and your Hostinger MySQL credentials
   - Set `MAIL_MAILER=smtp` with Hostinger SMTP (`smtp.hostinger.com`, port `465`)
   - Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `RAZORPAY_SIMULATOR_ENABLED=false`
4. **Run production setup**:
   ```sh
   composer install --no-dev --optimize-autoloader
   npm ci && npm run build
   php artisan key:generate
   php artisan migrate --force
   php artisan storage:link
   php artisan oltag:create-owner
   php artisan config:cache && php artisan route:cache && php artisan view:cache
   ```
5. **Configure Razorpay Webhook**:
   - In Razorpay Dashboard → Webhooks, add `https://oltagdigital.in/webhooks/razorpay`
   - Subscribe to `payment.captured`, `order.paid`, `payment.failed`, and `refund.processed`
   - Copy the webhook secret into `RAZORPAY_WEBHOOK_SECRET`.
6. **Cron / Scheduler** (for scheduled product launches):
   - Add `* * * * * cd /path/to/app && php artisan schedule:run >> /dev/null 2>&1` in Hostinger Cron Jobs.
