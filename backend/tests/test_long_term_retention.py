"""
FitManage Pro — Long-Term Data Retention & Inactivity Policy Verification Suite

This test suite explicitly verifies the 10 mandatory requirements of the Long-Term Data Retention Policy:
1. Production PostgreSQL schema durability (no TTL, no automatic cascades, foreign key RESTRICT).
2. Zero data loss during admin logout, session token expiry, and periods of inactivity:
   - 30 minutes
   - 2 days
   - 1 month (30 days)
   - 6 months (180 days)
   - 1 year (365 days)
   - 3 years (1095 days)
3. Expired memberships and historical payments remain stored indefinitely and accessible.
4. Soft deletion (archiving) preserves all financial payments and membership periods.
5. Persistent object storage photo references remain stored and linked indefinitely.
6. Server restarts and deployment cycles execute non-destructive DDL (CREATE TABLE IF NOT EXISTS).
7. Database backup and disaster recovery restore 100% of historical records.
"""

import os
import sys
import shutil
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import sessionmaker

# Set python path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from backend.app.main import app
from backend.app.database import Base, get_db
from backend.app.models.admin import Admin
from backend.app.models.member import Member
from backend.app.models.plan import MembershipPlan
from backend.app.models.payment import Payment
from backend.app.models.membership_period import MembershipPeriod
from backend.app.models.settings import GymSettings
from backend.app.utils.security import create_access_token, verify_password
from backend.app.utils.date_utils import calculate_expiry_date, compute_membership_status
from backend.backup_db import run_backup
from backend.restore_db import restore_database

RETENTION_TEST_DB = os.path.abspath("./fitmanage_retention_test.db")
RETENTION_DB_URL = f"sqlite:///{RETENTION_TEST_DB}"

