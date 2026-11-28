from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, date
from pydantic import BaseModel
from backend.database import get_db
from backend.models import (
    Invoice, InvoiceItem, FeeSchedule, Student, Enrollment, Class, User,
    Parent, ParentStudent, Membership, Centre
)
from backend.dependencies import get_current_user, require_admin
from backend.permissions import ensure_can_view_finance

router = APIRouter(prefix="/invoices", tags=["invoices"])

# Centre name/address/email on invoices come from Admin > Settings (the Centre record).


# ── Pydantic schemas ──────────────────────────────────────

class FeeScheduleCreate(BaseModel):
    fee_type:    str
    amount:      float
    frequency:   str
    description: Optional[str] = None

class FeeScheduleOut(BaseModel):
    id:          int
    class_id:    int
    fee_type:    str
    amount:      float
    frequency:   str
    description: Optional[str]
    is_active:   bool
    class Config:
        from_attributes = True

class InvoiceItemOut(BaseModel):
    id:           int
    class_id:     Optional[int]
    fee_type:     str
    description:  Optional[str]
    amount:       float
    discount_pct: float
    final_amount: float
    class Config:
        from_attributes = True

class InvoiceOut(BaseModel):
    id:            int
    student_id:    int
    student_name:  Optional[str] = None
    admission_no:  Optional[str] = None
    month:         str
    total:         float
    paid:          bool
    paid_on:       Optional[datetime]
    notes:         Optional[str]
    created_at:    datetime
    items:         List[InvoiceItemOut] = []
    class Config:
        from_attributes = True

class GenerateInvoicesRequest(BaseModel):
    month:             str
    student_ids:       Optional[List[int]] = None
    fee_types:         List[str] = ["monthly"]
    include_materials: bool = False
    override:          bool = True   # replace existing invoice for same month

class ManualChargeRequest(BaseModel):
    student_id:  int
    class_id:    Optional[int] = None
    fee_type:    str
    amount:      float
    description: str
    month:       str


def _enrich_invoice(invoice: Invoice) -> dict:
    """Add student_name and admission_no to invoice dict."""
    d = {
        "id":           invoice.id,
        "student_id":   invoice.student_id,
        "student_name": invoice.student.user.full_name if invoice.student else None,
        "admission_no": invoice.student.admission_no   if invoice.student else None,
        "month":        invoice.month,
        "total":        invoice.total,
        "paid":         invoice.paid,
        "paid_on":      invoice.paid_on,
        "notes":        invoice.notes,
        "created_at":   invoice.created_at,
        "items":        [
            {
                "id":           item.id,
                "class_id":     item.class_id,
                "fee_type":     item.fee_type,
                "description":  item.description,
                "amount":       item.amount,
                "discount_pct": item.discount_pct,
                "final_amount": item.final_amount,
            }
            for item in invoice.items
        ],
    }
    return d


# ── Fee schedule endpoints ────────────────────────────────

