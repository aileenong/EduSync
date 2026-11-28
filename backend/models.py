from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, Text, Float, Date, DateTime, UniqueConstraint
from sqlalchemy.orm import relationship, backref
from .database import Base
import datetime


class User(Base):
    __tablename__ = "users"
    id              = Column(Integer, primary_key=True, index=True)
    email           = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name       = Column(String(100))
    role            = Column(String(20), nullable=False)
    is_active       = Column(Boolean, default=True)
    created_at      = Column(DateTime, default=datetime.datetime.utcnow)

    tutor_profile   = relationship("Tutor",   back_populates="user", uselist=False)
    student_profile = relationship("Student", back_populates="user", uselist=False)
    parent_profile  = relationship("Parent",  back_populates="user", uselist=False)

class Tutor(Base):
    __tablename__ = "tutors"
    id             = Column(Integer, primary_key=True, index=True)
    user_id        = Column(Integer, ForeignKey("users.id"), unique=True)
    admission_no   = Column(String(20), unique=True)
    nric           = Column(String(20), nullable=True)
    phone          = Column(String(20), nullable=True)
    subjects       = Column(String(200))
    qualifications = Column(Text, nullable=True)
    bio            = Column(Text, nullable=True)

    user           = relationship("User",         back_populates="tutor_profile")
    classes        = relationship("Class",         back_populates="tutor")
    tutor_subjects = relationship("TutorSubject",  back_populates="tutor")


class Student(Base):
    __tablename__ = "students"
    id            = Column(Integer, primary_key=True, index=True)
    user_id       = Column(Integer, ForeignKey("users.id"), unique=True)
    admission_no  = Column(String(20), unique=True)
    nric          = Column(String(20), nullable=True)
    phone         = Column(String(20), nullable=True)
    address       = Column(Text, nullable=True)
    date_of_birth = Column(Date, nullable=True)
    level         = Column(String(50))

    user        = relationship("User",          back_populates="student_profile")
    enrollments = relationship("Enrollment",    back_populates="student")
    fees        = relationship("Fee",           back_populates="student")
    results     = relationship("Result",        back_populates="student")
    parents     = relationship("ParentStudent", back_populates="student")


class Parent(Base):
    __tablename__ = "parents"
    id      = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True)
    phone   = Column(String(20), nullable=True)

    user     = relationship("User",          back_populates="parent_profile")
    children = relationship("ParentStudent", back_populates="parent")


class ParentStudent(Base):
    __tablename__ = "parent_students"
    id         = Column(Integer, primary_key=True, index=True)
    parent_id  = Column(Integer, ForeignKey("parents.id"))
    student_id = Column(Integer, ForeignKey("students.id"))

    parent  = relationship("Parent",  back_populates="children")
    student = relationship("Student", back_populates="parents")


class Subject(Base):
    __tablename__ = "subjects"
    id        = Column(Integer, primary_key=True, index=True)
    name      = Column(String(100), nullable=False)
    code      = Column(String(20), unique=True, nullable=False)
    is_active = Column(Boolean, default=True)

    syllabuses     = relationship("Syllabus",     back_populates="subject")
    tutor_subjects = relationship("TutorSubject", back_populates="subject")


class Syllabus(Base):
    __tablename__ = "syllabuses"
    id          = Column(Integer, primary_key=True, index=True)
    subject_id  = Column(Integer, ForeignKey("subjects.id"))
    name        = Column(String(150), nullable=False)
    level       = Column(String(50))
    year        = Column(Integer)
    description = Column(Text, nullable=True)
    is_active   = Column(Boolean, default=True)

    subject = relationship("Subject",  back_populates="syllabuses")
    topics  = relationship("Topic",    back_populates="syllabus")
    classes = relationship("Class",    back_populates="syllabus")


class Topic(Base):
    __tablename__ = "topics"
    id          = Column(Integer, primary_key=True, index=True)
    syllabus_id = Column(Integer, ForeignKey("syllabuses.id"))
    name        = Column(String(150), nullable=False)
    sequence    = Column(Integer, default=1)
    description = Column(Text, nullable=True)
    is_active   = Column(Boolean, default=True)

    syllabus = relationship("Syllabus", back_populates="topics")
    results  = relationship("Result",   back_populates="topic")


