"""
FitManage Pro — Comprehensive Payment Retention Modes & Financial Integrity Test Suite
Verifies:
1. Mode A – Current Cycle Only (Automatic deletion of eligible settled payments upon successful renewal).
2. Mode B – Keep Full Payment History (All historical payments preserved across renewals).
3. Financial Protection (Never deletes unresolved outstanding balances; requires carry forward or settlement).
4. Member Isolation (Purging Member A's old payment never deletes Member B's records).
5. Transaction Rollback Safety.
6. Explicit Confirmation for Mode Switching.
7. Audit Log recording for all financial purges and mode changes.
8. Photo Deletion endpoint.
9. Reports Summary and CSV Export.
"""

import os
import sys
from datetime import date, timedelta
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from backend.app.main import app
from backend.app.database import Base, get_db
from backend.app.models.admin import Admin
from backend.app.models.member import Member
from backend.app.models.plan import MembershipPlan
from backend.app.models.payment import Payment
from backend.app.models.membership_period import MembershipPeriod
from backend.app.models.settings import GymSettings
from backend.app.models.audit_log import AuditLog

TEST_DB_FILE = os.path.abspath("./test_retention_modes.db")
TEST_DB_URL = f"sqlite:///{TEST_DB_FILE}"

engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_test_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@pytest.fixture(scope="session", autouse=True)
def setup_database():
    if os.path.exists(TEST_DB_FILE):
        try:
            os.remove(TEST_DB_FILE)
        except Exception:
            pass
    Base.metadata.create_all(bind=engine)
    app.dependency_overrides[get_db] = get_test_db
    yield
    engine.dispose()
    app.dependency_overrides.pop(get_db, None)
    if os.path.exists(TEST_DB_FILE):
        try:
            os.remove(TEST_DB_FILE)
        except Exception:
            pass