@router.get("/schedules/class/{class_id}", response_model=List[FeeScheduleOut])
def get_class_fee_schedules(
    class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    return db.query(FeeSchedule).filter(
        FeeSchedule.class_id == class_id,
        FeeSchedule.is_active == True
    ).all()


@router.get("/schedules/summary")
def get_fee_schedule_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """Returns count of configured fee types per class_id."""
    schedules = db.query(FeeSchedule).filter(FeeSchedule.is_active == True).all()
    summary = {}
    for s in schedules:
        summary[s.class_id] = summary.get(s.class_id, 0) + 1
    return summary


@router.post("/schedules/class/{class_id}", response_model=FeeScheduleOut, status_code=201)
def create_fee_schedule(
    class_id: int,
    data: FeeScheduleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    cls = db.query(Class).filter(Class.id == class_id).first()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")

    existing = db.query(FeeSchedule).filter(
        FeeSchedule.class_id == class_id,
        FeeSchedule.fee_type == data.fee_type,
        FeeSchedule.is_active == True
    ).first()
    if existing:
        existing.amount      = data.amount
        existing.frequency   = data.frequency
        existing.description = data.description
        db.commit()
        db.refresh(existing)
        return existing

    schedule = FeeSchedule(
        class_id=class_id, fee_type=data.fee_type,
        amount=data.amount, frequency=data.frequency,
        description=data.description,
    )
    db.add(schedule)
    db.commit()
    db.refresh(schedule)
    return schedule


@router.delete("/schedules/{schedule_id}")
def delete_fee_schedule(
    schedule_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    schedule = db.query(FeeSchedule).filter(FeeSchedule.id == schedule_id).first()
    if not schedule:
        raise HTTPException(status_code=404, detail="Fee schedule not found")
    schedule.is_active = False
    db.commit()
    return {"ok": True}


# ── Discount logic ────────────────────────────────────────

def _calculate_discount(subject_index: int) -> float:
    if subject_index == 0:   return 0.0
    elif subject_index == 1: return 10.0
    else:                    return 15.0


# ── Invoice generation ────────────────────────────────────

@router.post("/generate", status_code=201)
def generate_invoices(
    data: GenerateInvoicesRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    query = (db.query(Student)
             .join(Membership, Membership.user_id == Student.user_id)
             .filter(Membership.is_active == True))
    if data.student_ids:
        query = query.filter(Student.id.in_(data.student_ids))
    students = query.all()

    created, skipped, overridden = [], [], []

    for student in students:
        enrollments = db.query(Enrollment).filter(
            Enrollment.student_id == student.id,
            Enrollment.is_active == True
        ).all()

        if not enrollments:
            skipped.append({"student_id": student.id, "student_name": student.user.full_name, "reason": "No active enrollments"})
            continue

        # Build line items
        line_items  = []
        subject_idx = 0

        for enrollment in enrollments:
            cls = db.query(Class).filter(Class.id == enrollment.class_id).first()
            if not cls:
                continue

            schedules = db.query(FeeSchedule).filter(
                FeeSchedule.class_id == cls.id,
                FeeSchedule.fee_type.in_(data.fee_types),
                FeeSchedule.is_active == True
            ).all()

            if not schedules:
                continue

            for sched in schedules:
                # Only include fee types that were explicitly requested
                if sched.fee_type not in data.fee_types:
                    continue
                discount_pct = _calculate_discount(subject_idx) if sched.fee_type == "monthly" else 0.0
                discount_amt = round(sched.amount * discount_pct / 100, 2)
                final        = round(sched.amount - discount_amt, 2)

                desc = sched.description or f"{cls.subject} ({cls.level}) — {sched.fee_type.replace('_',' ').title()}"
                if discount_pct > 0:
                    desc += f" ({discount_pct:.0f}% multi-subject discount)"

                line_items.append({
                    "class_id": cls.id, "fee_type": sched.fee_type,
                    "description": desc, "amount": sched.amount,
                    "discount_pct": discount_pct, "final_amount": final,
                })

            if any(s.fee_type == "monthly" for s in schedules):
                subject_idx += 1

        if not line_items:
            skipped.append({"student_id": student.id, "student_name": student.user.full_name, "reason": "No fee schedules on enrolled classes"})
            continue

        total = sum(i["final_amount"] for i in line_items)

        # Handle override
        existing = db.query(Invoice).filter(
            Invoice.student_id == student.id,
            Invoice.month == data.month
        ).first()

        if existing and existing.paid:
            skipped.append({"student_id": student.id, "student_name": student.user.full_name,
                            "reason": "Invoice already paid — not overwritten"})
            continue

        if existing:
            if data.override:
                # Delete old items and replace
                db.query(InvoiceItem).filter(InvoiceItem.invoice_id == existing.id).delete()
                existing.total      = total
                existing.created_at = datetime.utcnow()
                existing.paid       = False
                existing.paid_on    = None
                db.flush()
                for item in line_items:
                    db.add(InvoiceItem(invoice_id=existing.id, **item))
                overridden.append({
                    "student_id": student.id, "student_name": student.user.full_name,
                    "admission_no": student.admission_no, "level": student.level,
                    "subjects": len(enrollments), "total": total,
                })
                continue
            else:
                skipped.append({"student_id": student.id, "student_name": student.user.full_name, "reason": "Invoice already exists"})
                continue

        invoice = Invoice(student_id=student.id, month=data.month, total=total)
        db.add(invoice)
        db.flush()
        for item in line_items:
            db.add(InvoiceItem(invoice_id=invoice.id, **item))

        created.append({
            "student_id": student.id, "student_name": student.user.full_name,
            "admission_no": student.admission_no, "level": student.level,
            "subjects": len(enrollments), "total": total,
        })

    db.commit()
    return {
        "month": data.month,
        "generated":  len(created),
        "overridden": len(overridden),
        "skipped":    len(skipped),
        "records":    created + overridden,
        "skipped_details": skipped,
    }


@router.post("/registration-charge/{student_id}/{class_id}", status_code=201)
def charge_registration_fee(
    student_id: int, class_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    schedule = db.query(FeeSchedule).filter(
        FeeSchedule.class_id == class_id,
        FeeSchedule.fee_type == "registration",
        FeeSchedule.is_active == True
    ).first()
    if not schedule:
        return {"ok": True, "charged": False, "reason": "No registration fee set"}

    already = db.query(InvoiceItem).join(Invoice).filter(
        Invoice.student_id == student_id,
        InvoiceItem.class_id == class_id,
        InvoiceItem.fee_type == "registration"
    ).first()
    if already:
        return {"ok": True, "charged": False, "reason": "Already charged"}

    cls   = db.query(Class).filter(Class.id == class_id).first()
    month = datetime.utcnow().strftime("%Y-%m")
    inv   = Invoice(student_id=student_id, month=month, total=schedule.amount,
                    notes="Registration fee — auto on enrollment")
    db.add(inv)
    db.flush()
    db.add(InvoiceItem(
        invoice_id=inv.id, class_id=class_id, fee_type="registration",
        description=f"Registration fee — {cls.subject} ({cls.level})",
        amount=schedule.amount, discount_pct=0, final_amount=schedule.amount,
    ))
    db.commit()
    return {"ok": True, "charged": True, "invoice_id": inv.id, "amount": schedule.amount}


@router.post("/manual-charge", status_code=201)
def create_manual_charge(
    data: ManualChargeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    inv = Invoice(student_id=data.student_id, month=data.month, total=data.amount, notes="Manual charge")
    db.add(inv)
    db.flush()
    db.add(InvoiceItem(
        invoice_id=inv.id, class_id=data.class_id, fee_type=data.fee_type,
        description=data.description, amount=data.amount, discount_pct=0, final_amount=data.amount,
    ))
    db.commit()
    db.refresh(inv)
    return _enrich_invoice(inv)


# ── PDF download ──────────────────────────────────────────

@router.get("/{invoice_id}/pdf")
def download_invoice_pdf(
    invoice_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from backend.utils.pdf import generate_invoice_pdf

    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    ensure_can_view_finance(db, current_user, invoice.student_id)

    student = invoice.student
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    # Get parent info if available
    parent_name  = None
    parent_email = None
    parent_link  = db.query(ParentStudent).filter(ParentStudent.student_id == student.id).first()
    if parent_link:
        parent = db.query(Parent).filter(Parent.id == parent_link.parent_id).first()
        if parent and parent.user:
            parent_name  = parent.user.full_name
            parent_email = parent.user.email

    due_date = invoice.created_at.strftime("%Y-%m-%d") if invoice.created_at else "—"
    # Due date = 15th of the billing month
    try:
        y, m = invoice.month.split("-")
        due_date = f"{y}-{m}-15"
    except Exception:
        pass

    centre = db.query(Centre).filter(Centre.id == invoice.centre_id).first()

    invoice_data = {
        "invoice_id":         invoice.id,
        "month":              invoice.month,
        "student_name":       student.user.full_name,
        "student_admission_no": student.admission_no or "—",
        "student_level":      student.level or "—",
        "student_email":      student.user.email,
        "parent_name":        parent_name,
        "parent_email":       parent_email,
        "centre_name":        centre.name if centre else "",
        "centre_address":     (centre.address or "") if centre else "",
        "centre_email":       (centre.email or "") if centre else "",
        "centre_phone":       (centre.phone or "") if centre else "",
        "centre_uen":         (centre.uen or "") if centre else "",
        "centre_paynow":      (centre.paynow_id or "") if centre else "",
        "generated_date":     datetime.utcnow().strftime("%Y-%m-%d"),
        "due_date":           due_date,
        "paid":               invoice.paid,
        "paid_on":            invoice.paid_on.strftime("%d %b %Y") if invoice.paid_on else None,
        "items":              [
            {
                "description":  item.description or item.fee_type,
                "amount":       item.amount,
                "discount_pct": item.discount_pct,
                "final_amount": item.final_amount,
            }
            for item in invoice.items
        ],
        "total":  invoice.total,
        "notes":  invoice.notes or "",
    }

    pdf_bytes = generate_invoice_pdf(invoice_data)
    filename  = f"Invoice_INV-{invoice.id:05d}_{invoice.month}_{student.admission_no}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )


# ── Invoice retrieval ─────────────────────────────────────

@router.get("/", response_model=List[InvoiceOut])
def get_invoices(
    month: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role == "admin":
        q = db.query(Invoice)
        if month:
            q = q.filter(Invoice.month == month)
        invoices = q.order_by(Invoice.month.desc(), Invoice.student_id).all()
        return [_enrich_invoice(i) for i in invoices]

    elif current_user.role == "parent":
        parent = current_user.parent_profile
        if not parent:
            return []
        student_ids = [ps.student_id for ps in parent.children]
        q = db.query(Invoice).filter(Invoice.student_id.in_(student_ids))
        if month:
            q = q.filter(Invoice.month == month)
        return [_enrich_invoice(i) for i in q.order_by(Invoice.month.desc()).all()]

    elif current_user.role == "student":
        student = current_user.student_profile
        if not student:
            return []
        q = db.query(Invoice).filter(Invoice.student_id == student.id)
        if month:
            q = q.filter(Invoice.month == month)
        return [_enrich_invoice(i) for i in q.order_by(Invoice.month.desc()).all()]

    raise HTTPException(status_code=403, detail="Access denied")


@router.get("/student/{student_id}", response_model=List[InvoiceOut])
def get_student_invoices(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    invoices = db.query(Invoice).filter(
        Invoice.student_id == student_id
    ).order_by(Invoice.month.desc()).all()
    return [_enrich_invoice(i) for i in invoices]


@router.get("/{invoice_id}", response_model=InvoiceOut)
def get_invoice(
    invoice_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    ensure_can_view_finance(db, current_user, invoice.student_id)
    return _enrich_invoice(invoice)


@router.patch("/{invoice_id}/pay", response_model=InvoiceOut)
def mark_invoice_paid(
    invoice_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    invoice.paid    = True
    invoice.paid_on = datetime.utcnow()
    db.commit()
    db.refresh(invoice)
    return _enrich_invoice(invoice)


@router.patch("/{invoice_id}/unpay", response_model=InvoiceOut)
def mark_invoice_unpaid(
    invoice_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    invoice.paid    = False
    invoice.paid_on = None
    db.commit()
    db.refresh(invoice)
    return _enrich_invoice(invoice)


@router.delete("/{invoice_id}")
def delete_invoice(
    invoice_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    db.delete(invoice)
    db.commit()
    return {"ok": True}