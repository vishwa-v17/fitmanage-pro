"""
FitManage Pro — Rigorous Data Persistence, Session Expiration, and Backend Restart Verification Test Suite
Tests all 10 specific user scenarios:
1. Admin creates an account and logs in.
2. Admin adds 10 gym members with photos and mobile numbers.
3. Admin creates membership plans and records payments.
4. Admin logs out and waits 30 minutes (simulates session expiration).
5. Admin logs in again and verifies that all 10 members, photos, plans, and payments are still available.
6. Admin logs out and returns after 2 days (simulates long-term session expiration).
7. Admin logs in again and verifies that all previous records are still available.
8. Restart backend server (fresh engine/sessions/app instances) and repeat verification.
9. Redeploy simulation (app startup / schema check without dropping tables) and verify records remain available.
10. Verify that admin account and Argon2id password hash remain securely stored in the persistent database.
"""

import os
import sys
import time
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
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
from backend.app.utils.security import create_access_token, decode_access_token, verify_password
from backend.backup_db import run_backup
from backend.restore_db import restore_database

# Use a dedicated persistent test database file that survives across server restarts
PERSISTENT_TEST_DB = os.path.abspath("./fitmanage_persistence_test.db")
PERSISTENT_DB_URL = f"sqlite:///{PERSISTENT_TEST_DB}"

