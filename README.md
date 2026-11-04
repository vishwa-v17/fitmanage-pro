# FitManage Pro — Permanent Gym Membership and Fee Management System

**FitManage Pro** is a production-ready, full-stack gym membership and fee management platform engineered for gym owners and fitness club administrators. It features persistent relational storage in PostgreSQL (Neon / Render / AWS RDS), Argon2id security hashing, automatic calendar-month membership expiry tracking, flexible payment retention policies (Mode A vs Mode B), thermal and PDF receipt generation, and one-click WhatsApp and Gmail communication reminders.

---

## 1. System Architecture

```
┌────────────────────────────────────────────────────────┐
│             FRONTEND (Vercel Deployment)              │
│  React 19 • TypeScript • Tailwind CSS • Vite • Recharts│
└───────────────────────────┬────────────────────────────┘
                            │ REST API (Bearer / HttpOnly Cookie)
                            ▼
┌────────────────────────────────────────────────────────┐
│             BACKEND (Render Web Service)               │
│      Python FastAPI • Pydantic v2 • SQLAlchemy ORM      │
│     Argon2id Hashing • Alembic Schema Migrations       │
└─────────────┬────────────────────────────┬─────────────┘
              │ Relational Data            │ Photos
              ▼                            ▼
┌──────────────────────────┐  ┌──────────────────────────┐
│   NEON POSTGRESQL (Free) │  │  CLOUDINARY STORAGE (Free│
│  - Admins (Argon2id hash)│  │  - Member Profile Photos │
│  - Gym Settings          │  │  - 5MB Size Validation   │
│  - Membership Plans      │  │  - JPEG/PNG/WebP Checks  │
│  - Members (Soft Delete) │  │  - Permanent HTTPS URLs  │
│  - Renewal Audit Periods │  └──────────────────────────┘
│  - Financial Payments    │
│  - Immutable Audit Logs  │
└──────────────────────────┘
```

---

## 2. Technology Stack & Zero-Cost Cloud Infrastructure

| Layer | Technology | Free-Tier Platform | Key Features & Guarantees |
|---|---|---|---|
| **Frontend** | React 19, TypeScript, Tailwind CSS, Vite, Recharts, Lucide Icons | **Vercel Hobby** | Global edge CDN, responsive on mobile/tablet/desktop, client routing with `vercel.json` SPA rewrites |
| **Backend** | Python 3.11+, FastAPI, SQLAlchemy 2.0 ORM, Pydantic v2, Alembic | **Render Web Service** | RESTful JSON API, Argon2id security, automated health checks (`/health`), ReportLab PDF generation |
| **Database** | PostgreSQL 16 with Connection Pooling (`-pooler`) | **Neon PostgreSQL Free** | **Permanent SSD storage** (no 30-day expiration), SSL mode, automated point-in-time recovery |
| **Photo Storage**| Cloudinary Python SDK (`cloudinary>=1.41.0`) | **Cloudinary Free Tier** | 25 Monthly Credits (~25 GB managed storage), fast CDN delivery, secure server-side validation |
| **Source Code** | Git & GitHub | **GitHub Free Private** | Unlimited private repos, CI/CD automated deployment webhooks |

---

## 3. Sidebar Navigation Views (11 Dedicated Views)

FitManage Pro features 11 dedicated views built specifically for gym administrators:

