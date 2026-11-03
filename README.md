# FitManage Pro — Permanent Gym Membership and Fee Management System

**FitManage Pro** is a production-ready, full-stack gym membership and fee management platform designed for real-world gym owners and fitness club administrators. It features persistent relational storage in PostgreSQL, Argon2id security hashing, automatic calendar-month membership expiry tracking, payment tracking, thermal and PDF receipt generation, and one-click WhatsApp and Gmail communication reminders.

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
│   MANAGED POSTGRESQL     │  │ PERSISTENT OBJECT STORAGE│
│ (Render / RDS / Neon)    │  │ (AWS S3 / Cloudflare R2) │
│ - Admins (Argon2id hash) │  │ - Member Profile Photos  │
│ - Gym Settings           │  │ - 5MB Size Validation    │
│ - Membership Plans       │  │ - MIME Type Verification │
│ - Members (Soft Delete)  │  └──────────────────────────┘
│ - Renewal Audit Periods  │
│ - Financial Payments     │
└──────────────────────────┘
```

---

## 2. Technology Stack

- **Frontend**:
  - React 19 with Vite 8
  - TypeScript (Strict typing)
  - Tailwind CSS v4
  - Lucide React Icons
  - Recharts (Interactive Monthly Revenue Bar Chart & Membership Donut Chart)
  - Date-fns for calendar manipulations
- **Backend**:
  - Python 3.11+ / 3.14 with FastAPI
  - SQLAlchemy 2.0 ORM with connection pooling & pool pre-ping
  - Pydantic v2 data validation schemas
  - Argon2id modern password hashing (`argon2-cffi`)
  - PyJWT for encrypted session authorization
  - Alembic for database version migrations
  - ReportLab for downloadable PDF receipt generation
  - Boto3 for S3-compatible persistent object storage
- **Database**:
  - Managed PostgreSQL (Production) / Persistent SQLite (Local Development)
- **Deployment Targets**:
  - Frontend: Vercel (SPA rewrite rules configured)
  - Backend: Render Web Service (`render.yaml`)
  - Database: Render Managed PostgreSQL with automated backups
  - Storage: Persistent S3-compatible bucket (AWS S3, Cloudflare R2, MinIO)

---

## 3. Critical Data Persistence & Long-Term Retention Policy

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
7. **Persistent Object Storage for Photos**: Profile photos are uploaded to S3-compatible persistent storage (AWS S3, Cloudflare R2), with durable URLs recorded in PostgreSQL. Photos do not rely on ephemeral deployment filesystems.
8. **Startup & Deployment Safety**: Application startup hooks execute `CREATE TABLE IF NOT EXISTS` via SQLAlchemy and Alembic migrations. They **never** drop, truncate, or re-create production tables upon boot or redeployment.
9. **Automated Backups & Point-in-Time Recovery**: Includes automated database backup utilities (`backend/backup_db.py`) and verified disaster recovery restoration (`backend/restore_db.py`).

---

## 4. Local Installation and Setup

### Prerequisites
- Node.js (v18+) & npm
- Python (3.10+)

### 1. Clone & Setup Backend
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
API Documentation will be live at: `http://127.0.0.1:8000/api/docs`

In terminal 2 (Frontend):
```bash
cd frontend
npm run dev
```
Frontend will be live at: `http://localhost:5173`

---

## 5. Initial Administrator Setup

For security, public administrator sign-up is locked once an initial administrator is created.

### Option A: Web Interface
1. Open `http://localhost:5173` in your browser.
2. The system detects that no administrator is registered and presents an **Initial Setup Required** banner.
3. Click **Create Administrator Account** (or visit `/register-initial`).
4. Enter your name, email, and strong password (min. 8 characters).
5. Once registered, public signups are permanently disabled.

### Option B: CLI Setup Script (Recommended for Production)
```bash
python backend/create_initial_admin.py
```
Prompts for Administrator Name, Email, and Password with hidden prompt.

---

## 6. Automated Backup and Recovery Guide

### Automated Backups
On managed PostgreSQL (such as Render PostgreSQL, AWS RDS, Neon), automated daily backups are enabled by default on paid/starter tiers.

For custom scheduled backups or manual export:
```bash
python backend/backup_db.py
```
- For PostgreSQL: Uses `pg_dump` with custom compressed archive format into `backend/backups/`.
- For SQLite: Safely copies database file to `backend/backups/`.

### Restoration Procedure
To restore a backup into the database:
```bash
python backend/restore_db.py <path_to_backup_file>
```
*Note: Before restoring in production, always test against a separate staging or test database first.*

