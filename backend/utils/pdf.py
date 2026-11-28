"""
PDF invoice generator using ReportLab.
Generates a clean, professional invoice PDF for a student.
"""
from io import BytesIO
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import cm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_RIGHT, TA_CENTER


BRAND_DARK  = colors.HexColor("#111827")
BRAND_BLUE  = colors.HexColor("#3b82f6")
BRAND_GREEN = colors.HexColor("#10b981")
BRAND_GRAY  = colors.HexColor("#6b7280")
BRAND_LIGHT = colors.HexColor("#f9fafb")
BRAND_BORDER= colors.HexColor("#e5e7eb")



def _esc(text) -> str:
    """Escape &, < and > so centre names like 'A & B Tuition' don't break the PDF markup."""
    from xml.sax.saxutils import escape
    return escape(str(text or ""))


def _contact_line(d) -> str:
    parts = [d.get("centre_email"), d.get("centre_phone")]
    if d.get("centre_uen"):
        parts.append(f"UEN {d['centre_uen']}")
    return " · ".join(p for p in parts if p)


def _payment_line(d) -> str:
    line = "Please make payment by the due date."
    if d.get("centre_paynow"):
        line += f" PayNow to {d['centre_paynow']}, quoting the invoice number."
    if d.get("centre_email"):
        line += f" For enquiries, contact {d['centre_email']}."
    return line