1. **Dashboard**: High-level KPI metrics (active members, expiring soon, expired, monthly revenue, pending balance), revenue charts (Recharts), and quick-action shortcuts.
2. **Members Directory**: Searchable, filterable member directory with avatars, active plans, contact details, status badges, and CSV export.
3. **Membership Plans**: Plan management with duration in calendar months (1 Month, 3 Months, 6 Months, 1 Year), pricing, active subscriber counts, and custom plan creator.
4. **Payments Ledger**: Real-time payment transactions ledger, receipt generator, printable thermal receipts, and downloadable binary PDF invoices.
5. **Renewals Hub**: Dedicated renewals dashboard with search, days-until-expiry badges, and one-click renewal modal triggers.
6. **Expiring Soon**: Filtered view showing members expiring within 7 days, complete with one-click WhatsApp and Gmail payment reminders.
7. **Expired Members**: Track members whose plans have lapsed, with direct renewal and follow-up tools.
8. **Outstanding Payments**: Dedicated collection tracker highlighting members with pending balances and quick payment recording.
9. **Reports & Analytics**: Financial analytics with collections breakdown charts, payment method distribution, collections CSV export, member list CSV export, and immutable audit trail.
10. **Settings**: Configuration for gym branding, currency (₹ INR), timezone (`Asia/Kolkata`), WhatsApp reminder templates, and **Payment History Retention Policy (Mode A vs Mode B)**.
11. **Logout**: Secure session termination clearing client authorization tokens while preserving all database records.

---

## 4. Payment History Retention Modes

FitManage Pro introduces configurable **Payment History Retention Modes** to accommodate varying accounting practices:

### Mode A – Current Cycle Only (Recommended & Default)
- **Lifecycle Behavior**: Only settled payments (`balance_due == 0`) from the member's *active* membership cycle are retained in the payments ledger.
- **Atomic Renewal Transaction**: Upon successful membership renewal, settled payments from previous cycles are permanently removed in a single atomic database transaction.
- **Financial Protection (Zero Debt Loss)**: If a member has an outstanding balance (`balance_due > 0`), the backend **blocks** renewal with HTTP 400 unless the admin explicitly carries the balance forward into the new cycle. Unsettled debts are never silently purged.
- **Monotonic Receipt Sequence**: Receipt numbers (`FMP-2026-0001`, `0002`, etc.) are generated from a persistent counter on `GymSettings`, guaranteeing strict monotonicity and uniqueness without collision even when older payment rows are purged.
- **Permanent Renewal Period History**: The member's `membership_periods` (start date, expiry date, locked plan fee, status) and `audit_logs` are preserved permanently.

### Mode B – Keep Full Payment History
- **Lifecycle Behavior**: Retains every payment transaction, renewal cycle, and receipt indefinitely.
- Ideal for accounting audits and historical tax compliance.

### Safe Policy Switching
- Toggling between Mode A and Mode B in **Settings** requires an explicit confirmation modal with financial impact warnings. Every switch is immutably recorded in the `audit_logs` table.

---

## 5. Critical Data Persistence & Long-Term Retention Policy

FitManage Pro was built with data preservation as the highest priority. All administrator accounts, member records, uploaded photos, membership plans, payment transactions, renewal history, and gym settings remain stored indefinitely unless an authorized administrator explicitly requests their deletion.

### Zero Automatic Deletion Policy
The application **NEVER** automatically deletes data based on:
- Admin logout.
- Login session expiration.
- 30 minutes of inactivity.
- 2 days of inactivity.
- 1 month of inactivity.
- 6 months of inactivity.
- 1 year of inactivity.
- Multi-year inactivity.
- Membership expiration.
- A member not visiting the gym.
- Website restart or redeployment.

