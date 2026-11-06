import re
import urllib.parse
from decimal import Decimal
from typing import Optional, Dict

class ReminderService:
    @staticmethod
    def clean_phone_number(phone: str, default_country_code: str = "+91") -> str:
        """
        Cleans and formats phone number for WhatsApp wa.me link.
        Wa.me requires numbers in international format without '+' or leading zeros or spaces.
        E.g. +91 7760024061 -> 917760024061
        """
        digits = re.sub(r"[^\d]", "", (phone or "").strip())
        clean_cc = default_country_code.lstrip("+")
        
        # Guard against duplicate country codes like 91917760024061 or +91+91...
        while digits.startswith(f"{clean_cc}{clean_cc}") and len(digits) >= 12:
            digits = digits[len(clean_cc):]
            
        # If it's a 10-digit number, prepend country code without +
        if len(digits) == 10:
            return f"{clean_cc}{digits}"
            
        return digits

    @classmethod
    def generate_whatsapp_reminder(
        cls,
        member_name: str,
        mobile_number: str,
        plan_name: Optional[str],
        expiry_date: Optional[str],
        outstanding_balance: Decimal,
        gym_name: str,
        custom_template: Optional[str] = None,
        default_country_code: str = "+91"
    ) -> Dict[str, str]:
        """
        Generates pre-filled text and official wa.me link.
        """
        formatted_phone = cls.clean_phone_number(mobile_number, default_country_code)
        plan_display = plan_name or "Membership"
        expiry_display = expiry_date or "N/A"
        
        balance_note = ""
        if outstanding_balance > 0:
            balance_note = f" (Pending balance: ₹{outstanding_balance:,.2f})"

        if custom_template:
            try:
                message = custom_template.format(
                    member_name=member_name,
                    gym_name=gym_name,
                    plan_name=plan_display,
                    expiry_date=expiry_display
                )
            except Exception:
                message = (
                    f"Hello {member_name}, this is a reminder from {gym_name}. "
                    f"Your {plan_display} membership expires on {expiry_display}{balance_note}. "
                    f"Please renew your membership to continue training. Thank you!"
                )
        else:
            message = (
                f"Hello {member_name}, this is a reminder from {gym_name}. "
                f"Your {plan_display} membership expires on {expiry_display}{balance_note}. "
                f"Please renew your membership to continue training. Thank you!"
            )

        encoded_text = urllib.parse.quote(message)
        wa_link = f"https://wa.me/{formatted_phone}?text={encoded_text}"
        
        return {
            "phone": formatted_phone,
            "message": message,
            "whatsapp_url": wa_link
        }

    @classmethod
    def generate_email_reminder(
        cls,
        member_name: str,
        email: Optional[str],
        plan_name: Optional[str],
        expiry_date: Optional[str],
        outstanding_balance: Decimal,
        gym_name: str,
        gym_phone: str
    ) -> Dict[str, Optional[str]]:
        """
        Generates pre-filled subject, body and mailto link.
        """
        if not email:
            return {
                "email": None,
                "subject": None,
                "body": None,
                "mailto_url": None,
                "can_send": False
            }

        plan_display = plan_name or "Membership"
        expiry_display = expiry_date or "N/A"
        
        subject = f"Membership Expiry Reminder — {gym_name}"
        
        balance_section = ""
        if outstanding_balance > 0:
            balance_section = f"\nOutstanding Balance: ₹{outstanding_balance:,.2f}\n"

        body = (
            f"Dear {member_name},\n\n"
            f"Greetings from {gym_name}!\n\n"
            f"This is a friendly reminder that your {plan_display} membership is scheduled to expire on {expiry_display}."
            f"{balance_section}\n"
            f"To avoid any disruption to your workout routine, please renew your membership at your earliest convenience.\n\n"
            f"For renewals or any questions, feel free to visit the reception or call us at {gym_phone}.\n\n"
            f"Stay fit and stay strong!\n\n"
            f"Warm regards,\n"
            f"{gym_name} Team"
        )

        encoded_subject = urllib.parse.quote(subject)
        encoded_body = urllib.parse.quote(body)
        mailto_url = f"mailto:{email}?subject={encoded_subject}&body={encoded_body}"

        return {
            "email": email,
            "subject": subject,
            "body": body,
            "mailto_url": mailto_url,
            "can_send": True
        }

reminder_service = ReminderService()