class TutorSubject(Base):
    __tablename__ = "tutor_subjects"
    __table_args__ = (UniqueConstraint("tutor_id", "subject_id"),)
    id         = Column(Integer, primary_key=True, index=True)
    tutor_id   = Column(Integer, ForeignKey("tutors.id"))
    subject_id = Column(Integer, ForeignKey("subjects.id"))

    tutor   = relationship("Tutor",   back_populates="tutor_subjects")
    subject = relationship("Subject", back_populates="tutor_subjects")


class Room(Base):
    __tablename__ = "rooms"
    id        = Column(Integer, primary_key=True, index=True)
    name      = Column(String(20), nullable=False)
    capacity  = Column(Integer, default=20)
    floor     = Column(String(10), nullable=True)
    notes     = Column(String(200), nullable=True)
    is_active = Column(Boolean, default=True)

    classes = relationship("Class", back_populates="room_ref")


class Class(Base):
    __tablename__ = "classes"
    id           = Column(Integer, primary_key=True, index=True)
    subject      = Column(String(100), nullable=False)
    level        = Column(String(50))
    tutor_id     = Column(Integer, ForeignKey("tutors.id"))
    room_id      = Column(Integer, ForeignKey("rooms.id"), nullable=True)
    syllabus_id  = Column(Integer, ForeignKey("syllabuses.id"), nullable=True)
    day_of_week  = Column(String(10))
    start_time   = Column(String(10))
    end_time     = Column(String(10))
    max_students = Column(Integer, default=15)
    is_active    = Column(Boolean, default=True)

    tutor       = relationship("Tutor",      back_populates="classes")
    room_ref    = relationship("Room",       back_populates="classes")
    syllabus    = relationship("Syllabus",   back_populates="classes")
    schedules   = relationship("ClassSchedule", back_populates="class_",
                               cascade="all, delete-orphan")
    enrollments = relationship("Enrollment", back_populates="class_")
    results     = relationship("Result",     back_populates="class_")
    sessions    = relationship("ClassSession", back_populates="class_",
                               cascade="all, delete-orphan")
    fee_schedules = relationship("FeeSchedule", foreign_keys="FeeSchedule.class_id")

    @property
    def tutor_name(self):
        """Tutor's display name, so non-admins can see who teaches a class."""
        return self.tutor.user.full_name if self.tutor and self.tutor.user else None

class ClassSchedule(Base):
    __tablename__ = "class_schedules"
    id          = Column(Integer, primary_key=True, index=True)
    class_id    = Column(Integer, ForeignKey("classes.id", ondelete="CASCADE"))
    day_of_week = Column(String(10), nullable=False)
    start_time  = Column(String(10), nullable=False)
    end_time    = Column(String(10), nullable=False)
    is_active   = Column(Boolean, default=True)

    class_ = relationship("Class", back_populates="schedules")


class Enrollment(Base):
    __tablename__ = "enrollments"
    id          = Column(Integer, primary_key=True, index=True)
    student_id  = Column(Integer, ForeignKey("students.id"))
    class_id    = Column(Integer, ForeignKey("classes.id"))
    enrolled_on = Column(DateTime, default=datetime.datetime.utcnow)
    is_active   = Column(Boolean, default=True)

    student = relationship("Student", back_populates="enrollments")
    class_  = relationship("Class",   back_populates="enrollments")


# ── NEW: ClassSession ──────────────────────────────────────────────────────────

class ClassSession(Base):
    """One concrete occurrence of a recurring class (e.g. Tuesday 29 Apr 2026)."""
    __tablename__ = "class_sessions"
    id           = Column(Integer, primary_key=True, index=True)
    class_id     = Column(Integer, ForeignKey("classes.id", ondelete="CASCADE"))
    session_date = Column(Date, nullable=False)
    start_time   = Column(String(10), nullable=False)
    end_time     = Column(String(10), nullable=False)
    # pending | completed | cancelled
    status       = Column(String(20), default="pending")
    notes        = Column(Text, nullable=True)
    created_at   = Column(DateTime, default=datetime.datetime.utcnow)

    class_      = relationship("Class",      back_populates="sessions")
    attendances = relationship("Attendance", back_populates="session",
                               cascade="all, delete-orphan")


# ── NEW: Attendance ───────────────────────────────────────────────────────────

