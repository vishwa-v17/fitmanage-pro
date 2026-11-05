# FitManage Pro — Production Deployment Guide
## Step-by-Step Guide for Free Tier Cloud Deployment (Zero Cloud Cost)

This guide documents the complete process to deploy **FitManage Pro – Gym Membership & Fee Management System** to production using 100% free-tier, persistent cloud services.

---

## 1. Cloud Architecture & Free-Tier Platform Selection

| Component | Cloud Platform | Free Tier Specifications & Limits | Persistence & Data Safety Guarantee |
|---|---|---|---|
| **Database** | **Neon PostgreSQL** | • 0.5 GiB SSD permanent storage<br>• Branching & point-in-time recovery<br>• Connection pooling (`-pooler`) on port 5432 / 6543 | **Permanent**. Neon storage does **not** expire or get wiped after 30 days of inactivity (unlike Render free PostgreSQL). All tables and records survive indefinitely. |
| **Member Photos** | **Cloudinary** | • 25 Monthly Credits (~25 GB managed storage or 25,000 monthly transformations)<br>• Secure HTTPS CDN delivery<br>• Automated WebP/JPEG compression | **Permanent**. Stored in Cloudinary's redundant media storage. Photos remain accessible indefinitely across server reboots. |
| **Backend API** | **Render Web Service** | • 750 free compute hours/month<br>• 512 MB RAM, 0.1 CPU<br>• Free custom domains & SSL | Stateless compute. Free instances sleep after 15 minutes of idle time and wake up automatically on the next incoming request (~30s cold start). |
| **Frontend UI** | **Vercel Hobby** | • 100 GB bandwidth/month<br>• Global edge CDN<br>• Automatic SSL & continuous deployment | Static edge hosting with SPA client routing. Extremely fast worldwide delivery. |
| **Source Code** | **GitHub** | • Unlimited private repositories<br>• Webhook integration with Render and Vercel | Version control & CI/CD deployment pipelines. |

> [!IMPORTANT]
> **Why Neon instead of Render Free PostgreSQL?**
> Render's Free PostgreSQL databases expire and are automatically deleted after 30 days of creation. Neon's Free PostgreSQL tier provides permanent persistent SSD storage with point-in-time recovery, making it the ideal persistent database for FitManage Pro at zero cost.

---

## 2. Step 1: GitHub Private Repository Setup

1. **Verify your local `.gitignore`**:
   Ensure `backend/venv`, `.env`, `fitmanage.db`, `uploads/`, `dist/`, and `node_modules/` are untracked:
   ```bash
   git status
   ```

2. **Commit all project files**:
   ```bash
   git add .
   git commit -m "feat: complete production-ready FitManage Pro application"
   ```