### Architectural Retention Mechanisms:
1. **Session Independence**: Database records are completely decoupled from admin authentication tokens and session lifecycles. Token expiration merely invalidates client authorization (returning HTTP 401); it never alters or purges PostgreSQL records.
2. **Persistent Production PostgreSQL Storage**: All entities (admins, members, plans, renewal audit periods, payments, settings) are persisted directly to relational tables with foreign keys and database transactions.
3. **No Automatic TTL or Background Purges**: There are zero TTL rules, cron cleanup tasks, or automatic deletion scripts configured in the codebase.
4. **Accessible Expired Memberships & Financial Ledgers**: Expired memberships remain fully queryable under expired filters. Their entire payment history and printable/PDF receipts remain accessible indefinitely.
5. **Soft Deletions (Archival)**: Ordinary member removal uses soft-deletion (`is_archived = True`, with a mandatory reason). Associated membership periods and payments are permanently retained and can be unarchived at any time.
6. **Relational Protection**: Foreign keys use `ondelete='RESTRICT'`, actively preventing any deletion of members or plans that have associated financial payments or membership history.
7. **Persistent Object Storage for Photos**: Profile photos are uploaded to Cloudinary (or S3-compatible storage), with durable URLs recorded in PostgreSQL. Photos do not rely on ephemeral deployment filesystems.
8. **Startup & Deployment Safety**: Application startup hooks execute `CREATE TABLE IF NOT EXISTS` via SQLAlchemy and Alembic migrations. They **never** drop, truncate, or re-create production tables upon boot or redeployment.
9. **Automated Backups & Point-in-Time Recovery**: Includes automated database backup utilities (`backend/backup_db.py`) and verified disaster recovery restoration (`backend/restore_db.py`).

---

## 6. Local Installation and Setup

### Prerequisites
- Node.js (v18+) & npm
- Python (3.11+)

### 1. Setup Backend
```bash
# Navigate to project root
cd "e:/gym fess management"

# Activate Python Virtual Environment
# Windows:
backend\venv\Scripts\activate
# Linux/macOS:
source backend/venv/bin/activate

# Install backend dependencies
pip install -r backend/requirements.txt

# Run Database Migrations
alembic upgrade head
```

### 2. Setup Frontend
```bash
cd frontend
npm install
```

### 3. Running Development Servers
In terminal 1 (Backend):
```bash
uvicorn backend.app.main:app --reload --port 8000
```
Interactive API documentation live at: `http://127.0.0.1:8000/docs`

In terminal 2 (Frontend):
```bash
cd frontend
npm run dev
```
Frontend live at: `http://localhost:5173`

---

## 7. Verified Acceptance Test Results (36 / 36 Tests Passing 100%)

FitManage Pro includes a comprehensive automated test suite covering all functional, architectural, persistence, and financial requirements:

### Suite 1: Core API & Features (`test_api.py` — 13 Tests)
- `test_01_create_initial_admin`: **PASSED** (Registration, locks public registration)
- `test_02_logout_and_login`: **PASSED** (Secure authentication, password verification)
- `test_03_unauthorized_access_blocked`: **PASSED** (Protected routes reject unauthenticated requests)
- `test_04_membership_plans`: **PASSED** (Default seeding, custom plan creation)
- `test_05_add_member_and_persist`: **PASSED** (Member creation, photo assignment, initial plan & payment)
- `test_06_calendar_month_arithmetic`: **PASSED** (Leap year and month-end boundary calculations)
- `test_07_status_calculations`: **PASSED** (Active, Expiring Soon within 7 days, Expired)
- `test_08_whatsapp_and_email_reminders`: **PASSED** (Official `wa.me` links & mailto generation)
- `test_09_renewal_preserves_history`: **PASSED** (Renewals extend seamlessly, all periods preserved)
- `test_10_payment_receipt_and_pdf`: **PASSED** (Printable receipt JSON and binary PDF download)
- `test_11_archive_and_unarchive_preserves_records`: **PASSED** (Soft delete preserves financial history)
- `test_12_dashboard_summary`: **PASSED** (Real database calculations for KPIs and charts)
- `test_13_database_backup_and_recovery`: **PASSED** (Backup and restoration verification)