class Attendance(Base):
    """Per-student + tutor attendance record for one ClassSession."""
    __tablename__ = "attendances"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_attendance_session_student"),
    )
    id             = Column(Integer, primary_key=True, index=True)
    session_id     = Column(Integer, ForeignKey("class_sessions.id", ondelete="CASCADE"))
    student_id     = Column(Integer, ForeignKey("students.id"), nullable=True)
    tutor_id       = Column(Integer, ForeignKey("tutors.id"),   nullable=True)
    # student_status: present | absent | late | medical
    student_status = Column(String(20), nullable=True)
    # tutor_status: present | absent | substitute
    tutor_status   = Column(String(20), nullable=True)
    check_in_time  = Column(String(10), nullable=True)
    notes          = Column(Text, nullable=True)
    marked_by      = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at     = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at     = Column(DateTime, default=datetime.datetime.utcnow,
                            onupdate=datetime.datetime.utcnow)

    session = relationship("ClassSession", back_populates="attendances")
    student = relationship("Student")
    tutor   = relationship("Tutor")
    marker  = relationship("User", foreign_keys=[marked_by])


# ── Existing models below (unchanged) ─────────────────────────────────────────

class Fee(Base):
    __tablename__ = "fees"
    id          = Column(Integer, primary_key=True, index=True)
    student_id  = Column(Integer, ForeignKey("students.id"))
    class_id    = Column(Integer, ForeignKey("classes.id"), nullable=True)
    fee_type_id = Column(Integer, ForeignKey("fee_types.id"), nullable=True)
    amount      = Column(Float, nullable=False)
    month       = Column(String(7))
    paid        = Column(Boolean, default=False)
    paid_on     = Column(DateTime, nullable=True)
    description = Column(String(200), nullable=True)
    notes       = Column(String(200), nullable=True)
    due_date    = Column(Date, nullable=True)

    student  = relationship("Student",  back_populates="fees")
    class_   = relationship("Class",    foreign_keys=[class_id])
    fee_type = relationship("FeeType",  foreign_keys=[fee_type_id])


class Result(Base):
    __tablename__ = "results"
    id         = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    class_id   = Column(Integer, ForeignKey("classes.id"))
    topic_id   = Column(Integer, ForeignKey("topics.id"), nullable=True)
    title      = Column(String(100))
    score      = Column(Float)
    max_score  = Column(Float, default=100)
    date       = Column(Date)
    remarks    = Column(Text, nullable=True)

    # Which assessment this score belongs to (title/date/max_score are kept in sync with it)
    assessment_id = Column(Integer, ForeignKey("assessments.id", ondelete="CASCADE"), nullable=True)

    student    = relationship("Student", back_populates="results")
    class_     = relationship("Class",   back_populates="results")
    topic      = relationship("Topic",   back_populates="results")
    assessment = relationship("Assessment", back_populates="results")


class Assessment(Base):
    """
    One test/quiz/exam for a class (e.g. "Term 3 Algebra Test").
    Each student's score is a Result row linked to it.
    Parents and students only see results once the assessment is published.
    """
    __tablename__ = "assessments"
    id           = Column(Integer, primary_key=True, index=True)
    class_id     = Column(Integer, ForeignKey("classes.id"), nullable=False)
    topic_id     = Column(Integer, ForeignKey("topics.id"), nullable=True)
    title        = Column(String(100), nullable=False)
    date         = Column(Date, nullable=False)
    max_score    = Column(Float, default=100, nullable=False)
    is_published = Column(Boolean, default=False, nullable=False)
    published_at = Column(DateTime, nullable=True)
    created_by   = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at   = Column(DateTime, default=datetime.datetime.utcnow)

    class_  = relationship("Class", foreign_keys=[class_id])
    topic   = relationship("Topic", foreign_keys=[topic_id])
    results = relationship("Result", back_populates="assessment",
                           cascade="all, delete-orphan")

class Event(Base):
    __tablename__ = "events"
    id          = Column(Integer, primary_key=True, index=True)
    title       = Column(String(200), nullable=False)
    event_type  = Column(String(50), nullable=False)   # exam | holiday | meeting | leave | other
    start_date  = Column(Date, nullable=False)
    end_date    = Column(Date, nullable=True)           # None = single day
    description = Column(Text, nullable=True)
    is_active   = Column(Boolean, default=True)
    created_at  = Column(DateTime, default=datetime.datetime.utcnow)
 
 