### Backup Retention & Disaster Recovery Policy
- **Frequency**: Daily automated snapshot at 00:00 UTC.
- **Retention Period**: 7 days for Starter tiers; 30 days for Standard/Pro tiers with Point-In-Time-Recovery (PITR).
- **RPO (Recovery Point Objective)**: Maximum 24 hours (or seconds if PITR is active).
- **RTO (Recovery Time Objective)**: < 15 minutes.

---

## 7. Production Deployment Instructions

### Deploying Database & Backend to Render
1. Push this repository to GitHub.
2. Sign in to [Render](https://render.com).
3. Click **New +** → **Blueprint** and connect your GitHub repository.
4. Render will read `render.yaml` and provision:
   - A managed PostgreSQL database (`fitmanage-postgres`).
   - A Python web service (`fitmanage-backend`) connected via `DATABASE_URL`.
5. Set environment variables in the Render dashboard:
   - `FRONTEND_URL`: URL of your Vercel deployment (e.g. `https://fitmanage-pro.vercel.app`).
   - `PHOTO_STORAGE_BUCKET`, `PHOTO_STORAGE_ACCESS_KEY`, `PHOTO_STORAGE_SECRET_KEY` (if using AWS S3 / Cloudflare R2).

### Deploying Frontend to Vercel
1. Sign in to [Vercel](https://vercel.com).
2. Click **Add New...** → **Project** and select your GitHub repository.
3. Set **Root Directory** to `frontend`.
4. In Environment Variables, set:
   - `VITE_API_URL`: Your Render backend URL (e.g. `https://fitmanage-backend.onrender.com/api`).
5. Click **Deploy**. Vercel will build the Vite React application and apply SPA route rewrites configured in `vercel.json`.

---

## 8. Verified Acceptance Test Results

All test suites passed 100%:

### Suite 1: Core API & Features (`test_api.py`)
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

### Suite 2: Data Persistence & Lifecycle Verification (`test_persistence_lifecycle.py`)
- `test_scenario_01_admin_creates_account_and_logs_in`: **PASSED**
- `test_scenario_02_and_03_add_10_members_plans_and_payments`: **PASSED** (10 members with photos, mobile numbers, and payments)
- `test_scenario_04_and_05_logout_wait_30_mins_and_relogin_verification`: **PASSED** (30-min expired session blocked, re-login verifies all 10 members intact)
- `test_scenario_06_and_07_logout_return_after_2_days_verification`: **PASSED** (2-day expired session blocked, re-login verifies all 10 members intact)
- `test_scenario_08_restart_backend_server_and_repeat_verification`: **PASSED** (Connection pool disposed, fresh server started, all 10 members and payments intact)
- `test_scenario_09_redeploy_website_preserves_records`: **PASSED** (Redeploy startup verified without table loss)
- `test_scenario_10_verify_admin_account_and_password_hash_stored`: **PASSED** (Argon2id hash verification and SQL row verification)
- `test_scenario_11_automated_backup_and_recovery_verification`: **PASSED** (Full backup restored into clean instance, exact records verified)

### Suite 3: Mandatory Long-Term Data Retention Policy (`test_long_term_retention.py`)
- `test_01_no_scheduled_auto_deletion_or_ttl_rules`: **PASSED** (Verified schema integrity, absence of TTL rules, non-cascade foreign keys)
- `test_02_create_initial_admin_and_seed_comprehensive_records`: **PASSED** (Seeded admin, plans, members with S3 photos, and payments)
- `test_03_inactivity_simulation_30m_2d_1mo_6mo_1yr_3yr`: **PASSED** (Verified 0 records deleted across simulated inactivity of 30m, 2d, 1mo, 6mo, 1yr, 3yr; verified admin re-login and 100% record retrieval)
- `test_04_expired_memberships_remain_stored_and_accessible_indefinitely`: **PASSED** (Expired memberships remain fully accessible along with payment receipts and PDF downloads)
- `test_05_soft_deletion_archival_preserves_records_and_history`: **PASSED** (Soft delete preserves financial transactions and allows clean unarchival)
- `test_06_persistent_object_storage_photo_url_retention`: **PASSED** (Permanent S3 object storage URLs persist across reboots)
- `test_07_startup_and_redeploy_safety_never_resets_tables`: **PASSED** (Simulated 5 successive boot cycles with non-destructive DDL)
- `test_08_database_backup_and_recovery_verification`: **PASSED** (Automated backup created, disaster recovery database restored, 100% data fidelity verified)

---

## 9. Known Hosting Plan Limitations & Paid Services Notice

- **Render Free PostgreSQL vs Starter**: Free databases on Render expire and are deleted after 30 days of inactivity. **For a real gym with permanent records, the paid Render PostgreSQL Starter plan ($7/mo) or AWS RDS / Neon is required.**
- **Object Storage**: Free tiers of AWS S3 (5GB free for 12 months) or Cloudflare R2 (10GB free permanently with $0 egress) are ideal for member photo storage.

