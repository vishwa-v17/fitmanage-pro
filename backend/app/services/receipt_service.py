import io
import os
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, Image as RLImage
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

class ReceiptService:
    @staticmethod
    def generate_receipt_pdf(payment_data: dict, member_data: dict, gym_data: dict) -> bytes:
        """
        Generates a clean, professional PDF receipt.
        """
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            rightMargin=40,
            leftMargin=40,
            topMargin=40,
            bottomMargin=40
        )

        styles = getSampleStyleSheet()
        
        # Custom styles
        header_title_style = ParagraphStyle(
            'HeaderTitle',
            parent=styles['Heading1'],
            fontSize=20,
            leading=24,
            textColor=colors.HexColor('#0f172a'),
            fontName='Helvetica-Bold'
        )
        sub_title_style = ParagraphStyle(
            'SubTitle',
            parent=styles['Normal'],
            fontSize=10,
            leading=14,
            textColor=colors.HexColor('#64748b')
        )
        receipt_badge_style = ParagraphStyle(
            'Badge',
            parent=styles['Normal'],
            fontSize=12,
            leading=16,
            textColor=colors.HexColor('#16a34a'),
            fontName='Helvetica-Bold'
        )
        bold_label_style = ParagraphStyle(
            'BoldLabel',
            parent=styles['Normal'],
            fontSize=10,
            leading=14,
            textColor=colors.HexColor('#334155'),
            fontName='Helvetica-Bold'
        )
        value_style = ParagraphStyle(
            'ValueStyle',
            parent=styles['Normal'],
            fontSize=10,
            leading=14,
            textColor=colors.HexColor('#0f172a')
        )

        elements = []

        # Gym Title and Receipt Header
        gym_name = gym_data.get('gym_name', 'Evolution Gym & Fitness')
        tagline = gym_data.get('tagline', 'Unleash Your Strength')
        contact_phone = gym_data.get('contact_phone', '7760024061')
        contact_email = gym_data.get('contact_email', 'admin@evolutiongym.com')
        contact_info = f"Phone: {contact_phone} | Email: {contact_email}"
        address = gym_data.get('address', '2nd Floor, Sagarnidhi Complex, Hosabettu, Kulai, Mangaluru – 575019')

        # Locate official logo
        static_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'static')
        logo_path = os.path.join(static_dir, 'logo.png')
        
        logo_flowable = None
        if os.path.exists(logo_path):
            try:
                logo_flowable = RLImage(logo_path, width=60, height=60)
            except Exception:
                logo_flowable = None

        gym_info_flowables = [
            Paragraph(gym_name, header_title_style),
            Paragraph(tagline, sub_title_style),
            Paragraph(f"{address}<br/>{contact_info}", sub_title_style)
        ]

        if logo_flowable:
            header_table = Table([[logo_flowable, gym_info_flowables]], colWidths=[70, 470])
            header_table.setStyle(TableStyle([
                ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
                ('LEFTPADDING', (0,0), (-1,-1), 0),
                ('RIGHTPADDING', (0,0), (-1,-1), 0),
                ('TOPPADDING', (0,0), (-1,-1), 0),
                ('BOTTOMPADDING', (0,0), (-1,-1), 0),
            ]))
            elements.append(header_table)
        else:
            elements.extend(gym_info_flowables)

        elements.append(Spacer(1, 15))
        elements.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#16a34a'), spaceAfter=15))

        # Receipt Meta (Receipt No & Date)
        receipt_no = payment_data.get('receipt_number', 'N/A')
        payment_date = str(payment_data.get('payment_date', datetime.today().date()))
        payment_method = payment_data.get('payment_method', 'Cash')
        tx_ref = payment_data.get('transaction_reference') or 'N/A'

        meta_data = [
            [
                Paragraph(f"<b>RECEIPT #:</b> {receipt_no}", receipt_badge_style),
                Paragraph(f"<b>DATE:</b> {payment_date}", value_style)
            ],
            [
                Paragraph(f"<b>PAYMENT METHOD:</b> {payment_method}", value_style),
                Paragraph(f"<b>REF / UTR:</b> {tx_ref}", value_style)
            ]
        ]
        meta_table = Table(meta_data, colWidths=[270, 270])
        meta_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#f8fafc')),
            ('PADDING', (0,0), (-1,-1), 8),
            ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ]))
        elements.append(meta_table)
        elements.append(Spacer(1, 15))

        # Member Details
        member_name = member_data.get('full_name', 'N/A')
        member_code = member_data.get('member_code', 'N/A')
        mobile = member_data.get('mobile_number', 'N/A')
        email = member_data.get('email', 'N/A') or 'N/A'

        member_table_data = [
            [Paragraph("Billed To (Member Details)", bold_label_style), ""],
            [Paragraph(f"<b>Name:</b> {member_name}", value_style), Paragraph(f"<b>Member ID:</b> {member_code}", value_style)],
            [Paragraph(f"<b>Phone:</b> {mobile}", value_style), Paragraph(f"<b>Email:</b> {email}", value_style)]
        ]
        m_table = Table(member_table_data, colWidths=[270, 270])
        m_table.setStyle(TableStyle([
            ('SPAN', (0,0), (1,0)),
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#f1f5f9')),
            ('PADDING', (0,0), (-1,-1), 6),
            ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#cbd5e1')),
        ]))
        elements.append(m_table)
        elements.append(Spacer(1, 15))

        # Line items
        plan_name = payment_data.get('plan_name') or 'Gym Membership Fee'
        total_due = float(payment_data.get('total_due', 0))
        amount_paid = float(payment_data.get('amount_paid', 0))
        balance_due = float(payment_data.get('balance_due', 0))

        items_data = [
            [
                Paragraph("<b>Description</b>", bold_label_style),
                Paragraph("<b>Total Due</b>", bold_label_style),
                Paragraph("<b>Paid</b>", bold_label_style),
                Paragraph("<b>Balance</b>", bold_label_style)
            ],
            [
                Paragraph(f"{plan_name} Renewal / Fee", value_style),
                Paragraph(f"₹{total_due:,.2f}", value_style),
                Paragraph(f"₹{amount_paid:,.2f}", value_style),
                Paragraph(f"₹{balance_due:,.2f}", value_style)
            ],
            [
                "",
                Paragraph("<b>Net Received:</b>", bold_label_style),
                Paragraph(f"<b>₹{amount_paid:,.2f}</b>", receipt_badge_style),
                ""
            ]
        ]
        items_table = Table(items_data, colWidths=[240, 100, 100, 100])
        items_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#0f172a')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.white),
            ('PADDING', (0,0), (-1,-1), 8),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#e2e8f0')),
            ('BACKGROUND', (0,-1), (-1,-1), colors.HexColor('#f8fafc')),
        ]))
        elements.append(items_table)
        elements.append(Spacer(1, 20))

        # Footer notes
        footer_note = gym_data.get('receipt_footer_note', 'Thank you for training with Evolution Gym & Fitness! Stay consistent and achieve your fitness goals.')
        elements.append(Paragraph(f"<i>{footer_note}</i>", sub_title_style))
        elements.append(Spacer(1, 30))
        
        # Signature block
        sig_data = [
            ["", "______________________________"],
            ["", f"Authorized Signatory — {gym_name}"]
        ]
        sig_table = Table(sig_data, colWidths=[320, 220])
        sig_table.setStyle(TableStyle([
            ('ALIGN', (1,0), (1,-1), 'CENTER'),
            ('FONTSIZE', (0,0), (-1,-1), 9),
            ('TEXTCOLOR', (0,0), (-1,-1), colors.HexColor('#64748b'))
        ]))
        elements.append(sig_table)

        doc.build(elements)
        buffer.seek(0)
        return buffer.getvalue()

receipt_service = ReceiptService()