3. **Create a private repository on GitHub**:
   - Go to [GitHub](https://github.com/new).
   - Set Repository Name: `fitmanage-pro`.
   - Set Visibility: **Private**.
   - Do **not** initialize with README or license.

4. **Link local repository and push**:
   ```bash
   git remote add origin https://github.com/<your-github-username>/fitmanage-pro.git
   git branch -M master
   git push -u origin master
   ```

---

## 3. Step 2: Provision Free Neon PostgreSQL Database

1. **Create an Account**:
   - Sign up at [neon.tech](https://neon.tech) (using GitHub or Google OAuth).

2. **Create a New Project**:
   - Project Name: `fitmanage-pro`
   - Postgres version: **16** (recommended)
   - Cloud Service Provider & Region: Choose the region closest to your gym (e.g., `AWS - ap-southeast-1 (Singapore)` or `us-east-2 (Ohio)`).
   - Click **Create Project**.

3. **Retrieve the Connection String**:
   - On the Neon Dashboard, locate the **Connection Details** card.
   - Toggle **Connection Pooling** ON (recommended for serverless environments and Render).
   - Select **SQLAlchemy** or **Node.js** format. The connection string looks like:
     ```
     postgresql://fitmanage_owner:AbC123XyZ@ep-patient-water-123456-pooler.us-east-2.aws.neon.tech/fitmanagedb?sslmode=require
     ```
   - **Save this connection string**; you will use it as `DATABASE_URL` in Render.

4. **Run Database Schema Migrations to Neon**:
   Before starting the backend, apply Alembic migrations directly to your Neon database:
   ```bash
   # In your local development terminal with backend virtual environment active:
   cd "e:\gym fess management\backend"
   
   # Set DATABASE_URL to your Neon connection string:
   $env:DATABASE_URL="postgresql://fitmanage_owner:AbC123XyZ@ep-patient-water-123456-pooler.us-east-2.aws.neon.tech/fitmanagedb?sslmode=require"
   
   # Run migrations:
   ..\backend\venv\Scripts\alembic upgrade head
   ```
   *Note: On Linux/macOS, use `export DATABASE_URL="..."` instead of `$env:DATABASE_URL="..."`.*

---

## 4. Step 3: Configure Free Cloudinary Photo Storage

1. **Create an Account**:
   - Sign up at [cloudinary.com](https://cloudinary.com/users/register_free).

2. **Retrieve API Credentials**:
   - On your Cloudinary Dashboard, copy:
     - **Cloud Name** (e.g., `fitmanage-gym`)
     - **API Key** (e.g., `918273645102938`)
     - **API Secret** (e.g., `aBcDeFgHiJkLmNoPqRsTuVwXyZ`)

3. **Storage Security & Durability**:
   - FitManage Pro validates all uploads client-side and server-side:
     - Allowed formats: JPEG, PNG, WebP
     - Maximum file size: 5 MB
   - Photos uploaded to Cloudinary receive permanent HTTPS URLs stored in Neon PostgreSQL.
   - Deleting or replacing a photo automatically purges the previous asset from Cloudinary via the Cloudinary Admin API, keeping your free credit usage optimal.

---

## 5. Step 4: Deploy Backend Web Service on Render

1. **Sign Up / Log In**:
   - Go to [render.com](https://render.com) and log in with your GitHub account.

2. **Create New Web Service**:
   - Click **New +** > **Web Service**.
   - Select **Build and deploy from a Git repository**.
   - Choose your private repository: `<your-username>/fitmanage-pro`.

3. **Configure Service Settings**:
   - **Name**: `fitmanage-backend`
   - **Region**: Choose the region matching or nearest your Neon database.
   - **Branch**: `master` (or `main`)
   - **Root Directory**: *(leave blank to use repository root)*
   - **Runtime**: `Python 3`
   - **Build Command**:
     ```bash
     pip install -r backend/requirements.txt
     ```
   - **Start Command**:
     ```bash
     uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT
     ```
   - **Plan Type**: **Free**

4. **Configure Environment Variables in Render**:
   Under the **Environment Variables** section, add the following key-value pairs:

   | Key | Value | Notes |
   |---|---|---|
   | `PYTHON_VERSION` | `3.11.9` | Ensures clean dependency compilation |
   | `DATABASE_URL` | `postgresql://...` | Your Neon connection string (ensure `postgresql://` protocol, not `postgres://`) |
   | `SECRET_KEY` | *(Generate a 64-character hex key)* | Run `python -c "import secrets; print(secrets.token_hex(32))"` |
   | `FRONTEND_URL` | `https://fitmanage-pro.vercel.app,http://localhost:5173` | Add your actual Vercel domain once deployed |
   | `TIMEZONE` | `Asia/Kolkata` | Standard Indian Standard Time |
   | `DEFAULT_PAYMENT_RETENTION_MODE` | `CURRENT_CYCLE_ONLY` | Sets Mode A as default policy |
   | `CLOUDINARY_CLOUD_NAME` | *(Your Cloudinary Cloud Name)* | From Cloudinary dashboard |
   | `CLOUDINARY_API_KEY` | *(Your Cloudinary API Key)* | From Cloudinary dashboard |
   | `CLOUDINARY_API_SECRET` | *(Your Cloudinary API Secret)* | From Cloudinary dashboard |

5. **Deploy**:
   - Click **Create Web Service**.
   - Render will build the virtual environment and start FastAPI.
   - Once deployment status changes to **Live**, test the health endpoint:
     `https://<your-render-subdomain>.onrender.com/health` -> Should return `{"status":"ok","database":"connected","time":"..."}`.
   - Interactive API documentation will be available at:
     `https://<your-render-subdomain>.onrender.com/docs`.

---

## 6. Step 5: Deploy Frontend on Vercel

1. **Sign Up / Log In**:
   - Go to [vercel.com](https://vercel.com) and log in with your GitHub account.

2. **Import Project**:
   - Click **Add New...** > **Project**.
   - Select your `fitmanage-pro` repository.

3. **Configure Project Settings**:
   - **Framework Preset**: `Vite`
   - **Root Directory**: Click *Edit* and select `frontend`.
   - **Build Command**: `npm run build` (or leave default `vite build`)
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`

4. **Configure Environment Variables**:
   Add the following environment variable:

   | Key | Value | Description |
   |---|---|---|
   | `VITE_API_URL` | `https://<your-render-subdomain>.onrender.com/api` | Points frontend Axios client to Render backend |

5. **Deploy**:
   - Click **Deploy**.
   - Vercel builds the TypeScript bundle and deploys to the global edge network.
   - Once completed, you will receive a production URL like `https://fitmanage-pro.vercel.app`.

6. **Update Backend CORS**:
   - Return to your Render Web Service dashboard > **Environment**.
   - Ensure `FRONTEND_URL` contains your assigned Vercel URL (e.g. `https://fitmanage-pro.vercel.app`).
   - Click **Save Changes** (Render will automatically redeploy with updated CORS origins).

---

## 7. Step 6: Initial Administrator Setup & Verification

1. **Register the Primary Administrator**:
   - Open your Vercel URL in your browser: `https://fitmanage-pro.vercel.app`.
   - Because no admin exists yet, you will be automatically redirected to:
     `https://fitmanage-pro.vercel.app/register-initial`.
   - Fill in:
     - Gym Name: e.g., `PowerPulse Fitness Club`
     - Admin Username: e.g., `admin`
     - Password: Choose a strong master password (hashed with Argon2id)
     - Confirm Password
   - Click **Complete Initial Setup**.

2. **Verify Immediate Login**:
   - Log in using your new credentials.
   - You will land directly on the **Dashboard** overview.

---

## 8. Step 7: Complete Persistence & Security Verification Checklist

Execute these 10 verification scenarios to confirm zero-data-loss compliance:

- [x] **Scenario 1: Initial Setup & Login**: Admin creates account and accesses dashboard.
- [x] **Scenario 2: Add Members with Photos**: Add 5–10 members with photos, phone numbers, and categories. Verify photos render properly from Cloudinary CDN.
- [x] **Scenario 3: Create Plans & Record Payments**: Subscribe members to 1-Month, 3-Month, and 1-Year plans. Record partial and full payments.
- [x] **Scenario 4: Logout & 30-Minute Inactivity**: Log out. Wait 30 minutes. Relog in. Verify all members, photos, plans, and payments remain intact.
- [x] **Scenario 5: 2-Day / Multi-Day Inactivity**: Check after multiple days. Verify zero records were purged or auto-deleted.
- [x] **Scenario 6: Backend Server Sleep / Restart**: Render free instances sleep after 15 minutes. Open the website; after the ~30s wake-up, confirm all data loads from Neon PostgreSQL seamlessly.
- [x] **Scenario 7: Redeployment Safety**: Trigger a redeployment on Render or Vercel. Confirm all existing database records survive without resets.
- [x] **Scenario 8: Payment Retention Policy Verification**:
  - In **Settings** > **Payment History Retention Policy**, confirm **Mode A (Current Cycle Only)** is active.
  - Renew a member whose dues are fully paid. Confirm the previous cycle's settled payment is purged while all renewal period history and monotonic receipt counters remain strictly preserved.
  - Switch to **Mode B (Keep Full History)**, renew another member, and confirm all historical payment rows are preserved.
- [x] **Scenario 9: Unpaid Debt Safeguard**: Verify that attempting to renew a member with an outstanding balance in Mode A blocks renewal with an alert until the admin chooses to carry the balance forward or resolve it.
- [x] **Scenario 10: Reports & CSV Export**: In **Reports**, verify financial charts, collection breakdowns, payment method distributions, audit logs, and download collections/members CSV spreadsheets.

---

## 9. Database Backup & Disaster Recovery Guide

Even with Neon's persistent SSD storage and automated point-in-time recovery, maintaining external backups is best practice.

### Creating an On-Demand Backup (`pg_dump`)
```bash
# Export full database schema and data to SQL dump:
pg_dump "$DATABASE_URL" -F c -b -v -f fitmanage_backup_$(date +%Y%m%d).dump
```

### Restoring a Backup (`pg_restore`)
```bash
# Restore backup dump to a fresh database:
pg_restore -d "$DATABASE_URL" -v --clean fitmanage_backup_20261104.dump
```

### Using Included Python Backup Scripts
FitManage Pro includes built-in backup and recovery scripts in `backend/`:
```bash
# Run automated backup:
python backend/backup_db.py

# Run restore verification:
python backend/restore_db.py --file backups/latest_backup.db
```

---

## 10. Summary of Production URLs & Environment References

- **Frontend App**: `https://<your-project>.vercel.app`
- **Backend API**: `https://<your-project>.onrender.com`
- **Swagger Docs**: `https://<your-project>.onrender.com/docs`
- **Health Check**: `https://<your-project>.onrender.com/health`
- **Neon Console**: `https://console.neon.tech`
- **Cloudinary Media Console**: `https://cloudinary.com/console`