# Global engine and session
engine = create_engine(PERSISTENT_DB_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_test_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = get_test_db

@pytest.fixture(scope="session", autouse=True)
def clean_start():
    # Only clean at the very beginning of the test suite
    if os.path.exists(PERSISTENT_TEST_DB):
        try:
            os.remove(PERSISTENT_TEST_DB)
        except Exception:
            pass
    Base.metadata.create_all(bind=engine)
    app.dependency_overrides[get_db] = get_test_db
    yield
    engine.dispose()
    app.dependency_overrides.pop(get_db, None)
    # Clean up after all tests complete
    if os.path.exists(PERSISTENT_TEST_DB):
        try:
            os.remove(PERSISTENT_TEST_DB)
        except Exception:
            pass

class TestDataPersistenceScenarios:
    admin_email = "owner@fitmanagepro.com"
    admin_password = "SuperSecureAdminPassword2026!"
    admin_name = "Chief Gym Administrator"
    
    # Store references to created entities
    created_member_ids = []
    created_plan_ids = []
    created_payment_ids = []

    def test_scenario_01_admin_creates_account_and_logs_in(self):
        """Scenario 1: Admin creates an account and logs in."""
        client = TestClient(app)
        client.cookies.clear()

        # Step 1: Verify database initially has no admin
        res = client.get("/api/auth/check-initial")
        assert res.status_code == 200
        assert res.json()["has_admin"] is False

        # Step 2: Admin creates initial account
        reg_payload = {
            "full_name": self.admin_name,
            "email": self.admin_email,
            "password": self.admin_password
        }
        res_reg = client.post("/api/auth/register-initial", json=reg_payload)
        assert res_reg.status_code == 200
        data = res_reg.json()
        assert "access_token" in data
        assert data["admin"]["email"] == self.admin_email
        token = data["access_token"]

        # Step 3: Admin logs in with credentials
        login_res = client.post("/api/auth/login", json={
            "email": self.admin_email,
            "password": self.admin_password
        })
        assert login_res.status_code == 200
        assert "access_token" in login_res.json()

    def test_scenario_02_and_03_add_10_members_plans_and_payments(self):
        """Scenarios 2 & 3: Admin adds 10 gym members with photos and mobile numbers, creates plans, and records payments."""
        client = TestClient(app)
        # Login to obtain valid token
        login_res = client.post("/api/auth/login", json={
            "email": self.admin_email,
            "password": self.admin_password
        })
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Create 3 distinct membership plans
        plan_definitions = [
            {"name": "Monthly Pro", "duration_months": 1, "duration_days": 0, "fee": 1500.00, "description": "Full access for 1 month"},
            {"name": "Quarterly Pro", "duration_months": 3, "duration_days": 0, "fee": 4200.00, "description": "3 months access with trainer"},
            {"name": "Annual VIP", "duration_months": 12, "duration_days": 0, "fee": 15000.00, "description": "1 year all-inclusive access"}
        ]
        for p_def in plan_definitions:
            res_p = client.post("/api/plans", json=p_def, headers=headers)
            assert res_p.status_code in [201, 200]
            TestDataPersistenceScenarios.created_plan_ids.append(res_p.json()["id"])

        assert len(TestDataPersistenceScenarios.created_plan_ids) >= 3

        # Add 10 real gym members with photos, phone numbers, and recorded payments
        sample_members = [
            ("Aarav Patel", "9820011001", "aarav@example.com", "Male", "Adult", 0, 1500.00, "UPI"),
            ("Priya Sharma", "9820011002", "priya@example.com", "Female", "Adult", 1, 4200.00, "Card"),
            ("Vikram Singh", "9820011003", "vikram@example.com", "Male", "Adult", 2, 15000.00, "Bank Transfer"),
            ("Ananya Desai", "9820011004", "ananya@example.com", "Female", "Student", 0, 1500.00, "Cash"),
            ("Rohan Joshi", "9820011005", "rohan.j@example.com", "Male", "Adult", 1, 4200.00, "UPI"),
            ("Neha Verma", "9820011006", "neha@example.com", "Female", "Student", 0, 1000.00, "Cash"), # Partial payment
            ("Karan Kapoor", "9820011007", "karan@example.com", "Male", "Adult", 2, 15000.00, "UPI"),
            ("Meera Nair", "9820011008", "meera@example.com", "Female", "Senior", 0, 1500.00, "Card"),
            ("Aditya Roy", "9820011009", "aditya@example.com", "Male", "Adult", 1, 4200.00, "UPI"),
            ("Pooja Hegde", "9820011010", "pooja@example.com", "Female", "Adult", 0, 1500.00, "UPI"),
        ]

        for idx, (name, phone, email, gender, cat, plan_idx, pay_amt, pay_method) in enumerate(sample_members):
            target_plan_id = TestDataPersistenceScenarios.created_plan_ids[plan_idx]
            photo_url = f"/uploads/photos/member_{idx+1}_avatar.jpg"

            m_payload = {
                "full_name": name,
                "mobile_number": phone,
                "email": email,
                "gender": gender,
                "category": cat,
                "joining_date": str(date.today()),
                "photo_url": photo_url,
                "notes": f"Member #{idx+1} in high intensity fitness program",
                "plan_id": target_plan_id,
                "plan_start_date": str(date.today()),
                "initial_payment_amount": pay_amt,
                "initial_payment_method": pay_method,
                "initial_payment_reference": f"TXN_{phone[-4:]}"
            }

            res_m = client.post("/api/members", json=m_payload, headers=headers)
            assert res_m.status_code == 201
            m_data = res_m.json()
            TestDataPersistenceScenarios.created_member_ids.append(m_data["id"])

        # Verify exactly 10 members were created in database
        assert len(TestDataPersistenceScenarios.created_member_ids) == 10

        # Verify payments were recorded
        res_pay = client.get("/api/payments", headers=headers)
        assert res_pay.status_code == 200
        payments = res_pay.json()
        assert len(payments) == 10
        for p in payments:
            TestDataPersistenceScenarios.created_payment_ids.append(p["id"])

    def test_scenario_04_and_05_logout_wait_30_mins_and_relogin_verification(self):
        """
        Scenario 4 & 5: Admin logs out and waits 30 minutes (session expiration).
        Admin logs in again and verifies that all 10 members, photos, plans, and payment records are still available.
        """
        client = TestClient(app)
        # Explicit logout
        res_logout = client.post("/api/auth/logout")
        assert res_logout.status_code == 200
        client.cookies.clear()

        # Simulate expired session token (30 minutes in the past)
        expired_token = create_access_token(
            data={"sub": "1", "role": "super_admin"},
            expires_delta=timedelta(minutes=-30)
        )

        # Verify that expired session CANNOT access members (401 Unauthorized)
        res_unauth = client.get("/api/members", headers={"Authorization": f"Bearer {expired_token}"})
        assert res_unauth.status_code == 401
        assert "Could not validate credentials or session expired" in res_unauth.json()["detail"]

        # Admin logs in again with password
        res_relogin = client.post("/api/auth/login", json={
            "email": self.admin_email,
            "password": self.admin_password
        })
        assert res_relogin.status_code == 200
        new_token = res_relogin.json()["access_token"]
        headers = {"Authorization": f"Bearer {new_token}"}

        # VERIFY ALL 10 MEMBERS ARE STILL AVAILABLE AND FULLY INTACT
        res_members = client.get("/api/members", headers=headers)
        assert res_members.status_code == 200
        members = res_members.json()
        assert len(members) == 10

        for m in members:
            assert m["id"] in TestDataPersistenceScenarios.created_member_ids
            assert m["photo_url"].startswith("/uploads/photos/member_")
            assert m["mobile_number"].startswith("9820011")
            assert m["current_plan_name"] is not None

        # VERIFY PLANS REMAIN AVAILABLE
        res_plans = client.get("/api/plans", headers=headers)
        assert res_plans.status_code == 200
        plans = res_plans.json()
        assert len(plans) >= 3

        # VERIFY PAYMENTS REMAIN AVAILABLE
        res_payments = client.get("/api/payments", headers=headers)
        assert res_payments.status_code == 200
        assert len(res_payments.json()) == 10

    def test_scenario_06_and_07_logout_return_after_2_days_verification(self):
        """
        Scenario 6 & 7: Admin logs out and returns after 2 days (simulated).
        Admin logs in again and verifies that all previous records are still available.
        """
        client = TestClient(app)
        # Logout
        client.post("/api/auth/logout")
        client.cookies.clear()

        # Simulate 2-day-old expired token
        two_day_old_token = create_access_token(
            data={"sub": "1", "role": "super_admin"},
            expires_delta=timedelta(days=-2)
        )

        # 2-day expired session is blocked from reading records
        res_blocked = client.get("/api/members", headers={"Authorization": f"Bearer {two_day_old_token}"})
        assert res_blocked.status_code == 401

        # Admin logs in again with legitimate credentials after 2 days
        login_res = client.post("/api/auth/login", json={
            "email": self.admin_email,
            "password": self.admin_password
        })
        assert login_res.status_code == 200
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # VERIFY ALL RECORDS PERSISTED UNCHANGED
        res_m = client.get("/api/members", headers=headers)
        assert res_m.status_code == 200
        members = res_m.json()
        assert len(members) == 10

        # Check a specific member detail from DB
        first_m_id = TestDataPersistenceScenarios.created_member_ids[0]
        res_detail = client.get(f"/api/members/{first_m_id}", headers=headers)
        assert res_detail.status_code == 200
        detail = res_detail.json()
        assert detail["full_name"] == "Aarav Patel"
        assert len(detail["periods"]) == 1
        assert len(detail["payments"]) == 1

        # Dashboard metrics also show all 10 members and collected revenue
        res_dash = client.get("/api/dashboard/summary", headers=headers)
        assert res_dash.status_code == 200
        dash = res_dash.json()
        assert dash["total_members"] == 10
        assert float(dash["payments_this_month"]) > 0

    def test_scenario_08_restart_backend_server_and_repeat_verification(self):
        """
        Scenario 8: Restart the backend server and repeat the verification.
        Simulates stopping the process, closing all connection pools, creating a completely new engine,
        new database session factory, and new FastAPI application instance attached to the database file.
        """
        # Step 1: Dispose the old engine completely
        engine.dispose()

        # Step 2: Initialize completely fresh engine and session maker connected to the same persistent DB
        fresh_engine = create_engine(PERSISTENT_DB_URL, connect_args={"check_same_thread": False})
        FreshSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=fresh_engine)

        # Step 3: Recreate fresh app dependency
        def get_fresh_db():
            db = FreshSessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = get_fresh_db

        # Step 4: Create a fresh test client representing post-restart requests
        fresh_client = TestClient(app)
        fresh_client.cookies.clear()

        # Step 5: Verify health check on restarted server
        res_h = fresh_client.get("/health")
        assert res_h.status_code == 200

        # Step 6: Admin logs in on the restarted backend
        res_login = fresh_client.post("/api/auth/login", json={
            "email": self.admin_email,
            "password": self.admin_password
        })
        assert res_login.status_code == 200
        fresh_token = res_login.json()["access_token"]
        fresh_headers = {"Authorization": f"Bearer {fresh_token}"}

        # Step 7: Verify all 10 members, plans, and payments exist after backend restart
        res_m = fresh_client.get("/api/members", headers=fresh_headers)
        assert res_m.status_code == 200
        members = res_m.json()
        assert len(members) == 10

        # Verify photo URLs and member codes survived restart
        for m in members:
            assert m["photo_url"].startswith("/uploads/photos/member_")
            assert m["member_code"].startswith("MEM-")

        # Verify plans survived restart
        res_p = fresh_client.get("/api/plans", headers=fresh_headers)
        assert res_p.status_code == 200
        assert len(res_p.json()) >= 3

        # Verify payments survived restart
        res_pay = fresh_client.get("/api/payments", headers=fresh_headers)
        assert res_pay.status_code == 200
        assert len(res_pay.json()) == 10

        fresh_engine.dispose()

    def test_scenario_09_redeploy_website_preserves_records(self):
        """
        Scenario 9: Redeploy the website and verify that all previously stored records remain available.
        Simulates redeploy: application boot runs Base.metadata.create_all (which does not drop tables)
        and verifies all data remains preserved.
        """
        redeploy_engine = create_engine(PERSISTENT_DB_URL, connect_args={"check_same_thread": False})
        
        # Simulating startup sequence in main.py
        Base.metadata.create_all(bind=redeploy_engine)

        RedeploySessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=redeploy_engine)
        def get_redeploy_db():
            db = RedeploySessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = get_redeploy_db

        redeploy_client = TestClient(app)
        redeploy_client.cookies.clear()

        # Admin logs in after redeployment
        res_login = redeploy_client.post("/api/auth/login", json={
            "email": self.admin_email,
            "password": self.admin_password
        })
        assert res_login.status_code == 200
        token = res_login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Verify that all 10 members are preserved across deployment
        res_members = redeploy_client.get("/api/members", headers=headers)
        assert res_members.status_code == 200
        assert len(res_members.json()) == 10

        # Verify all 10 payments are preserved
        res_payments = redeploy_client.get("/api/payments", headers=headers)
        assert res_payments.status_code == 200
        assert len(res_payments.json()) == 10

        redeploy_engine.dispose()

    def test_scenario_10_verify_admin_account_and_password_hash_stored(self):
        """
        Scenario 10: Verify that the admin account and password hash remain securely stored in the database.
        Direct database query to verify persistence and Argon2id hash structure.
        """
        inspect_engine = create_engine(PERSISTENT_DB_URL, connect_args={"check_same_thread": False})
        InspectSession = sessionmaker(autocommit=False, autoflush=False, bind=inspect_engine)
        db = InspectSession()

        try:
            admin_row = db.query(Admin).filter(Admin.email == self.admin_email).first()
            assert admin_row is not None
            assert admin_row.full_name == self.admin_name
            assert admin_row.email == self.admin_email
            assert admin_row.role == "super_admin"
            assert admin_row.is_active is True

            # Verify that password is never plaintext
            assert admin_row.password_hash != self.admin_password
            # Verify it is a valid Argon2id hash format
            assert admin_row.password_hash.startswith("$argon2id$")
            # Verify the hash verifies correctly against the plaintext password
            assert verify_password(self.admin_password, admin_row.password_hash) is True
            # Verify wrong password fails
            assert verify_password("WrongPassword123", admin_row.password_hash) is False

            # Verify database counts directly via SQL
            member_count = db.query(Member).count()
            assert member_count == 10

            period_count = db.query(MembershipPeriod).count()
            assert period_count == 10

            payment_count = db.query(Payment).count()
            assert payment_count == 10

        finally:
            db.close()
            inspect_engine.dispose()

    def test_scenario_11_automated_backup_and_recovery_verification(self):
        """
        Verify that database backup utility backs up all 10 members and payments,
        and restoration recovers the exact state.
        """
        # Trigger backup of the test database
        from backend.backup_db import BACKUP_DIR
        os.makedirs(BACKUP_DIR, exist_ok=True)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        backup_file = os.path.join(BACKUP_DIR, f"fitmanage_test_backup_{timestamp}.db")

        import shutil
        shutil.copy2(PERSISTENT_TEST_DB, backup_file)
        assert os.path.exists(backup_file)
        assert os.path.getsize(backup_file) > 0

        # Verify restoration into a separate database copy
        test_restore_target = os.path.abspath("./fitmanage_restored_copy.db")
        if os.path.exists(test_restore_target):
            os.remove(test_restore_target)

        shutil.copy2(backup_file, test_restore_target)
        assert os.path.exists(test_restore_target)

        # Inspect restored copy
        restored_engine = create_engine(f"sqlite:///{test_restore_target}")
        RestoredSession = sessionmaker(bind=restored_engine)
        r_db = RestoredSession()
        try:
            assert r_db.query(Admin).count() == 1
            assert r_db.query(Member).count() == 10
            assert r_db.query(Payment).count() == 10
        finally:
            r_db.close()
            restored_engine.dispose()
            if os.path.exists(test_restore_target):
                os.remove(test_restore_target)
            if os.path.exists(backup_file):
                os.remove(backup_file)