def generate_invoice_pdf(invoice_data: dict) -> bytes:
    """
    Generate a PDF invoice.

    invoice_data expects:
    {
        "invoice_id": 1,
        "month": "2026-05",
        "student_name": "Tan Wei Ming",
        "student_admission_no": "STU00001",
        "student_level": "Secondary 3",
        "student_email": "tan@example.com",
        "parent_name": "Mr Tan",         (optional)
        "parent_email": "parent@example.com", (optional)
        "centre_name": "Tuition Portal",
        "centre_address": "123 Orchard Rd, Singapore 238896",
        "centre_email": "admin@tuitionportal.com",
        "generated_date": "2026-05-01",
        "due_date": "2026-05-15",
        "paid": False,
        "paid_on": None,
        "items": [
            {
                "description": "Secondary 3 Mathematics — Monthly Fee",
                "amount": 280.0,
                "discount_pct": 0,
                "final_amount": 280.0,
            },
            {
                "description": "Secondary 3 Physics — Monthly Fee (10% multi-subject discount)",
                "amount": 320.0,
                "discount_pct": 10,
                "final_amount": 288.0,
            },
        ],
        "total": 568.0,
        "notes": "",
    }
    """
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=2*cm, leftMargin=2*cm,
        topMargin=2*cm, bottomMargin=2*cm,
    )

    styles = getSampleStyleSheet()
    story  = []

    # ── Header ────────────────────────────────────────────
    header_data = [[
        Paragraph(f'<font size="20" color="#111827"><b>{_esc(invoice_data["centre_name"])}</b></font><br/>'
                  f'<font size="9" color="#6b7280">{_esc(invoice_data["centre_address"])}</font><br/>'
                  f'<font size="9" color="#6b7280">{_esc(_contact_line(invoice_data))}</font>',
                  ParagraphStyle("left", alignment=TA_LEFT)),
        Paragraph(f'<font size="26" color="#3b82f6"><b>INVOICE</b></font><br/><br/>'
                  f'<font size="9" color="#6b7280">Invoice #</font><br/>'
                  f'<font size="11" color="#111827"><b>INV-{invoice_data["invoice_id"]:05d}</b></font><br/><br/>'
                  f'<font size="9" color="#6b7280">Billing Month</font><br/>'
                  f'<font size="11" color="#111827"><b>{invoice_data["month"]}</b></font>',
                  ParagraphStyle("right", alignment=TA_RIGHT)),
    ]]
    header_table = Table(header_data, colWidths=[10*cm, 7*cm])
    header_table.setStyle(TableStyle([
        ("VALIGN", (0,0), (-1,-1), "TOP"),
        ("TOPPADDING", (0,0), (-1,-1), 0),
        ("BOTTOMPADDING", (0,0), (-1,-1), 0),
    ]))
    story.append(header_table)
    story.append(Spacer(1, 0.5*cm))
    story.append(HRFlowable(width="100%", thickness=1, color=BRAND_BORDER))
    story.append(Spacer(1, 0.5*cm))

    # ── Bill To / Invoice Details ─────────────────────────
    bill_to_name  = invoice_data.get("parent_name") or invoice_data["student_name"]
    bill_to_email = invoice_data.get("parent_email") or invoice_data.get("student_email","")

    status_color = "#10b981" if invoice_data.get("paid") else "#f59e0b"
    status_text  = "PAID" if invoice_data.get("paid") else "PENDING"

    details_data = [[
        Paragraph(
            f'<font size="9" color="#6b7280"><b>BILL TO</b></font><br/>'
            f'<font size="11" color="#111827"><b>{bill_to_name}</b></font><br/>'
            f'<font size="9" color="#6b7280">{bill_to_email}</font><br/><br/>'
            f'<font size="9" color="#6b7280">Student</font><br/>'
            f'<font size="10" color="#374151">{invoice_data["student_name"]}</font><br/>'
            f'<font size="9" color="#6b7280">{invoice_data["student_admission_no"]} · {invoice_data["student_level"]}</font>',
            ParagraphStyle("left", alignment=TA_LEFT)
        ),
        Paragraph(
            f'<font size="9" color="#6b7280">Date Issued</font><br/>'
            f'<font size="10" color="#374151">{invoice_data["generated_date"]}</font><br/><br/>'
            f'<font size="9" color="#6b7280">Due Date</font><br/>'
            f'<font size="10" color="#374151">{invoice_data["due_date"]}</font><br/><br/>'
            f'<font size="9" color="#6b7280">Status</font><br/>'
            f'<font size="11" color="{status_color}"><b>{status_text}</b></font>',
            ParagraphStyle("right", alignment=TA_RIGHT)
        ),
    ]]
    details_table = Table(details_data, colWidths=[10*cm, 7*cm])
    details_table.setStyle(TableStyle([
        ("VALIGN", (0,0), (-1,-1), "TOP"),
        ("TOPPADDING", (0,0), (-1,-1), 0),
    ]))
    story.append(details_table)
    story.append(Spacer(1, 0.7*cm))

    # ── Line items table ──────────────────────────────────
    item_rows = [[
        Paragraph("<b>Description</b>", ParagraphStyle("th", fontSize=9, textColor=BRAND_GRAY)),
        Paragraph("<b>Amount</b>",      ParagraphStyle("th", fontSize=9, textColor=BRAND_GRAY, alignment=TA_RIGHT)),
        Paragraph("<b>Discount</b>",    ParagraphStyle("th", fontSize=9, textColor=BRAND_GRAY, alignment=TA_RIGHT)),
        Paragraph("<b>Total</b>",       ParagraphStyle("th", fontSize=9, textColor=BRAND_GRAY, alignment=TA_RIGHT)),
    ]]

    for item in invoice_data["items"]:
        disc_str = f"{item['discount_pct']:.0f}%" if item["discount_pct"] > 0 else "—"
        orig_str = f"S${item['amount']:,.2f}"
        item_rows.append([
            Paragraph(item["description"], ParagraphStyle("td", fontSize=9.5, textColor=colors.HexColor("#374151"))),
            Paragraph(orig_str,   ParagraphStyle("td_r", fontSize=9.5, alignment=TA_RIGHT, textColor=BRAND_GRAY)),
            Paragraph(disc_str,   ParagraphStyle("td_r", fontSize=9.5, alignment=TA_RIGHT, textColor=colors.HexColor("#10b981") if item["discount_pct"] > 0 else BRAND_GRAY)),
            Paragraph(f"S${item['final_amount']:,.2f}", ParagraphStyle("td_r", fontSize=9.5, alignment=TA_RIGHT, textColor=BRAND_DARK)),
        ])

    items_table = Table(item_rows, colWidths=[9.5*cm, 2.5*cm, 2*cm, 3*cm])
    items_table.setStyle(TableStyle([
        # Header row
        ("BACKGROUND",   (0,0), (-1,0), BRAND_LIGHT),
        ("TOPPADDING",   (0,0), (-1,0), 8),
        ("BOTTOMPADDING",(0,0), (-1,0), 8),
        ("LINEBELOW",    (0,0), (-1,0), 1, BRAND_BORDER),
        # Data rows
        ("TOPPADDING",   (0,1), (-1,-1), 8),
        ("BOTTOMPADDING",(0,1), (-1,-1), 8),
        ("LINEBELOW",    (0,1), (-1,-1), 0.5, colors.HexColor("#f3f4f6")),
        ("VALIGN",       (0,0), (-1,-1), "MIDDLE"),
        ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white, BRAND_LIGHT]),
    ]))
    story.append(items_table)
    story.append(Spacer(1, 0.3*cm))

    # ── Total ─────────────────────────────────────────────
    total_data = [[
        "",
        Paragraph(f'<font size="10" color="#6b7280">Total Due</font>',
                  ParagraphStyle("tr", alignment=TA_RIGHT)),
        Paragraph(f'<font size="14" color="#111827"><b>S${invoice_data["total"]:,.2f}</b></font>',
                  ParagraphStyle("tr", alignment=TA_RIGHT)),
    ]]
    total_table = Table(total_data, colWidths=[9.5*cm, 4.5*cm, 3*cm])
    total_table.setStyle(TableStyle([
        ("LINEABOVE",    (1,0), (-1,0), 2, BRAND_DARK),
        ("TOPPADDING",   (0,0), (-1,-1), 10),
        ("BOTTOMPADDING",(0,0), (-1,-1), 10),
        ("VALIGN",       (0,0), (-1,-1), "MIDDLE"),
    ]))
    story.append(total_table)

    # ── Paid stamp ────────────────────────────────────────
    if invoice_data.get("paid") and invoice_data.get("paid_on"):
        story.append(Spacer(1, 0.3*cm))
        story.append(Paragraph(
            f'<font size="10" color="#10b981">✓ Payment received on {invoice_data["paid_on"]}</font>',
            ParagraphStyle("paid", alignment=TA_RIGHT)
        ))

    # ── Notes ─────────────────────────────────────────────
    if invoice_data.get("notes"):
        story.append(Spacer(1, 0.5*cm))
        story.append(HRFlowable(width="100%", thickness=0.5, color=BRAND_BORDER))
        story.append(Spacer(1, 0.3*cm))
        story.append(Paragraph(
            f'<font size="9" color="#6b7280"><b>Notes</b></font><br/>'
            f'<font size="9" color="#374151">{invoice_data["notes"]}</font>',
            ParagraphStyle("notes", alignment=TA_LEFT)
        ))

    # ── Footer ────────────────────────────────────────────
    story.append(Spacer(1, 1*cm))
    story.append(HRFlowable(width="100%", thickness=0.5, color=BRAND_BORDER))
    story.append(Spacer(1, 0.2*cm))
    story.append(Paragraph(
        f'<font size="8" color="#9ca3af">Thank you for your continued support. '
        f'{_esc(_payment_line(invoice_data))}</font>',
        ParagraphStyle("footer", alignment=TA_CENTER)
    ))

    doc.build(story)
    return buffer.getvalue()