### Suite 2: Data Persistence & Lifecycle Verification (`test_persistence_lifecycle.py` — 8 Tests)
- `test_scenario_01_admin_creates_account_and_logs_in`: **PASSED**
- `test_scenario_02_and_03_add_10_members_plans_and_payments`: **PASSED** (10 members with photos, mobile numbers, and payments)
- `test_scenario_04_and_05_logout_wait_30_mins_and_relogin_verification`: **PASSED** (30-min expired session blocked, re-login verifies all 10 members intact)
- `test_scenario_06_and_07_logout_return_after_2_days_verification`: **PASSED** (2-day expired session blocked, re-login verifies all 10 members intact)
- `test_scenario_08_restart_backend_server_and_repeat_verification`: **PASSED** (Connection pool disposed, fresh server started, all 10 members and payments intact)
- `test_scenario_09_redeploy_website_preserves_records`: **PASSED** (Redeploy startup verified without table loss)
- `test_scenario_10_verify_admin_account_and_password_hash_stored`: **PASSED** (Argon2id hash verification and SQL row verification)
- `test_scenario_11_automated_backup_and_recovery_verification`: **PASSED** (Full backup restored into clean instance, exact records verified)

### Suite 3: Mandatory Long-Term Data Retention Policy (`test_long_term_retention.py` — 8 Tests)
- `test_01_no_scheduled_auto_deletion_or_ttl_rules`: **PASSED** (Verified schema integrity, absence of TTL rules, non-cascade foreign keys)
- `test_02_create_initial_admin_and_seed_comprehensive_records`: **PASSED** (Seeded admin, plans, members with object storage photos, and payments)
- `test_03_inactivity_simulation_30m_2d_1mo_6mo_1yr_3yr`: **PASSED** (Verified 0 records deleted across simulated inactivity of 30m, 2d, 1mo, 6mo, 1yr, 3yr; verified admin re-login and 100% record retrieval)
- `test_04_expired_memberships_remain_stored_and_accessible_indefinitely`: **PASSED** (Expired memberships remain fully accessible along with payment receipts and PDF downloads)
- `test_05_soft_deletion_archival_preserves_records_and_history`: **PASSED** (Soft delete preserves financial transactions and allows clean unarchival)
- `test_06_persistent_object_storage_photo_url_retention`: **PASSED** (Permanent object storage URLs persist across reboots)
- `test_07_startup_and_redeploy_safety_never_resets_tables`: **PASSED** (Simulated 5 successive boot cycles with non-destructive DDL)
- `test_08_database_backup_and_recovery_verification`: **PASSED** (Automated backup created, disaster recovery database restored, 100% data fidelity verified)

### Suite 4: Payment Retention Modes & Financial Protections (`test_payment_retention_modes.py` — 7 Tests)
- `test_01_setup_admin_and_plans`: **PASSED** (Initial setup, default `CURRENT_CYCLE_ONLY` mode verified)
- `test_02_mode_a_current_cycle_only_lifecycle`: **PASSED** (Verified 4 consecutive monthly renewal cycles: Jan -> Feb -> Mar -> Apr; confirmed older settled payment rows are deleted while only the active cycle payment is retained; confirmed all 4 membership periods are preserved; confirmed receipt sequence increments monotonically without collision)
- `test_03_financial_protection_unpaid_balance_not_deleted`: **PASSED** (Confirmed renewal fails with HTTP 400 if member has outstanding debt without carry-forward confirmation; confirmed unpaid balance records are never purged)
- `test_04_member_isolation_in_mode_a`: **PASSED** (Confirmed renewing Member A does not affect payments of Member B)
- `test_05_mode_b_keep_full_payment_history`: **PASSED** (Switched to Mode B, performed renewal, confirmed all historical payment transactions retained)
- `test_06_photo_deletion_endpoint`: **PASSED** (Confirmed Cloudinary photo deletion endpoint clears URL and invokes storage removal)
- `test_07_reports_summary_and_csv_export`: **PASSED** (Verified collections summary, audit logs, and downloadable CSV spreadsheets)

---

## 8. Cloud Deployment Guide

For complete, step-by-step instructions on deploying FitManage Pro to **Neon PostgreSQL**, **Cloudinary**, **Render**, and **Vercel** with zero hosting costs, see:

📖 **[Deployment Guide (deployment-guide.md)](file:///e:/gym%20fess%20management/deployment-guide.md)**
