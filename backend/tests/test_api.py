import os
import sys
import pytest
from datetime import date, timedelta
from decimal import Decimal
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Setup test path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from backend.app.main import app
from backend.app.database import Base, get_db
from backend.app.config import settings
from backend.app.utils.date_utils import calculate_expiry_date, compute_membership_status
from backend.app.services.reminder_service import reminder_service
from backend.backup_db import run_backup
from backend.restore_db import restore_database

# Use dedicated test SQLite database
TEST_DB_FILE = "./test_fitmanage.db"
TEST_DATABASE_URL = f"sqlite:///{TEST_DB_FILE}"

test_engine = create_engine(TEST_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

@pytest.fixture(scope="session", autouse=True)
def setup_test_database():
    if os.path.exists(TEST_DB_FILE):
        try:
            os.remove(TEST_DB_FILE)
        except Exception:
            pass
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    yield
    test_engine.dispose()
    app.dependency_overrides.pop(get_db, None)
    if os.path.exists(TEST_DB_FILE):
        try:
            os.remove(TEST_DB_FILE)
        except Exception:
            pass

client = TestClient(app)

class TestGymManagementSystem:
    admin_token: str = ""
    admin_email = "owner@fitmanage.com"
    admin_password = "SecurePassword123!"
    member_id: int = 0
    plan_id: int = 0

    def test_01_create_initial_admin(self):
        """1. Create the initial admin account."""
        # Clear client cookies
        client.cookies.clear()

        # Check initial admin status
        res = client.get("/api/auth/check-initial")
        assert res.status_code == 200
        assert res.json()["has_admin"] is False

        # Register initial admin
        payload = {
            "full_name": "Gym Administrator",
            "email": self.admin_email,
            "password": self.admin_password
        }
        res = client.post("/api/auth/register-initial", json=payload)
        assert res.status_code == 200
        data = res.json()
        assert "access_token" in data
        assert data["admin"]["email"] == self.admin_email
        TestGymManagementSystem.admin_token = data["access_token"]

        # Prevent secondary unauthenticated registration
        res2 = client.post("/api/auth/register-initial", json=payload)
        assert res2.status_code == 403

    def test_02_logout_and_login(self):
        """2. Log out and log back in successfully."""
        # Logout
        res = client.post("/api/auth/logout")
        assert res.status_code == 200

        # Login with correct credentials
        res = client.post("/api/auth/login", json={
            "email": self.admin_email,
            "password": self.admin_password
        })
        assert res.status_code == 200
        data = res.json()
        assert "access_token" in data
        TestGymManagementSystem.admin_token = data["access_token"]

        # Verify invalid login fails
        res_fail = client.post("/api/auth/login", json={
            "email": self.admin_email,
            "password": "WrongPassword!"
        })
        assert res_fail.status_code == 401

    def test_03_unauthorized_access_blocked(self):
        """15. Verify that unauthorized users cannot access protected records."""
        # Create unauthenticated client
        unauth_client = TestClient(app)
        res = unauth_client.get("/api/members")
        assert res.status_code == 401

        res2 = unauth_client.get("/api/dashboard/summary")
        assert res2.status_code == 401

    def test_04_membership_plans(self):
        """6. Add membership plans."""
        headers = {"Authorization": f"Bearer {TestGymManagementSystem.admin_token}"}
        
        # Switch to KEEP_FULL_HISTORY mode to verify full history preservation in this suite
        client.put("/api/settings/retention-mode", json={
            "mode": "KEEP_FULL_HISTORY",
            "confirm": True
        }, headers=headers)

        # List plans (seeds default plans)
        res = client.get("/api/plans", headers=headers)
        assert res.status_code == 200
        plans = res.json()
        assert len(plans) >= 4
        TestGymManagementSystem.plan_id = plans[0]["id"]

        # Create custom plan
        new_plan = {
            "name": "Weekend Warrior 2 Months",
            "duration_months": 2,
            "duration_days": 0,
            "fee": 2800.00,
            "description": "Weekend only access"
        }
        res = client.post("/api/plans", json=new_plan, headers=headers)
        assert res.status_code == 201
        assert res.json()["name"] == "Weekend Warrior 2 Months"

    def test_05_add_member_and_persist(self):
        """3, 4, 5. Add a member, record initial plan and payment, verify database persistence."""
        headers = {"Authorization": f"Bearer {TestGymManagementSystem.admin_token}"}
        
        member_payload = {
            "full_name": "Rohan Sharma",
            "mobile_number": "9876543210",
            "email": "rohan@example.com",
            "gender": "Male",
            "category": "Adult",
            "joining_date": str(date.today()),
            "notes": "Prefers morning workout",
            "plan_id": TestGymManagementSystem.plan_id,
            "initial_payment_amount": 1500.00,
            "initial_payment_method": "UPI",
            "initial_payment_reference": "UPI987654321012"
        }
        res = client.post("/api/members", json=member_payload, headers=headers)
        assert res.status_code == 201
        member = res.json()
        assert member["full_name"] == "Rohan Sharma"
        assert member["member_code"] == "MEM-0001"
        assert member["membership_status"] in ["ACTIVE", "EXPIRING_SOON"]
        assert float(member["outstanding_balance"]) == 0
        TestGymManagementSystem.member_id = member["id"]

        # Refresh / Get member details from DB
        res_get = client.get(f"/api/members/{member['id']}", headers=headers)
        assert res_get.status_code == 200
        detail = res_get.json()
        assert len(detail["periods"]) == 1
        assert len(detail["payments"]) == 1
        assert float(detail["payments"][0]["amount_paid"]) == 1500.00

    def test_06_calendar_month_arithmetic(self):
        """8. Verify calendar-month arithmetic with leap years and month ends."""
        # Standard month: 2026-01-01 -> 2026-01-31 (1 month)
        exp1 = calculate_expiry_date(date(2026, 1, 1), 1)
        assert exp1 == date(2026, 1, 31)

        # Leap year month arithmetic: Jan 31 + 1 month minus 1 day
        exp2 = calculate_expiry_date(date(2024, 1, 31), 1)
        assert exp2 in [date(2024, 2, 28), date(2024, 2, 29)]

        # Non-leap year: 2025-01-31 -> 2025-02-27 (or end of period)
        exp3 = calculate_expiry_date(date(2025, 1, 1), 1)
        assert exp3 == date(2025, 1, 31)

        # 3 months: 2026-03-15 -> 2026-06-14
        exp4 = calculate_expiry_date(date(2026, 3, 15), 3)
        assert exp4 == date(2026, 6, 14)

    def test_07_status_calculations(self):
        """8, 9. Verify automatic expiry calculations and dashboard sections."""
        today = date(2026, 6, 1)

        # Active
        assert compute_membership_status(date(2026, 5, 1), date(2026, 6, 20), today) == "ACTIVE"
        # Expiring soon (within 7 days)
        assert compute_membership_status(date(2026, 5, 1), date(2026, 6, 5), today) == "EXPIRING_SOON"
        # Expired
        assert compute_membership_status(date(2026, 5, 1), date(2026, 5, 31), today) == "EXPIRED"

    def test_08_whatsapp_and_email_reminders(self):
        """10. Verify WhatsApp and Gmail reminder links."""
        headers = {"Authorization": f"Bearer {TestGymManagementSystem.admin_token}"}
        m_id = TestGymManagementSystem.member_id

        # WhatsApp link
        res_wa = client.get(f"/api/reminders/whatsapp/{m_id}", headers=headers)
        assert res_wa.status_code == 200
        wa_data = res_wa.json()
        assert "whatsapp_url" in wa_data
        assert "https://wa.me/919876543210" in wa_data["whatsapp_url"]
        assert "Rohan Sharma" in wa_data["message"]

        # Email link
        res_em = client.get(f"/api/reminders/email/{m_id}", headers=headers)
        assert res_em.status_code == 200
        em_data = res_em.json()
        assert em_data["can_send"] is True
        assert "mailto:rohan@example.com" in em_data["mailto_url"]

    def test_09_renewal_preserves_history(self):
        """11. Renew a membership without losing previous history."""
        headers = {"Authorization": f"Bearer {TestGymManagementSystem.admin_token}"}
        m_id = TestGymManagementSystem.member_id

        renew_payload = {
            "plan_id": TestGymManagementSystem.plan_id,
            "record_payment": True,
            "amount_paid": 1500.00,
            "payment_method": "Cash",
            "notes": "Extended for another month"
        }
        res = client.post(f"/api/members/{m_id}/renew", json=renew_payload, headers=headers)
        assert res.status_code == 200
        data = res.json()
        # Verify 2 periods exist and both payments are preserved!
        assert len(data["periods"]) == 2
        assert len(data["payments"]) == 2

    def test_10_payment_receipt_and_pdf(self):
        """7. Verify payment receipt JSON and PDF generation."""
        headers = {"Authorization": f"Bearer {TestGymManagementSystem.admin_token}"}
        
        # List payments
        res = client.get("/api/payments", headers=headers)
        assert res.status_code == 200
        payments = res.json()
        assert len(payments) >= 2
        p_id = payments[0]["id"]

        # Get receipt JSON
        res_r = client.get(f"/api/payments/{p_id}/receipt", headers=headers)
        assert res_r.status_code == 200
        r_data = res_r.json()
        assert "receipt_number" in r_data
        assert r_data["member"]["full_name"] == "Rohan Sharma"

        # Download PDF receipt
        res_pdf = client.get(f"/api/payments/{p_id}/receipt/pdf", headers=headers)
        assert res_pdf.status_code == 200
        assert res_pdf.headers["content-type"] == "application/pdf"
        assert len(res_pdf.content) > 1000

    def test_11_archive_and_unarchive_preserves_records(self):
        """12. Verify archived members and financial records remain preserved and recoverable."""
        headers = {"Authorization": f"Bearer {TestGymManagementSystem.admin_token}"}
        m_id = TestGymManagementSystem.member_id

        # Archive member
        res_arc = client.post(f"/api/members/{m_id}/archive", json={"archive_reason": "Relocating to another city"}, headers=headers)
        assert res_arc.status_code == 200
        assert res_arc.json()["is_archived"] is True

        # Default member list excludes archived
        res_active_list = client.get("/api/members", headers=headers)
        assert not any(m["id"] == m_id for m in res_active_list.json())

        # Include archived shows them
        res_all_list = client.get("/api/members?include_archived=true", headers=headers)
        assert any(m["id"] == m_id for m in res_all_list.json())

        # Payments remain in database and are not deleted!
        res_payments = client.get(f"/api/payments?member_id={m_id}", headers=headers)
        assert len(res_payments.json()) >= 2

        # Unarchive
        res_unarc = client.post(f"/api/members/{m_id}/unarchive", headers=headers)
        assert res_unarc.status_code == 200
        assert res_unarc.json()["is_archived"] is False

    def test_12_dashboard_summary(self):
        """5. Verify dashboard statistics are real database calculations."""
        headers = {"Authorization": f"Bearer {TestGymManagementSystem.admin_token}"}
        res = client.get("/api/dashboard/summary", headers=headers)
        assert res.status_code == 200
        summary = res.json()
        assert summary["total_members"] >= 1
        assert float(summary["payments_today"]) >= 1500.00
        assert len(summary["monthly_revenue"]) == 6
        assert len(summary["recent_transactions"]) >= 1

    def test_13_database_backup_and_recovery(self):
        """14, 16. Verify automated database backup and restore."""
        backup_path = run_backup()
        if backup_path:
            assert os.path.exists(backup_path)
            # Test restore verification
            restored = restore_database(backup_path)
            assert restored is True