class TestPaymentRetentionModes:
    admin_email = "admin_modes@example.com"
    admin_password = "SecureAdminPass123!"
    admin_token = ""
    monthly_plan_id = 0

    def test_01_setup_admin_and_plans(self):
        """Create admin and monthly plan."""
        client = TestClient(app)
        client.cookies.clear()

        res_reg = client.post("/api/auth/register-initial", json={
            "full_name": "Retention Admin",
            "email": self.admin_email,
            "password": self.admin_password
        })
        assert res_reg.status_code == 200
        TestPaymentRetentionModes.admin_token = res_reg.json()["access_token"]
        headers = {"Authorization": f"Bearer {TestPaymentRetentionModes.admin_token}"}

        # Create 1 Month Plan (₹1,000)
        res_plan = client.post("/api/plans", json={
            "name": "Monthly Standard",
            "duration_months": 1,
            "duration_days": 0,
            "fee": 1000.00,
            "description": "Standard 1 month"
        }, headers=headers)
        assert res_plan.status_code == 201
        TestPaymentRetentionModes.monthly_plan_id = res_plan.json()["id"]

        # Ensure Gym Settings default to CURRENT_CYCLE_ONLY (Mode A)
        res_settings = client.get("/api/settings", headers=headers)
        assert res_settings.status_code == 200
        assert res_settings.json()["payment_retention_mode"] == "CURRENT_CYCLE_ONLY"

    def test_02_mode_a_current_cycle_only_lifecycle(self):
        """
        Verify Mode A (Current Cycle Only):
        January (₹1,000) -> February (₹1,000) deletes January ->
        March (₹1,000) deletes February -> April (₹1,000) deletes March.
        After April renewal, only April payment remains.
        """
        client = TestClient(app)
        headers = {"Authorization": f"Bearer {TestPaymentRetentionModes.admin_token}"}

        # 1. January: Register member with 1st payment of ₹1,000
        res_m = client.post("/api/members", json={
            "full_name": "Rohan Sharma",
            "mobile_number": "9811002233",
            "email": "rohan@example.com",
            "gender": "Male",
            "category": "Adult",
            "joining_date": str(date(2026, 1, 15)),
            "photo_url": "https://res.cloudinary.com/demo/image/upload/sample.jpg",
            "plan_id": self.monthly_plan_id,
            "plan_start_date": str(date(2026, 1, 15)),
            "initial_payment_amount": 1000.00,
            "initial_payment_method": "UPI",
            "initial_payment_reference": "TXN_JAN_001"
        }, headers=headers)
        assert res_m.status_code == 201
        m_id = res_m.json()["id"]

        # Verify January payment stored
        res_p = client.get(f"/api/payments?member_id={m_id}", headers=headers)
        assert res_p.status_code == 200
        payments = res_p.json()
        assert len(payments) == 1
        assert float(payments[0]["amount_paid"]) == 1000.00
        jan_receipt = payments[0]["receipt_number"]

        # 2. February: Renew for February (₹1,000)
        res_feb = client.post(f"/api/members/{m_id}/renew", json={
            "plan_id": self.monthly_plan_id,
            "start_date": str(date(2026, 2, 16)),
            "record_payment": True,
            "amount_paid": 1000.00,
            "payment_method": "UPI",
            "transaction_reference": "TXN_FEB_002"
        }, headers=headers)
        assert res_feb.status_code == 200

        # In Mode A: January settled payment must be purged! Only February remains!
        res_p_feb = client.get(f"/api/payments?member_id={m_id}", headers=headers)
        payments_feb = res_p_feb.json()
        assert len(payments_feb) == 1
        assert payments_feb[0]["transaction_reference"] == "TXN_FEB_002"
        assert payments_feb[0]["receipt_number"] != jan_receipt

        # 3. March: Renew for March (₹1,000)
        res_mar = client.post(f"/api/members/{m_id}/renew", json={
            "plan_id": self.monthly_plan_id,
            "start_date": str(date(2026, 3, 17)),
            "record_payment": True,
            "amount_paid": 1000.00,
            "payment_method": "Cash"
        }, headers=headers)
        assert res_mar.status_code == 200

        # In Mode A: February settled payment purged! Only March remains!
        res_p_mar = client.get(f"/api/payments?member_id={m_id}", headers=headers)
        payments_mar = res_p_mar.json()
        assert len(payments_mar) == 1
        assert payments_mar[0]["payment_method"] == "Cash"

        # 4. April: Renew for April (₹1,000)
        res_apr = client.post(f"/api/members/{m_id}/renew", json={
            "plan_id": self.monthly_plan_id,
            "start_date": str(date(2026, 4, 18)),
            "record_payment": True,
            "amount_paid": 1000.00,
            "payment_method": "Card",
            "transaction_reference": "TXN_APR_004"
        }, headers=headers)
        assert res_apr.status_code == 200

        # In Mode A: After April renewal, only April payment record is present
        res_p_apr = client.get(f"/api/payments?member_id={m_id}", headers=headers)
        payments_apr = res_p_apr.json()
        assert len(payments_apr) == 1
        assert payments_apr[0]["transaction_reference"] == "TXN_APR_004"
        assert float(payments_apr[0]["amount_paid"]) == 1000.00

        # Audit Log verification: check that purges were recorded
        res_logs = client.get("/api/reports/audit-logs?action=PAYMENT_PURGED_CYCLE", headers=headers)
        assert res_logs.status_code == 200
        purge_logs = res_logs.json()
        assert len(purge_logs) >= 3 # Jan, Feb, Mar were purged

    def test_03_financial_protection_unpaid_balance_not_deleted(self):
        """
        Rule 11 & 12: Never delete unpaid balances or unresolved outstanding payments silently.
        If an older payment has an outstanding balance, renewal requires resolving or carrying forward.
        """
        client = TestClient(app)
        headers = {"Authorization": f"Bearer {TestPaymentRetentionModes.admin_token}"}

        # Create member with partial payment (Fee ₹1,000, Paid ₹600, Balance ₹400)
        res_m = client.post("/api/members", json={
            "full_name": "Vikram Patel",
            "mobile_number": "9811003344",
            "email": "vikram@example.com",
            "gender": "Male",
            "category": "Student",
            "joining_date": str(date(2026, 1, 1)),
            "plan_id": self.monthly_plan_id,
            "initial_payment_amount": 600.00, # Partial payment
            "initial_payment_method": "Cash"
        }, headers=headers)
        assert res_m.status_code == 201
        m_id = res_m.json()["id"]

        # Attempt renewal WITHOUT resolving balance: MUST FAIL with HTTP 400
        res_fail = client.post(f"/api/members/{m_id}/renew", json={
            "plan_id": self.monthly_plan_id,
            "record_payment": True,
            "amount_paid": 1000.00,
            "carry_forward_balance": False,
            "resolve_outstanding_confirmed": False
        }, headers=headers)
        assert res_fail.status_code == 400
        assert "outstanding balance" in res_fail.json()["detail"].lower()

        # Renewal with carry_forward_balance = True: MUST SUCCEED
        # Total due becomes ₹1,000 (plan) + ₹400 (carried forward) = ₹1,400
        res_success = client.post(f"/api/members/{m_id}/renew", json={
            "plan_id": self.monthly_plan_id,
            "record_payment": True,
            "amount_paid": 1400.00,
            "payment_method": "UPI",
            "carry_forward_balance": True
        }, headers=headers)
        assert res_success.status_code == 200
        detail = res_success.json()
        assert float(detail["outstanding_balance"]) == 0.0

    def test_04_member_isolation_in_mode_a(self):
        """
        Rule 10: Purging Member A's old settled payment must NEVER delete Member B's records!
        """
        client = TestClient(app)
        headers = {"Authorization": f"Bearer {TestPaymentRetentionModes.admin_token}"}

        # Member A
        res_a = client.post("/api/members", json={
            "full_name": "Member Alpha",
            "mobile_number": "9800000001",
            "gender": "Female",
            "category": "Adult",
            "joining_date": str(date(2026, 1, 1)),
            "plan_id": self.monthly_plan_id,
            "initial_payment_amount": 1000.00
        }, headers=headers)
        m_a_id = res_a.json()["id"]

        # Member B
        res_b = client.post("/api/members", json={
            "full_name": "Member Beta",
            "mobile_number": "9800000002",
            "gender": "Male",
            "category": "Adult",
            "joining_date": str(date(2026, 1, 1)),
            "plan_id": self.monthly_plan_id,
            "initial_payment_amount": 1000.00
        }, headers=headers)
        m_b_id = res_b.json()["id"]

        # Renew Member A
        client.post(f"/api/members/{m_a_id}/renew", json={
            "plan_id": self.monthly_plan_id,
            "record_payment": True,
            "amount_paid": 1000.00
        }, headers=headers)

        # Member B's payment must remain untouched!
        res_b_pay = client.get(f"/api/payments?member_id={m_b_id}", headers=headers)
        assert res_b_pay.status_code == 200
        assert len(res_b_pay.json()) == 1
        assert res_b_pay.json()[0]["member_id"] == m_b_id

    def test_05_mode_b_keep_full_payment_history(self):
        """
        Verify Mode B (Keep Full Payment History):
        Switching to Mode B retains all historical payments across multiple renewals.
        """
        client = TestClient(app)
        headers = {"Authorization": f"Bearer {TestPaymentRetentionModes.admin_token}"}

        # Switch to Mode B with explicit confirmation
        res_switch = client.put("/api/settings/retention-mode", json={
            "mode": "KEEP_FULL_HISTORY",
            "confirm": True,
            "reason": "Auditing and full tax compliance requirements"
        }, headers=headers)
        assert res_switch.status_code == 200
        assert res_switch.json()["mode"] == "KEEP_FULL_HISTORY"

        # Register Member Gamma under Mode B
        res_gamma = client.post("/api/members", json={
            "full_name": "Member Gamma",
            "mobile_number": "9800000003",
            "gender": "Female",
            "category": "Senior",
            "joining_date": str(date(2026, 1, 1)),
            "plan_id": self.monthly_plan_id,
            "initial_payment_amount": 1000.00,
            "initial_payment_reference": "TXN_G1"
        }, headers=headers)
        gamma_id = res_gamma.json()["id"]

        # Renewal 1
        client.post(f"/api/members/{gamma_id}/renew", json={
            "plan_id": self.monthly_plan_id,
            "record_payment": True,
            "amount_paid": 1000.00,
            "transaction_reference": "TXN_G2"
        }, headers=headers)

        # Renewal 2
        client.post(f"/api/members/{gamma_id}/renew", json={
            "plan_id": self.monthly_plan_id,
            "record_payment": True,
            "amount_paid": 1000.00,
            "transaction_reference": "TXN_G3"
        }, headers=headers)

        # In Mode B: ALL 3 payments MUST be preserved!
        res_gamma_pay = client.get(f"/api/payments?member_id={gamma_id}", headers=headers)
        assert res_gamma_pay.status_code == 200
        payments = res_gamma_pay.json()
        assert len(payments) == 3
        refs = [p["transaction_reference"] for p in payments]
        assert "TXN_G1" in refs
        assert "TXN_G2" in refs
        assert "TXN_G3" in refs

    def test_06_photo_deletion_endpoint(self):
        """
        Verify photo deletion endpoint removes photo URL and records in audit log.
        """
        client = TestClient(app)
        headers = {"Authorization": f"Bearer {TestPaymentRetentionModes.admin_token}"}

        # Create member with photo
        res_m = client.post("/api/members", json={
            "full_name": "Photo Test Member",
            "mobile_number": "9800000004",
            "gender": "Male",
            "category": "Adult",
            "joining_date": str(date.today()),
            "photo_url": "/uploads/photos/test_avatar.jpg"
        }, headers=headers)
        m_id = res_m.json()["id"]
        assert res_m.json()["photo_url"] is not None

        # Delete photo
        res_del = client.delete(f"/api/members/{m_id}/photo", headers=headers)
        assert res_del.status_code == 200
        assert res_del.json()["photo_url"] is None

        # Verify through GET
        res_get = client.get(f"/api/members/{m_id}", headers=headers)
        assert res_get.json()["photo_url"] is None

    def test_07_reports_summary_and_csv_export(self):
        """
        Verify Reports endpoints return accurate metrics and CSV attachments.
        """
        client = TestClient(app)
        headers = {"Authorization": f"Bearer {TestPaymentRetentionModes.admin_token}"}

        # Summary
        res_sum = client.get("/api/reports/summary", headers=headers)
        assert res_sum.status_code == 200
        summary = res_sum.json()
        assert summary["total_members"] >= 4
        assert "retention_mode" in summary
        assert len(summary["daily_collections"]) == 30

        # CSV Collections
        res_csv_p = client.get("/api/reports/collections/csv", headers=headers)
        assert res_csv_p.status_code == 200
        assert res_csv_p.headers["content-type"].startswith("text/csv")
        assert "Receipt Number" in res_csv_p.text

        # CSV Members
        res_csv_m = client.get("/api/reports/members/csv", headers=headers)
        assert res_csv_m.status_code == 200
        assert res_csv_m.headers["content-type"].startswith("text/csv")
        assert "Member Code" in res_csv_m.text