class TutorLeave(Base):
    __tablename__ = "tutor_leaves"
    id              = Column(Integer, primary_key=True, index=True)
    tutor_id        = Column(Integer, ForeignKey("tutors.id"), nullable=False)
    covering_id     = Column(Integer, ForeignKey("tutors.id"), nullable=True)
    start_date      = Column(Date, nullable=False)
    end_date        = Column(Date, nullable=False)
    reason          = Column(String(200), nullable=True)
    notes           = Column(Text, nullable=True)
    status          = Column(String(20), default="approved")  # pending | approved | cancelled
    created_at      = Column(DateTime, default=datetime.datetime.utcnow)
 
    tutor    = relationship("Tutor", foreign_keys=[tutor_id],    backref="leaves")
    covering = relationship("Tutor", foreign_keys=[covering_id], backref="covering_for")


class MenuItem(Base):
    __tablename__ = "menu_items"
    id        = Column(Integer, primary_key=True, index=True)
    name      = Column(String(50), nullable=False)
    url       = Column(String(100), nullable=False)
    sequence  = Column(Integer, default=0)
    icon      = Column(String(50), nullable=True)
    is_system = Column(Boolean, default=False)
    parent_id = Column(Integer, ForeignKey("menu_items.id"), nullable=True)

    children = relationship(
        "MenuItem",
        backref=backref("parent", remote_side="MenuItem.id"),
        foreign_keys=[parent_id],
        lazy="select"
    )


class FeeTier(Base):
    __tablename__ = "fee_tiers"
    id          = Column(Integer, primary_key=True, index=True)
    name        = Column(String(50), nullable=False)
    level_group = Column(String(50), unique=True, nullable=False)
    monthly_fee = Column(Float, default=0)
    is_active   = Column(Boolean, default=True)


class FeeType(Base):
    __tablename__ = "fee_types"
    id             = Column(Integer, primary_key=True, index=True)
    name           = Column(String(100), nullable=False)
    category       = Column(String(30), nullable=False)
    default_amount = Column(Float, default=0)
    description    = Column(Text, nullable=True)
    is_active      = Column(Boolean, default=True)


class FeeSchedule(Base):
    """Fee rules attached to a class. Optional — no schedule = no charges."""
    __tablename__ = "fee_schedules"
    __table_args__ = (UniqueConstraint("class_id", "fee_type"),)
 
    id          = Column(Integer, primary_key=True, index=True)
    class_id    = Column(Integer, ForeignKey("classes.id", ondelete="CASCADE"))
    fee_type    = Column(String(30), nullable=False)   # monthly|registration|materials
    amount      = Column(Float, nullable=False)
    frequency   = Column(String(20), nullable=False)   # monthly|one_time|per_term
    description = Column(String(200), nullable=True)
    is_active   = Column(Boolean, default=True)
 
    class_ref   = relationship("Class", foreign_keys=[class_id])
 
 
class Invoice(Base):
    """One invoice per student per billing period."""
    __tablename__ = "invoices"
 
    id         = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    month      = Column(String(7), nullable=False)     # "2026-05"
    total      = Column(Float, nullable=False, default=0)
    paid       = Column(Boolean, default=False)
    paid_on    = Column(DateTime, nullable=True)
    notes      = Column(String(200), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
 
    student = relationship("Student")
    items   = relationship("InvoiceItem", back_populates="invoice",
                           cascade="all, delete-orphan")
 
 
class InvoiceItem(Base):
    """Line item on an invoice."""
    __tablename__ = "invoice_items"
 
    id           = Column(Integer, primary_key=True, index=True)
    invoice_id   = Column(Integer, ForeignKey("invoices.id", ondelete="CASCADE"))
    class_id     = Column(Integer, ForeignKey("classes.id"), nullable=True)
    fee_type     = Column(String(30), nullable=False)
    description  = Column(String(200), nullable=True)
    amount       = Column(Float, nullable=False)
    discount_pct = Column(Float, default=0)
    final_amount = Column(Float, nullable=False)
 
    invoice   = relationship("Invoice", back_populates="items")
    class_ref = relationship("Class", foreign_keys=[class_id])