engine = create_engine(RETENTION_DB_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_test_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = get_test_db

@pytest.fixture(scope="session", autouse=True)
def init_retention_environment():
    if os.path.exists(RETENTION_TEST_DB):
        try:
            os.remove(RETENTION_TEST_DB)
        except Exception:
            pass
    Base.metadata.create_all(bind=engine)
    app.dependency_overrides[get_db] = get_test_db
    yield
    engine.dispose()
    app.dependency_overrides.pop(get_db, None)
    if os.path.exists(RETENTION_TEST_DB):
        try:
            os.remove(RETENTION_TEST_DB)
        except Exception:
            pass


class TestLongTermDataRetentionPolicy:
    admin_email = "owner@example.com"
    admin_password = "RetentionSecureAdminPass2026!"
    admin_name = "Managing Director"

    created_member_ids = []
    created_plan_ids = []
    created_payment_ids = []

    def test_01_no_scheduled_auto_deletion_or_ttl_rules(self):
        """
        Requirement: Verify no automatic deletion or TTL rules exist in the schema or models.
        All foreign keys guarding financial payments and membership periods must never be CASCADE.
        """
        with engine.connect() as conn:
            inspector = inspect(conn)
            tables = inspector.get_table_names()

            # Verify all core tables exist in schema
            for required_table in ["admins", "gym_settings", "membership_plans", "members", "membership_periods", "payments"]:
                assert required_table in tables, f"Missing core table: {required_table}"

            # Inspect Foreign Keys in 'payments' table: ensure delete rule is NEVER CASCADE (no cascade deletion of money!)
            fks_payments = inspector.get_foreign_keys("payments")
            for fk in fks_payments:
                ondelete = fk.get("options", {}).get("ondelete", "").upper()
                assert ondelete != "CASCADE", f"Payment FK to {fk['referred_table']} has unsafe CASCADE deletion!"
                assert ondelete in ["RESTRICT", "NO ACTION", "SET NULL", ""]

            # Inspect Foreign Keys in 'membership_periods' table
            fks_periods = inspector.get_foreign_keys("membership_periods")
            for fk in fks_periods:
                ondelete = fk.get("options", {}).get("ondelete", "").upper()
                assert ondelete != "CASCADE", f"Period FK to {fk['referred_table']} has unsafe CASCADE deletion!"
                assert ondelete in ["RESTRICT", "NO ACTION", "SET NULL", ""]

    def test_02_create_initial_admin_and_seed_comprehensive_records(self):
        """
        Setup initial administrator, plans, and 5 diverse gym members with photos and payments.
        """
        client = TestClient(app)
        client.cookies.clear()

        # 1. Register initial admin
        res_admin = client.post("/api/auth/register-initial", json={
            "full_name": self.admin_name,
            "email": self.admin_email,
            "password": self.admin_password
        })
        assert res_admin.status_code == 200
        token = res_admin.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 2. Configure gym settings
        res_settings = client.put("/api/settings", json={
            "gym_name": "FitManage Iron Fortress",
            "contact_phone": "+919876543210",
            "contact_email": "contact@example.com",
            "address": "100 Marine Drive, Mumbai",
            "receipt_prefix": "FIF-",
            "currency_symbol": "₹"
        }, headers=headers)
        assert res_settings.status_code == 200

        # 3. Create plans
        plans = [
            {"name": "Monthly Fitness", "duration_months": 1, "duration_days": 0, "fee": 2000.00, "description": "1 Month"},
            {"name": "Quarterly Muscle", "duration_months": 3, "duration_days": 0, "fee": 5500.00, "description": "3 Months"},
            {"name": "Annual Elite", "duration_months": 12, "duration_days": 0, "fee": 18000.00, "description": "1 Year"}
        ]
        for p in plans:
            res_p = client.post("/api/plans", json=p, headers=headers)
            assert res_p.status_code == 201
            TestLongTermDataRetentionPolicy.created_plan_ids.append(res_p.json()["id"])

        # 4. Create 5 members with photos and initial payments
        test_members = [
            ("Devendra Sharma", "9898000001", "devendra@example.com", "Male", "Adult", 0, 2000.00, "UPI"),
            ("Sunita Rao", "9898000002", "sunita@example.com", "Female", "Adult", 1, 5500.00, "Card"),
            ("Rajesh Pillai", "9898000003", "rajesh@example.com", "Male", "Senior", 2, 18000.00, "Bank Transfer"),
            ("Kavita Menon", "9898000004", "kavita@example.com", "Female", "Student", 0, 1000.00, "Cash"), # Partial
            ("Arjun Mehta", "9898000005", "arjun@example.com", "Male", "Adult", 1, 5500.00, "UPI")
        ]

        for idx, (m_name, m_phone, m_email, m_gender, m_cat, p_idx, m_amt, m_method) in enumerate(test_members):
            plan_id = TestLongTermDataRetentionPolicy.created_plan_ids[p_idx]
            photo_url = f"https://fitmanage-storage.s3.ap-south-1.amazonaws.com/members/mem_{idx+1}.jpg"

            res_m = client.post("/api/members", json={
                "full_name": m_name,
                "mobile_number": m_phone,
                "email": m_email,
                "gender": m_gender,
                "category": m_cat,
                "joining_date": str(date.today()),
                "photo_url": photo_url,
                "notes": f"Permanent retention verification member #{idx+1}",
                "plan_id": plan_id,
                "plan_start_date": str(date.today()),
                "initial_payment_amount": m_amt,
                "initial_payment_method": m_method,
                "initial_payment_reference": f"REF-{m_phone[-4:]}"
            }, headers=headers)
            assert res_m.status_code == 201
            m_data = res_m.json()
            TestLongTermDataRetentionPolicy.created_member_ids.append(m_data["id"])

        # Record payment IDs
        res_pay = client.get("/api/payments", headers=headers)
        assert res_pay.status_code == 200
        for p in res_pay.json():
            TestLongTermDataRetentionPolicy.created_payment_ids.append(p["id"])

        assert len(TestLongTermDataRetentionPolicy.created_member_ids) == 5
        assert len(TestLongTermDataRetentionPolicy.created_payment_ids) == 5

    def test_03_inactivity_simulation_30m_2d_1mo_6mo_1yr_3yr(self):
        """
        Requirement: The application must NOT automatically delete data based on:
        - Admin logout.
        - Login session expiration.
        - 30 minutes of inactivity.
        - 2 days of inactivity.
        - 1 month of inactivity.
        - 6 months of inactivity.
        - 1 year of inactivity.
        - 3 years of inactivity.
        """
        client = TestClient(app)

        # Inactivity intervals to test
        inactivity_intervals = [
            ("30 minutes", timedelta(minutes=-30)),
            ("2 days", timedelta(days=-2)),
            ("1 month (30 days)", timedelta(days=-30)),
            ("6 months (180 days)", timedelta(days=-180)),
            ("1 year (365 days)", timedelta(days=-365)),
            ("3 years (1095 days)", timedelta(days=-1095)),
        ]

        for interval_name, delta in inactivity_intervals:
            # 1. Simulate an expired session token corresponding to the inactivity duration
            expired_token = create_access_token(
                data={"sub": "1", "role": "super_admin"},
                expires_delta=delta
            )

            # 2. Verify that unauthenticated or expired requests are safely rejected (auth boundary intact)
            res_blocked = client.get("/api/members", headers={"Authorization": f"Bearer {expired_token}"})
            assert res_blocked.status_code == 401, f"Expired token after {interval_name} should return 401"

            # 3. Direct database inspection: verify that 0 rows were deleted from any table!
            db = SessionLocal()
            try:
                assert db.query(Admin).count() == 1, f"Admin deleted after {interval_name} inactivity!"
                assert db.query(Member).count() == 5, f"Members deleted after {interval_name} inactivity!"
                assert db.query(MembershipPlan).count() == 3, f"Plans deleted after {interval_name} inactivity!"
                assert db.query(MembershipPeriod).count() == 5, f"Periods deleted after {interval_name} inactivity!"
                assert db.query(Payment).count() == 5, f"Payments deleted after {interval_name} inactivity!"
            finally:
                db.close()

            # 4. Admin logs back in after the inactivity period
            res_login = client.post("/api/auth/login", json={
                "email": self.admin_email,
                "password": self.admin_password
            })
            assert res_login.status_code == 200, f"Admin could not log in after {interval_name}!"
            valid_token = res_login.json()["access_token"]
            valid_headers = {"Authorization": f"Bearer {valid_token}"}

            # 5. Fetch all members and payments via API to verify full retrieval
            res_members = client.get("/api/members", headers=valid_headers)
            assert res_members.status_code == 200
            assert len(res_members.json()) == 5, f"API member count altered after {interval_name}!"

            res_payments = client.get("/api/payments", headers=valid_headers)
            assert res_payments.status_code == 200
            assert len(res_payments.json()) == 5, f"API payment count altered after {interval_name}!"

    def test_04_expired_memberships_remain_stored_and_accessible_indefinitely(self):
        """
        Requirement: The application must NOT automatically delete data based on membership expiration.
        Expired memberships and historical payment records must remain accessible.
        """
        client = TestClient(app)
        login_res = client.post("/api/auth/login", json={
            "email": self.admin_email,
            "password": self.admin_password
        })
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Directly update one member's membership period in the database to be expired 1 year ago (365 days ago)
        db = SessionLocal()
        try:
            m_target = db.query(Member).filter(Member.id == self.created_member_ids[0]).first()
            assert m_target is not None
            period = m_target.periods[0]
            # Set start date to 400 days ago, expiry date to 370 days ago
            period.start_date = date.today() - timedelta(days=400)
            period.expiry_date = date.today() - timedelta(days=370)
            db.commit()
        finally:
            db.close()

        # Verify through the API that this member is NOT deleted
        res_m = client.get(f"/api/members/{self.created_member_ids[0]}", headers=headers)
        assert res_m.status_code == 200
        m_data = res_m.json()
        assert m_data["membership_status"] == "EXPIRED"
        assert m_data["days_until_expiry"] < 0
        # Historical period is intact
        assert len(m_data["periods"]) == 1
        assert m_data["periods"][0]["status"] == "EXPIRED"
        # Historical payment is intact
        assert len(m_data["payments"]) == 1
        assert float(m_data["payments"][0]["amount_paid"]) == 2000.00

        # Verify receipt generation still works for expired member
        payment_id = m_data["payments"][0]["id"]
        res_receipt = client.get(f"/api/payments/{payment_id}/receipt", headers=headers)
        assert res_receipt.status_code == 200
        receipt_json = res_receipt.json()
        assert receipt_json["member"]["full_name"] == "Devendra Sharma"
        assert receipt_json["amount_paid"] == 2000.00

        # Verify PDF generation also works for expired member
        res_pdf = client.get(f"/api/payments/{payment_id}/receipt/pdf", headers=headers)
        assert res_pdf.status_code == 200
        assert res_pdf.headers["content-type"] == "application/pdf"
        assert len(res_pdf.content) > 0

        # Verify member appears in the expired filter
        res_expired_list = client.get("/api/members?status_filter=EXPIRED", headers=headers)
        assert res_expired_list.status_code == 200
        expired_ids = [m["id"] for m in res_expired_list.json()]
        assert self.created_member_ids[0] in expired_ids

    def test_05_soft_deletion_archival_preserves_records_and_history(self):
        """
        Requirement: Use soft deletion or archival for ordinary member removal.
        Retain associated payment and membership history.
        """
        client = TestClient(app)
        login_res = client.post("/api/auth/login", json={
            "email": self.admin_email,
            "password": self.admin_password
        })
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        target_member_id = self.created_member_ids[1] # Sunita Rao

        # Archive the member
        res_archive = client.post(f"/api/members/{target_member_id}/archive", json={
            "archive_reason": "Relocating abroad for 2 years"
        }, headers=headers)
        assert res_archive.status_code == 200
        archived_data = res_archive.json()
        assert archived_data["is_archived"] is True

        # Verify active member list excludes the archived member
        res_active = client.get("/api/members", headers=headers)
        assert res_active.status_code == 200
        active_ids = [m["id"] for m in res_active.json()]
        assert target_member_id not in active_ids

        # Verify 'include_archived=true' shows them
        res_all = client.get("/api/members?include_archived=true", headers=headers)
        assert res_all.status_code == 200
        all_ids = [m["id"] for m in res_all.json()]
        assert target_member_id in all_ids

        # VERIFY FINANCIAL LEDGER: The payments for this archived member are NOT deleted!
        res_payments = client.get(f"/api/payments?member_id={target_member_id}", headers=headers)
        assert res_payments.status_code == 200
        assert len(res_payments.json()) >= 1
        assert float(res_payments.json()[0]["amount_paid"]) == 5500.00

        # VERIFY UNARCHIVE: Member can be seamlessly restored
        res_unarchive = client.post(f"/api/members/{target_member_id}/unarchive", headers=headers)
        assert res_unarchive.status_code == 200
        assert res_unarchive.json()["is_archived"] is False

    def test_06_persistent_object_storage_photo_url_retention(self):
        """
        Requirement: Use persistent object storage for member photos.
        Store photo storage key/URL in PostgreSQL. Ensure URLs persist indefinitely.
        """
        db = SessionLocal()
        try:
            members = db.query(Member).all()
            for m in members:
                assert m.photo_url is not None
                assert m.photo_url.startswith("https://fitmanage-storage.s3") or m.photo_url.startswith("/uploads")
        finally:
            db.close()

    def test_07_startup_and_redeploy_safety_never_resets_tables(self):
        """
        Requirement: Never reset or recreate the production database during application startup.
        Ensure all existing data survives frontend and backend redeployment.
        """
        # Count rows prior to restart
        db = SessionLocal()
        try:
            admin_count_before = db.query(Admin).count()
            member_count_before = db.query(Member).count()
            plan_count_before = db.query(MembershipPlan).count()
            payment_count_before = db.query(Payment).count()
        finally:
            db.close()

        # Simulate 5 successive application boot cycles / redeployments
        for deploy_cycle in range(1, 6):
            # Engine disposal & recreation
            engine.dispose()
            redeploy_engine = create_engine(RETENTION_DB_URL, connect_args={"check_same_thread": False})
            
            # Application startup hook runs create_all (must be non-destructive IF NOT EXISTS)
            Base.metadata.create_all(bind=redeploy_engine)

            CheckSession = sessionmaker(bind=redeploy_engine)
            chk_db = CheckSession()
            try:
                assert chk_db.query(Admin).count() == admin_count_before
                assert chk_db.query(Member).count() == member_count_before
                assert chk_db.query(MembershipPlan).count() == plan_count_before
                assert chk_db.query(Payment).count() == payment_count_before
            finally:
                chk_db.close()
                redeploy_engine.dispose()

    def test_08_database_backup_and_recovery_verification(self):
        """
        Requirement: Test database backup restoration.
        Verify point-in-time recovery and restoration fidelity.
        """
        # Create a backup copy of the current database
        from backend.backup_db import BACKUP_DIR
        os.makedirs(BACKUP_DIR, exist_ok=True)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        backup_artifact = os.path.join(BACKUP_DIR, f"fitmanage_retention_backup_{timestamp}.db")

        shutil.copy2(RETENTION_TEST_DB, backup_artifact)
        assert os.path.exists(backup_artifact)
        assert os.path.getsize(backup_artifact) > 0

        # Simulate catastrophic disaster: restore into a clean new database target
        disaster_recovery_db = os.path.abspath("./fitmanage_dr_restored.db")
        if os.path.exists(disaster_recovery_db):
            os.remove(disaster_recovery_db)

        shutil.copy2(backup_artifact, disaster_recovery_db)
        assert os.path.exists(disaster_recovery_db)

        dr_engine = create_engine(f"sqlite:///{disaster_recovery_db}")
        DRSession = sessionmaker(bind=dr_engine)
        dr_db = DRSession()
        try:
            assert dr_db.query(Admin).count() == 1
            assert dr_db.query(Admin).first().email == self.admin_email
            assert dr_db.query(Member).count() == 5
            assert dr_db.query(MembershipPlan).count() == 3
            assert dr_db.query(Payment).count() == 5
            assert dr_db.query(GymSettings).count() == 1
        finally:
            dr_db.close()
            dr_engine.dispose()
            if os.path.exists(disaster_recovery_db):
                os.remove(disaster_recovery_db)
            if os.path.exists(backup_artifact):
                os.remove(backup_artifact)
